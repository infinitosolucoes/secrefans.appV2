-- Fluxos de pagamento de ponta a ponta no banco: Pix pago depois de vencido e estorno com split.
-- Usuários do seed.sql: fã ...001, criador ...002.
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

create or replace function pg_temp.as_user(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  execute 'set local role authenticated';
end; $$;
create or replace function pg_temp.as_service() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  execute 'set local role service_role';
end; $$;
create or replace function pg_temp.creator_balance() returns integer language sql as $$
  select coalesce(sum(credit_cents) - sum(debit_cents), 0)::int from public.ledger_lines
   where account_code = 'creator_payable:00000000-0000-4000-a000-000000000002';
$$;

-- Estado limpo (desfeito no rollback) ----------------------------------------------
delete from public.ledger_lines;
delete from public.ledger_entries;
delete from public.entitlements;
delete from public.subscriptions;
delete from public.payment_events;
delete from public.orders;
delete from public.posts where creator_id = '00000000-0000-4000-a000-000000000002';
delete from public.user_blocks;
insert into public.user_roles (user_id, role) values ('00000000-0000-4000-a000-000000000002', 'creator') on conflict do nothing;
insert into public.creator_commission_acceptances (creator_id, rule_id)
  select '00000000-0000-4000-a000-000000000002', id from public.commission_rules where version = 1
  on conflict do nothing;
insert into public.posts (id, creator_id, body, visibility, price_cents, status, content_attested_at) values
  ('66666666-0000-4000-a000-000000000021', '00000000-0000-4000-a000-000000000002', 'ppv fluxo 1', 'ppv', 1990, 'published', now()),
  ('66666666-0000-4000-a000-000000000022', '00000000-0000-4000-a000-000000000002', 'ppv fluxo 2', 'ppv', 1990, 'published', now());

select pg_temp.as_user('00000000-0000-4000-a000-000000000001');
create temp table t_late as
  select public.create_order('ppv', '66666666-0000-4000-a000-000000000021', null, 'pix', 'flow-late-001') as id;
create temp table t_ref as
  select public.create_order('ppv', '66666666-0000-4000-a000-000000000022', null, 'pix', 'flow-refund-001') as id;
grant select on t_late, t_ref to authenticated, service_role;
reset role;

-- Pix vencido (OVERDUE) e pago depois: o dinheiro entrou, então o pedido vira pago --------
select pg_temp.as_service();
select public.prepare_order_charge((select id from t_late), 'asaas');
select public.attach_order_charge((select id from t_late), 'asaas', 'pay_late_1');
select is(public.confirm_payment('asaas', 'evt_late_overdue', 'pay_late_1', 'failed', '{}'::jsonb), 'failed',
  'Pix vencido marca o pedido como falho');
select is(public.confirm_payment('asaas', 'evt_late_paid', 'pay_late_1', 'paid', '{}'::jsonb, 1791, 1592), 'paid',
  'pagamento recebido depois do vencimento confirma o pedido');
reset role;
select is((select status::text from public.orders where id = (select id from t_late)), 'paid',
  'pedido vencido e pago fica pago');
select is((select count(*)::int from public.entitlements where order_id = (select id from t_late) and revoked_at is null), 1,
  'quem pagou depois do vencimento recebe o acesso');
select is((select count(*)::int from public.ledger_entries where order_id = (select id from t_late) and kind in ('sale', 'split_settlement')), 2,
  'venda e repasse via split lançados no ledger');
select pg_temp.as_service();
select is(public.confirm_payment('asaas', 'evt_late_failed_again', 'pay_late_1', 'failed', '{}'::jsonb), 'failed',
  'evento de falha atrasado não desfaz um pedido pago');
reset role;
select is((select status::text from public.orders where id = (select id from t_late)), 'paid',
  'pedido continua pago');

-- Estorno de venda com split: o Asaas devolve o split da subconta do criador -------------
select pg_temp.as_service();
select public.prepare_order_charge((select id from t_ref), 'asaas');
select public.attach_order_charge((select id from t_ref), 'asaas', 'pay_ref_1');
select is(public.confirm_payment('asaas', 'evt_ref_paid', 'pay_ref_1', 'paid', '{}'::jsonb, 1791, 1592), 'paid',
  'venda com split confirmada');
select is(public.confirm_payment('asaas', 'evt_ref_refund', 'pay_ref_1', 'refunded', '{}'::jsonb), 'refunded',
  'estorno aplicado');
reset role;
select is((select count(*)::int from public.ledger_entries where order_id = (select id from t_ref) and kind = 'split_reversal'), 1,
  'estorno reverte também o repasse via split');
select is(pg_temp.creator_balance(), 0,
  'criador não fica devendo o split que o Asaas já tirou da subconta dele');
select is((select (sum(debit_cents) - sum(credit_cents))::int from public.ledger_lines
            where account_code = 'provider_clearing:asaas'), 199,
  'no Asaas fica só a comissão da venda que não foi estornada');

select * from finish();
rollback;
