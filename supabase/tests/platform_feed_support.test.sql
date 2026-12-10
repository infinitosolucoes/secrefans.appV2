begin;
create extension if not exists pgtap with schema extensions;
select plan(18);

create function pg_temp.platform_user(uid uuid, aal text)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
  execute 'set local role authenticated';
end;
$$;

insert into public.user_roles (user_id, role)
values ('00000000-0000-4000-a000-000000000002', 'creator') on conflict do nothing;

select pg_temp.platform_user('00000000-0000-4000-a000-000000000001', 'aal1');
select throws_ok($$ select public.publish_platform_feed_post(
  '81000000-0000-4000-a000-000000000001', 'Aviso', 'Publicação global', 'Teste de publicação'
) $$, '42501', null, 'Um fã não publica no feed da plataforma');
select lives_ok($$ select public.send_support_message(
  '81000000-0000-4000-a000-000000000002', 'Preciso de ajuda.'
) $$, 'Um fã abre seu atendimento');
select throws_ok($$ select public.send_support_message(
  '81000000-0000-4000-a000-000000000003', 'Falsa resposta', '00000000-0000-4000-a000-000000000001'
) $$, '42501', null, 'Um fã não pode se passar pela equipe');
reset role;

select pg_temp.platform_user('00000000-0000-4000-a000-000000000004', 'aal1');
select throws_ok($$ select public.publish_platform_feed_post(
  '81000000-0000-4000-a000-000000000001', 'Aviso', 'Publicação global', 'Teste de publicação'
) $$, '42501', null, 'Publicar exige MFA');
select is((select count(*) from public.support_messages), 0::bigint, 'A caixa de suporte exige MFA');
reset role;

select pg_temp.platform_user('00000000-0000-4000-a000-000000000004', 'aal2');
select lives_ok($$ select public.publish_platform_feed_post(
  '81000000-0000-4000-a000-000000000001', 'Aviso', 'Publicação global', 'Teste de publicação'
) $$, 'Super admin pode publicar sem perfil de criador');
select lives_ok($$ select public.publish_platform_feed_post(
  '81000000-0000-4000-a000-000000000001', 'Aviso', 'Publicação global', 'Teste de publicação'
) $$, 'Repetir a publicação com o mesmo ID é seguro');
select is((select awaiting_reply from public.support_threads
  where user_id = '00000000-0000-4000-a000-000000000001'), true, 'A caixa destaca o atendimento pendente');
select lives_ok($$ select public.send_support_message(
  '81000000-0000-4000-a000-000000000003', 'Como podemos ajudar?', '00000000-0000-4000-a000-000000000001'
) $$, 'A equipe pode responder');
select lives_ok($$ select public.send_support_message(
  '81000000-0000-4000-a000-000000000003', 'Como podemos ajudar?', '00000000-0000-4000-a000-000000000001'
) $$, 'Repetir a resposta não duplica o envio');
select is((select awaiting_reply from public.support_threads
  where user_id = '00000000-0000-4000-a000-000000000001'), false, 'A conversa fica respondida');
reset role;

select pg_temp.platform_user('00000000-0000-4000-a000-000000000002', 'aal1');
select is((select count(*) from public.platform_feed_posts
  where id = '81000000-0000-4000-a000-000000000001'), 1::bigint, 'Criador vê a publicação global');
select is((select count(*) from public.support_messages), 0::bigint, 'Outro usuário não vê o chat do fã');
select lives_ok($$ select public.send_support_message(
  '81000000-0000-4000-a000-000000000004', 'Também preciso de ajuda.'
) $$, 'Criador pode falar com a equipe');
reset role;

select pg_temp.platform_user('00000000-0000-4000-a000-000000000001', 'aal1');
select is((select count(*) from public.platform_feed_posts
  where id = '81000000-0000-4000-a000-000000000001'), 1::bigint, 'Fã vê a publicação sem seguir o admin');
select is((select count(*) from public.support_messages), 2::bigint, 'Fã lê apenas o próprio histórico');
select is((select count(*) from public.notifications where link = '/mensagens/suporte'),
  1::bigint, 'O fã recebe uma única notificação da resposta');
reset role;

select is((select count(*) from public.admin_audit_logs
  where action = 'platform_feed.publish' and target_id = '81000000-0000-4000-a000-000000000001'),
  1::bigint, 'A publicação é auditada uma vez');

select * from finish();
rollback;
