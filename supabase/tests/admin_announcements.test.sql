begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

create function pg_temp.announcement_user(uid uuid, aal text)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
  execute 'set local role authenticated';
end;
$$;

insert into public.user_roles (user_id, role)
values ('00000000-0000-4000-a000-000000000002', 'creator') on conflict do nothing;
update public.profiles set status = 'blocked' where id = '00000000-0000-4000-a000-000000000003';

select pg_temp.announcement_user('00000000-0000-4000-a000-000000000001', 'aal2');
select throws_ok($$ select public.send_admin_announcement(
  '80000000-0000-4000-a000-000000000001', 'creators', 'Aviso', 'Mensagem', 'Teste de envio'
) $$, '42501', null, 'Usuário comum não pode enviar');
reset role;

select pg_temp.announcement_user('00000000-0000-4000-a000-000000000004', 'aal1');
select throws_ok($$ select public.send_admin_announcement(
  '80000000-0000-4000-a000-000000000001', 'creators', 'Aviso', 'Mensagem', 'Teste de envio'
) $$, '42501', null, 'O super admin precisa de MFA');
reset role;

select pg_temp.announcement_user('00000000-0000-4000-a000-000000000004', 'aal2');
select throws_ok($$ select public.send_admin_announcement(
  '80000000-0000-4000-a000-000000000001', 'invalid', 'Aviso', 'Mensagem', 'Teste de envio'
) $$, '22023', null, 'Público inválido não gera envio');
select is(public.send_admin_announcement(
  '80000000-0000-4000-a000-000000000001', 'creators', 'Aviso', 'Mensagem', 'Teste de envio'
), 1, 'Criadores recebem o comunicado');
select is(public.send_admin_announcement(
  '80000000-0000-4000-a000-000000000001', 'creators', 'Aviso', 'Mensagem', 'Teste de envio'
), 1, 'Nova tentativa retorna a contagem original');
select throws_ok($$ select public.send_admin_announcement(
  '80000000-0000-4000-a000-000000000001', 'all', 'Aviso', 'Mensagem', 'Teste de envio'
) $$, '23505', null, 'A mesma solicitação não pode mudar o público');
select is(public.send_admin_announcement(
  '80000000-0000-4000-a000-000000000002', 'users', 'Novidade', 'Mensagem', 'Teste de envio'
), 2, 'Usuários ativos sem papel de criador recebem o comunicado');
select is(public.send_admin_announcement(
  '80000000-0000-4000-a000-000000000003', 'all', 'Plataforma', 'Mensagem', 'Teste de envio'
), 3, 'Envio geral contempla todas as contas ativas uma vez');
reset role;

select results_eq(
  $$ select user_id, email_status from public.notifications
     where kind = 'platform_announcement' and title = 'Aviso' $$,
  $$ values ('00000000-0000-4000-a000-000000000002'::uuid, 'none'::text) $$,
  'O criador recebe uma única notificação no site'
);
select is((select count(*)::integer from public.notifications
  where kind = 'platform_announcement' and user_id = '00000000-0000-4000-a000-000000000003'),
  0, 'Conta bloqueada fica fora dos envios');
select is((select count(*)::integer from public.admin_audit_logs
  where action = 'announcement.send' and reason = 'Teste de envio'
    and actor_id = '00000000-0000-4000-a000-000000000004'),
  3, 'Cada envio concluído é auditado uma vez');

select * from finish();
rollback;
