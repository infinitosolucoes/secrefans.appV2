begin;
create extension if not exists pgtap with schema extensions;
select plan(26);

create function pg_temp.platform_user(uid uuid, aal text)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',
    json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
  execute 'set local role authenticated';
end;
$$;

create function pg_temp.platform_upload(filename text)
returns text language sql immutable as $$
  select '00000000-0000-4000-a000-000000000004/81000000-0000-4000-a000-000000000005/' || filename
$$;

create function pg_temp.platform_attachments()
returns jsonb language sql immutable as $$
  select jsonb_build_array(
    jsonb_build_object('kind', 'image', 'path',
      pg_temp.platform_upload('82000000-0000-4000-a000-000000000001.webp'), 'poster', null),
    jsonb_build_object('kind', 'video', 'path',
      pg_temp.platform_upload('82000000-0000-4000-a000-000000000002.mp4'), 'poster',
      pg_temp.platform_upload('82000000-0000-4000-a000-000000000003.webp'))
  )
$$;

insert into storage.objects (bucket_id, name, owner_id, metadata)
select 'platform-feed-media', pg_temp.platform_upload(filename),
  '00000000-0000-4000-a000-000000000004', jsonb_build_object('mimetype', mime)
from (values
  ('82000000-0000-4000-a000-000000000001.webp', 'image/webp'),
  ('82000000-0000-4000-a000-000000000002.mp4', 'video/mp4'),
  ('82000000-0000-4000-a000-000000000003.webp', 'image/webp'),
  ('82000000-0000-4000-a000-000000000004.webp', 'image/webp')
) as files(filename, mime);

insert into public.user_roles (user_id, role)
values ('00000000-0000-4000-a000-000000000002', 'creator') on conflict do nothing;

select pg_temp.platform_user('00000000-0000-4000-a000-000000000001', 'aal1');
select throws_ok($$ select public.publish_platform_feed_post(
  '81000000-0000-4000-a000-000000000001', 'Aviso', 'Publicação global', 'Teste de publicação'
) $$, '42501', null, 'Um fã não publica no feed da plataforma');
select is((select count(*) from storage.objects where bucket_id = 'platform-feed-media'),
  0::bigint, 'Um fã não vê anexos antes da publicação');
select throws_ok($$ insert into storage.objects (bucket_id, name) values (
  'platform-feed-media', '00000000-0000-4000-a000-000000000001/test.webp'
) $$, '42501', null, 'Um fã não pode enviar anexos para o feed da plataforma');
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
select throws_ok($$ select public.publish_platform_feed_post(
  '81000000-0000-4000-a000-000000000006', 'Fotos e vídeos', '', 'Teste de publicação',
  pg_temp.platform_attachments()
) $$, '22023', null, 'A publicação não pode usar arquivos de outro envio');
select lives_ok($$ select public.publish_platform_feed_post(
  '81000000-0000-4000-a000-000000000005', 'Fotos e vídeos', '', 'Teste de publicação',
  pg_temp.platform_attachments()
) $$, 'A equipe pode publicar uma foto e um vídeo com miniatura sem mensagem');
select is((select media from public.platform_feed_posts
  where id = '81000000-0000-4000-a000-000000000005'), pg_temp.platform_attachments(),
  'A publicação mantém os arquivos na ordem selecionada');
select throws_ok($$ select public.publish_platform_feed_post(
  '81000000-0000-4000-a000-000000000005', 'Fotos e vídeos', 'Outra mensagem', 'Teste de publicação',
  pg_temp.platform_attachments() - 1
) $$, '23505', null, 'Repetir o ID com outro conteúdo não altera a publicação');
-- Simula a remoção pelo Storage API e mantém a checagem da política RLS.
set local storage.allow_delete_query = 'true';
with deleted as (
  delete from storage.objects where bucket_id = 'platform-feed-media' returning id
)
select is((select count(*) from deleted), 1::bigint, 'A equipe só pode apagar uploads sem publicação');
reset storage.allow_delete_query;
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
select is((select count(*) from storage.objects where bucket_id = 'platform-feed-media'),
  3::bigint, 'Um fã vê a foto, o vídeo e a miniatura publicados');
select is((select count(*) from public.support_messages), 2::bigint, 'Fã lê apenas o próprio histórico');
select is((select count(*) from public.notifications where link = '/mensagens/suporte'),
  1::bigint, 'O fã recebe uma única notificação da resposta');
reset role;

select is((select count(*) from public.admin_audit_logs
  where action = 'platform_feed.publish' and target_id = '81000000-0000-4000-a000-000000000001'),
  1::bigint, 'A publicação é auditada uma vez');

select * from finish();
rollback;
