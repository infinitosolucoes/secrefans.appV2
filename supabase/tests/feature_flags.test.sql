-- Feature flags: leitura pública, alternância só por settings.manage com MFA, motivo e auditoria.
-- Usuários do seed.sql: fan ...001, criador ...002, super_admin ...004.
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

create or replace function pg_temp.as_user(uid uuid, aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
  execute 'set local role authenticated';
end; $$;

-- Visitante (anon) lê o estado das flags.
set local role anon;
select is((select public.get_feature_flags() ->> 'payments_enabled'), 'true', 'anon lê payments_enabled');
select ok(public.get_feature_flags() ?& array['payments_enabled', 'creator_publishing', 'wallets', 'audience_age_verification', 'events_enabled'],
  'as flags disponíveis aparecem na consulta pública');
select throws_ok($$ select public.set_feature_flag('payments_enabled', false, 'tentativa anônima') $$,
  '42501', null, 'anon não altera flags');
reset role;

-- Sem MFA e sem permissão não altera.
select pg_temp.as_user('00000000-0000-4000-a000-000000000004');
select throws_ok($$ select public.set_feature_flag('payments_enabled', false, 'sem mfa no teste') $$,
  '42501', null, 'sem MFA não altera');
reset role;
select pg_temp.as_user('00000000-0000-4000-a000-000000000002', 'aal2');
select throws_ok($$ select public.set_feature_flag('payments_enabled', false, 'criador não pode') $$,
  '42501', null, 'criador não altera flags');
reset role;

-- Super admin com MFA.
select pg_temp.as_user('00000000-0000-4000-a000-000000000004', 'aal2');
select throws_ok($$ select public.set_feature_flag('payments_enabled', false, 'oi') $$,
  '22023', null, 'motivo obrigatório');
select throws_ok($$ select public.set_feature_flag('nao_existe', false, 'flag inexistente') $$,
  'P0002', null, 'flag desconhecida');
select lives_ok($$ select public.set_feature_flag('payments_enabled', false, 'incidente no provedor') $$,
  'super admin com MFA desliga a flag');
reset role;

select is((select enabled from public.feature_flags where key = 'payments_enabled'), false, 'flag gravada');
set local role anon;
select is((select public.get_feature_flags() ->> 'payments_enabled'), 'false', 'anon já enxerga o novo estado');
reset role;
select is((select metadata from public.admin_audit_logs where action = 'feature_flag.update' and target_id = 'payments_enabled'
            order by created_at desc limit 1),
  jsonb_build_object('old', true, 'new', false), 'auditoria guarda o valor anterior e o novo');

select * from finish();
rollback;
