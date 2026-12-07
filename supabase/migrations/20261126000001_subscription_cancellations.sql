create table public.subscription_cancellations (
  provider_subscription_id text primary key,
  next_attempt_at timestamptz not null default now()
);

alter table public.subscription_cancellations enable row level security;
revoke all on public.subscription_cancellations from public, anon, authenticated;
grant select, update, delete on public.subscription_cancellations to service_role;
create index subscription_cancellations_next_attempt_idx
  on public.subscription_cancellations (next_attempt_at, provider_subscription_id);

-- Guarda a referência exata da recorrência na mesma transação que cancela o acesso futuro.
drop function public.cancel_subscription(uuid);
create function public.cancel_subscription(p_creator_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_provider text;
  v_provider_subscription_id text;
begin
  update public.subscriptions
     set status = 'canceled', cancel_at_period_end = true
   where fan_id = auth.uid() and creator_id = p_creator_id and status = 'active'
   returning provider, provider_subscription_id into v_provider, v_provider_subscription_id;

  if not found then
    raise exception 'assinatura não encontrada' using errcode = 'P0002';
  end if;

  if v_provider = 'asaas' and v_provider_subscription_id is not null then
    insert into public.subscription_cancellations (provider_subscription_id)
    values (v_provider_subscription_id)
    on conflict (provider_subscription_id) do nothing;
    return v_provider_subscription_id;
  end if;

  return null;
end;
$$;

revoke execute on function public.cancel_subscription(uuid) from public, anon;
grant execute on function public.cancel_subscription(uuid) to authenticated;
