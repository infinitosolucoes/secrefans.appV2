begin;
create extension if not exists pgtap with schema extensions;
select plan(25);

create function pg_temp.sofia_as(p_user uuid, p_aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_user, 'aal', p_aal, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end;
$$;

select is((select enabled from public.sofia_config), false, 'Sofia starts disabled');
insert into public.user_roles(user_id, role) values
  ('00000000-0000-4000-a000-000000000001', 'creator'),
  ('00000000-0000-4000-a000-000000000002', 'creator');

select pg_temp.sofia_as('00000000-0000-4000-a000-000000000004');
select throws_ok($$select public.sofia_admin_overview()$$, '42501', null, 'Super Admin needs MFA');
reset role;
select pg_temp.sofia_as('00000000-0000-4000-a000-000000000002', 'aal2');
select throws_ok($$select public.sofia_admin_overview()$$, '42501', null, 'Creator cannot see admin metrics');
select throws_ok($$select public.sofia_reserve(null,null,null,null)$$, '42501', null, 'Creator cannot bypass server reservation');
reset role;
select pg_temp.sofia_as('00000000-0000-4000-a000-000000000004', 'aal2');
select lives_ok($$select public.sofia_admin_update(true, 'openai/gpt-6-luna', 2, 1024, 'Prompt da Sofia', 'Teste isolado')$$,
  'Super Admin updates configuration with MFA');
select is(public.sofia_admin_overview() #>> '{config,prompt}', 'Prompt da Sofia', 'New prompt version is active');
reset role;
select is((select count(*) from public.admin_audit_logs where action = 'sofia.config.update'), 1::bigint, 'Change is audited');

set local role service_role;
select is(public.sofia_reserve('00000000-0000-4000-a000-000000000002','10000000-0000-4000-a000-000000000001',null,null)->>'code',
  'reserved', 'First attempt reserves quota');
select is(public.sofia_reserve('00000000-0000-4000-a000-000000000002','10000000-0000-4000-a000-000000000001',null,null)->>'code',
  'existing', 'Duplicate has no second reservation');
select is(public.sofia_reserve('00000000-0000-4000-a000-000000000002','10000000-0000-4000-a000-000000000002',null,null)->>'code',
  'busy', 'Only one running generation per creator');
select set_config('test.sofia_conversation', public.sofia_begin('00000000-0000-4000-a000-000000000002',
  '10000000-0000-4000-a000-000000000001','Planejar a semana')->>'conversationId', true);
select is(public.sofia_delete('00000000-0000-4000-a000-000000000002',current_setting('test.sofia_conversation')::uuid),
  'busy', 'Cannot delete while generation is active');
update public.sofia_messages set content = 'Resposta parcial' where request_id = '10000000-0000-4000-a000-000000000001'
  and role = 'assistant';
select public.sofia_finish('00000000-0000-4000-a000-000000000002','10000000-0000-4000-a000-000000000001','cancelled',null,null,null);
reset role;

select pg_temp.sofia_as('00000000-0000-4000-a000-000000000002');
select is((select count(*) from public.sofia_conversations), 1::bigint, 'Owner sees their conversation');
select is((select content from public.sofia_messages where role = 'assistant'), 'Resposta parcial', 'Partial text survives cancellation');
reset role;
insert into auth.mfa_factors(id, user_id, factor_type, status, created_at, updated_at, secret)
  values (gen_random_uuid(), '00000000-0000-4000-a000-000000000002', 'totp', 'verified', now(), now(), 'PGTAP-ONLY');
select pg_temp.sofia_as('00000000-0000-4000-a000-000000000002');
select is((select count(*) from public.sofia_messages), 0::bigint, 'Creator with MFA cannot read history at AAL1');
reset role;
select pg_temp.sofia_as('00000000-0000-4000-a000-000000000002', 'aal2');
select is((select count(*) from public.sofia_messages), 2::bigint, 'Creator with MFA can read own history at AAL2');
reset role;
select pg_temp.sofia_as('00000000-0000-4000-a000-000000000001');
select is((select count(*) from public.sofia_conversations), 0::bigint, 'Other creator cannot see conversation');
select is((select count(*) from public.sofia_messages), 0::bigint, 'Other creator cannot see messages');
reset role;
select pg_temp.sofia_as('00000000-0000-4000-a000-000000000004', 'aal2');
select is((select count(*) from public.sofia_messages), 0::bigint, 'Super Admin cannot see private transcripts');
reset role;

set local role service_role;
select is(public.sofia_delete('00000000-0000-4000-a000-000000000001',current_setting('test.sofia_conversation')::uuid),
  'missing', 'Other creator cannot delete conversation');
select is(public.sofia_reserve('00000000-0000-4000-a000-000000000002','10000000-0000-4000-a000-000000000002',
  current_setting('test.sofia_conversation')::uuid,'10000000-0000-4000-a000-000000000001')->>'retryMessage',
  'Planejar a semana', 'Retry uses the original approved question');
select public.sofia_begin('00000000-0000-4000-a000-000000000002','10000000-0000-4000-a000-000000000002','Planejar a semana');
reset role;
select is((select count(*) from public.sofia_messages where role = 'user'), 1::bigint, 'Retry does not duplicate the user message');
update public.sofia_usage set created_at = now() - interval '3 minutes' where request_id = '10000000-0000-4000-a000-000000000002';
set local role service_role;
select is(public.sofia_reserve('00000000-0000-4000-a000-000000000002','10000000-0000-4000-a000-000000000003',null,null)->>'code',
  'limit', 'Expired work is reconciled without bypassing the daily quota');
reset role;
select is((select status from public.sofia_messages where request_id = '10000000-0000-4000-a000-000000000002'), 'failed', 'Orphaned generation is settled');
update public.sofia_conversations set updated_at = now() - interval '91 days';
set local role service_role;
select public.sofia_cleanup();
reset role;
select is((select count(*) from public.sofia_conversations), 0::bigint, 'Retention removes the old conversation');
select is((select count(*) from public.sofia_messages), 0::bigint, 'Retention cascades into messages');
select * from finish();
rollback;
