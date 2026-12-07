begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

select ok(not has_function_privilege('authenticated', 'public.import_lovable_pre_registrations(jsonb)', 'EXECUTE'),
  'usuário comum não pode importar pré-cadastros');

create temp table launch_fixture as
  select '[
    {"name":"Fã existente","email":" FA@secretfans.test ","profile_type":"fan","lgpd_consent":true,"consented_at":"2026-11-01T10:00:00Z"},
    {"name":"Pessoa nova","email":"launch_lead@example.test","profile_type":"creator","lgpd_consent":true,"consented_at":"2026-11-01T10:00:00Z"},
    {"name":"Sem aceite","email":"no_consent@example.test","profile_type":"fan","lgpd_consent":false,"consented_at":"2026-11-01T10:00:00Z"}
  ]'::jsonb as leads;

select is(public.import_lovable_pre_registrations((select leads from launch_fixture)), 2,
  'importa somente os registros com consentimento');
select is(public.import_lovable_pre_registrations((select leads from launch_fixture)), 0,
  'reimportação não duplica linhas');
select is((select converted_user_id from public.pre_registrations where email = 'fa@secretfans.test'),
  '00000000-0000-4000-a000-000000000001'::uuid, 'vincula conta previamente confirmada');
select is((select converted_user_id from public.pre_registrations where email = 'launch_lead@example.test'),
  null::uuid, 'pré-cadastro não cria conta automaticamente');

update public.feature_flags set enabled = false where key in ('payments_enabled', 'wallets');

insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-4000-a000-000000000011', 'launch_lead@example.test',
        '{"handle":"launch_lead","display_name":"Lead Teste"}');
select is((select converted_user_id from public.pre_registrations where email = 'launch_lead@example.test'),
  null::uuid, 'conta sem e-mail confirmado não reivindica pré-cadastro');
select is((select dm_policy from public.profiles where id = '00000000-0000-4000-a000-000000000011'),
  'everyone', 'conta nova pode receber mensagens na versão gratuita');

update auth.users set email_confirmed_at = now() where id = '00000000-0000-4000-a000-000000000011';
select is((select converted_user_id from public.pre_registrations where email = 'launch_lead@example.test'),
  '00000000-0000-4000-a000-000000000011'::uuid, 'confirmação vincula a conta ao pré-cadastro');

select throws_ok($$ insert into public.orders default values $$,
  '42501', 'Recurso comercial indisponível', 'pedido direto pelo banco é bloqueado');
select throws_ok($$ insert into public.withdrawals default values $$,
  '42501', 'Recurso comercial indisponível', 'saque direto pelo banco é bloqueado');

select * from finish();
rollback;
