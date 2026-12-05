-- Pontos em aberto da validação de pagamentos:
--
-- 1) Renovação com o valor cobrado de fato. A mensalidade gerada pelo Asaas virava pedido com o
--    preço salvo no banco (subscriptions.price_cents). Se a assinatura no Asaas cobrasse outro valor
--    (ex.: a troca do preço promocional falhou), comissão e líquido do criador ficavam errados e a
--    diferença ia para fee_variance. Agora o servidor envia o valor da cobrança (p_gross_cents).
--
-- 2) Disputa de chargeback ganha. O Asaas manda PAYMENT_AWAITING_CHARGEBACK_REVERSAL quando a
--    disputa é ganha; antes isso era tratado como chargeback e a venda nunca voltava. Agora um
--    "paid" sobre pedido em chargeback lança "chargeback_reversal" (inverso do chargeback), devolve
--    o acesso e reativa a assinatura daquele pedido.
--
-- 3) Gatilhos de 1º pagamento (aviso de venda, entrega do mimo, vaga da promoção) só disparam
--    quando o pedido sai de pending/failed, para não repetir quando a venda volta da disputa.
--
-- Chargeback com split: o split continua sem reversão no ledger até o Asaas confirmar quem arca
-- com ele (ver docs/runbooks/pagamentos-pendencias.md).

alter table public.ledger_entries drop constraint ledger_entries_kind;
alter table public.ledger_entries add constraint ledger_entries_kind
  check (kind in ('sale', 'refund', 'chargeback', 'chargeback_reversal', 'split_settlement', 'split_reversal', 'payout'));

drop function public.create_renewal_order(text, text, text);
create or replace function public.create_renewal_order(
  p_provider text, p_provider_ref text, p_provider_subscription_id text, p_gross_cents integer default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing uuid;
  v_sub public.subscriptions;
  v_last public.orders;
  v_rule public.commission_rules;
  v_commission integer;
  v_fee integer;
  v_id uuid;
  v_gross integer;
begin
  select id into v_existing from public.orders where provider = p_provider and provider_ref = p_provider_ref;
  if found then return v_existing; end if;

  select * into v_sub from public.subscriptions
   where provider = p_provider and provider_subscription_id = p_provider_subscription_id;
  if not found then
    return null; -- primeira cobrança ainda não vinculada ao pedido inicial
  end if;
  select * into v_last from public.orders where id = v_sub.last_order_id;

  v_rule := public.current_commission_rule(now());
  if v_rule.id is null then
    raise exception 'sem regra de comissão vigente' using errcode = 'P0001';
  end if;
  -- Valor cobrado de fato pelo provedor; sem ele (simulado), o preço da assinatura.
  v_gross := coalesce(nullif(p_gross_cents, 0), v_sub.price_cents);
  if v_gross < 0 then
    raise exception 'valor inválido' using errcode = '22023';
  end if;
  v_commission := round(v_gross * v_rule.rate_bps / 10000.0)::integer;
  v_fee := private.estimate_fee(p_provider, coalesce(v_last.method, 'card'), v_gross);

  insert into public.orders (buyer_id, creator_id, kind, target_id, description, method, gross_cents,
                             commission_rule_id, commission_rule_version, commission_bps, commission_cents,
                             external_fees_cents, creator_net_cents, idempotency_key, provider, provider_ref,
                             provider_subscription_id, renewal_of)
  values (v_sub.fan_id, v_sub.creator_id, 'subscription', v_sub.creator_id, 'Assinatura mensal (renovação)',
          coalesce(v_last.method, 'card'), v_gross, v_rule.id, v_rule.version, v_rule.rate_bps,
          v_commission, v_fee, v_gross - v_commission - v_fee, left('renew:' || p_provider_ref, 80),
          p_provider, p_provider_ref, p_provider_subscription_id, v_sub.last_order_id)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function private.restore_chargeback(p_order public.orders, p_event uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cb bigint;
  v_entry bigint;
begin
  update public.orders set status = 'paid' where id = p_order.id;

  select id into v_cb from public.ledger_entries where order_id = p_order.id and kind = 'chargeback';
  if v_cb is not null then
    insert into public.ledger_entries (order_id, kind, payment_event_id, memo)
    values (p_order.id, 'chargeback_reversal', p_event, 'Disputa de chargeback ganha')
    on conflict (order_id, kind) do nothing
    returning id into v_entry;
    if v_entry is not null then
      insert into public.ledger_lines (entry_id, account_code, debit_cents, credit_cents)
        select v_entry, account_code, credit_cents, debit_cents from public.ledger_lines where entry_id = v_cb;
    end if;
  end if;

  -- Devolve o acesso, a menos que a pessoa já tenha comprado de novo.
  update public.entitlements e set revoked_at = null
   where e.order_id = p_order.id and e.revoked_at is not null
     and not exists (select 1 from public.entitlements x
                      where x.user_id = e.user_id and x.kind = e.kind and x.target_id = e.target_id
                        and x.revoked_at is null);

  if p_order.kind = 'subscription' then
    update public.subscriptions
       set status = case when cancel_at_period_end then 'canceled'::public.subscription_status else 'active' end,
           current_period_end = greatest(current_period_end,
             coalesce(p_order.paid_at, now()) + make_interval(months => p_order.period_months))
     where fan_id = p_order.buyer_id and creator_id = p_order.creator_id and last_order_id = p_order.id;
  end if;
end;
$$;
revoke execute on function private.restore_chargeback(public.orders, uuid) from public, anon, authenticated;

create or replace function public.confirm_payment(
  p_provider text, p_event_id text, p_provider_ref text, p_status text,
  p_payload jsonb default '{}'::jsonb, p_net_cents integer default null, p_split_cents integer default null
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_event uuid;
  v_net integer;
begin
  if p_status not in ('paid', 'failed', 'refunded', 'chargeback') then
    raise exception 'status inválido' using errcode = '22023';
  end if;
  select * into v_order from public.orders where provider = p_provider and provider_ref = p_provider_ref for update;
  if not found then
    raise exception 'pedido não encontrado' using errcode = 'P0002';
  end if;

  insert into public.payment_events (provider, event_id, order_id, type, payload)
  values (p_provider, p_event_id, v_order.id, p_status, coalesce(p_payload, '{}'::jsonb))
  on conflict (provider, event_id) do nothing
  returning id into v_event;
  if v_event is null then
    return 'duplicate';
  end if;

  if p_status = 'paid' then
    -- Pix vencido (OVERDUE → failed) ainda pode ser pago: o dinheiro entrou, então o pedido vira pago.
    -- Disputa de chargeback ganha: a venda volta (ledger, acesso e assinatura).
    if v_order.status = 'chargeback' then
      perform private.restore_chargeback(v_order, v_event);
      return 'paid';
    end if;
    if v_order.status not in ('pending', 'failed') then return 'ignored'; end if;
    -- Sem netValue (provedor simulado): taxa real = estimada.
    v_net := coalesce(p_net_cents, v_order.gross_cents - v_order.external_fees_cents);
    if v_net < 0 or v_net > v_order.gross_cents then
      raise exception 'valor líquido inválido' using errcode = '22023';
    end if;
    if coalesce(p_split_cents, 0) < 0 or coalesce(p_split_cents, 0) > v_net then
      raise exception 'valor de split inválido' using errcode = '22023';
    end if;
    update public.orders set status = 'paid', paid_at = now(), actual_fee_cents = gross_cents - v_net
     where id = v_order.id
     returning * into v_order;
    perform private.ledger_post_sale(v_order, v_net, v_event);
    perform private.ledger_post_split(v_order, p_split_cents, v_event);

    if v_order.kind = 'ppv' then
      insert into public.entitlements (user_id, kind, target_id, order_id)
      values (v_order.buyer_id, 'post', v_order.target_id, v_order.id) on conflict do nothing;
    elsif v_order.kind = 'package' then
      insert into public.entitlements (user_id, kind, target_id, order_id)
      values (v_order.buyer_id, 'package_version', v_order.target_id, v_order.id) on conflict do nothing;
    elsif v_order.kind = 'subscription' then
      insert into public.subscriptions (fan_id, creator_id, price_cents, status, current_period_end, last_order_id,
                                        provider, provider_subscription_id)
      values (v_order.buyer_id, v_order.creator_id, v_order.gross_cents, 'active', now() + interval '30 days',
              v_order.id, v_order.provider, v_order.provider_subscription_id)
      on conflict (fan_id, creator_id) do update
        set status = case when public.subscriptions.cancel_at_period_end then public.subscriptions.status
                          else 'active' end,
            price_cents = excluded.price_cents,
            current_period_end = greatest(public.subscriptions.current_period_end, now()) + interval '30 days',
            last_order_id = excluded.last_order_id,
            provider = excluded.provider,
            provider_subscription_id = coalesce(excluded.provider_subscription_id,
                                                public.subscriptions.provider_subscription_id);
    end if;
    return 'paid';
  elsif p_status = 'failed' then
    if v_order.status = 'pending' then
      update public.orders set status = 'failed' where id = v_order.id;
    end if;
    return 'failed';
  else -- refunded / chargeback: revoga o acesso e reverte a venda. No estorno, o provedor também
       -- devolve o split da subconta do criador (ver private.ledger_post_reversal).
    if v_order.status <> 'paid' then return 'ignored'; end if;
    update public.orders set status = p_status::public.order_status where id = v_order.id;
    perform private.ledger_post_reversal(v_order.id,
      case when p_status = 'refunded' then 'refund' else 'chargeback' end, v_event);
    update public.entitlements set revoked_at = now() where order_id = v_order.id and revoked_at is null;
    if v_order.kind = 'subscription' then
      update public.subscriptions set status = 'expired', current_period_end = now()
       where fan_id = v_order.buyer_id and creator_id = v_order.creator_id and last_order_id = v_order.id;
    end if;
    return p_status;
  end if;
end;
$$;
revoke execute on function public.confirm_payment(text, text, text, text, jsonb, integer, integer)
  from public, anon, authenticated;
grant execute on function public.confirm_payment(text, text, text, text, jsonb, integer, integer) to service_role;

create or replace function private.notify_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_buyer text := private.display_name(new.buyer_id);
  v_value text := 'R$ ' || replace(to_char(new.gross_cents / 100.0, 'FM999999990.00'), '.', ',');
begin
  if new.status = 'paid' and old.status in ('pending', 'failed') then
    if new.kind = 'tip' then
      perform private.notify(new.creator_id, 'tip', v_buyer || ' te enviou um mimo de ' || v_value,
        'Líquido para você: R$ ' || replace(to_char(new.creator_net_cents / 100.0, 'FM999999990.00'), '.', ','),
        '/estudio/extrato', new.buyer_id);
    elsif new.kind = 'subscription' and new.renewal_of is not null then
      perform private.notify(new.creator_id, 'renewal', v_buyer || ' renovou a assinatura',
        'Mensalidade de ' || v_value, '/estudio/extrato', new.buyer_id);
    elsif new.kind = 'subscription' then
      perform private.notify(new.creator_id, 'new_subscriber', v_buyer || ' assinou o seu perfil',
        'Assinatura mensal de ' || v_value, '/estudio/vendas', new.buyer_id);
    else
      perform private.notify(new.creator_id, 'sale', 'Nova venda: ' || v_value,
        new.description || ' · comprado por ' || v_buyer, '/estudio/extrato', new.buyer_id);
    end if;
  elsif new.status = 'failed' and old.status = 'pending' and new.kind = 'subscription'
        and new.renewal_of is not null then
    perform private.notify(new.buyer_id, 'payment_failed', 'Não conseguimos renovar sua assinatura',
      'O pagamento da mensalidade de ' || private.display_name(new.creator_id)
        || ' não foi aprovado. Assine de novo para manter o acesso.',
      '/biblioteca?aba=assinaturas', new.creator_id);
  end if;
  return new;
end;
$$;

create or replace function private.deliver_tip_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conv public.conversations;
begin
  if new.kind <> 'tip' or new.tip_message is null or new.status <> 'paid'
     or old.status not in ('pending', 'failed') then
    return new;
  end if;
  if private.is_blocked_between(new.buyer_id, new.creator_id) then return new; end if;
  insert into public.conversations (creator_id, fan_id) values (new.creator_id, new.buyer_id)
  on conflict (creator_id, fan_id) do update set creator_id = excluded.creator_id
  returning * into v_conv;
  perform private.insert_message(gen_random_uuid(), v_conv, new.buyer_id,
    '🎁 Mimo de ' || private.brl(new.gross_cents) || E'\n' || new.tip_message, null, '[]'::jsonb, null);
  return new;
end;
$$;

create or replace function private.promotion_redeem()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.promotion_id is not null and new.status = 'paid' and old.status in ('pending', 'failed') then
    update public.subscription_promotions
       set redemptions = redemptions + 1,
           ended_at = case when max_redemptions is not null and redemptions + 1 >= max_redemptions
                           then now() else ended_at end
     where id = new.promotion_id;
  end if;
  return new;
end;
$$;

revoke execute on function public.create_renewal_order(text, text, text, integer) from public, anon, authenticated;
grant execute on function public.create_renewal_order(text, text, text, integer) to service_role;
