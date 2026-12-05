-- Versões do app / novidades: leitura pública só do publicado, escrita só por settings.manage com MFA.
-- Usuários do seed.sql: fan ...001, criador ...002, super_admin ...004.
begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

create or replace function pg_temp.as_user(uid uuid, aal text default 'aal1') returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', aal)::text, true);
  execute 'set local role authenticated';
end; $$;

-- Sem MFA e criador não escrevem; anon nem executa a função.
select pg_temp.as_user('00000000-0000-4000-a000-000000000004');
select throws_ok($$ select public.save_app_release(null, '9.9.9', 'Primeira versão', array['a'], false, 'sem mfa no teste') $$,
  '42501', null, 'sem MFA não cria');
reset role;
select pg_temp.as_user('00000000-0000-4000-a000-000000000002', 'aal2');
select throws_ok($$ select public.save_app_release(null, '9.9.9', 'Primeira versão', array['a'], false, 'criador não pode') $$,
  '42501', null, 'criador não cria');
reset role;
set local role anon;
select throws_ok($$ select public.save_app_release(null, '9.9.9', 'Primeira versão', array['a'], false, 'anon não pode') $$,
  '42501', null, 'anon não executa a RPC');
reset role;

select pg_temp.as_user('00000000-0000-4000-a000-000000000004', 'aal2');
select throws_ok($$ select public.save_app_release(null, '1.0', 'Primeira versão', array['a'], false, 'versão torta') $$,
  '22023', null, 'versão precisa ser X.Y.Z');
select throws_ok($$ select public.save_app_release(null, '9.9.9', 'Primeira versão', array['a'], false, 'oi') $$,
  '22023', null, 'motivo obrigatório');
select throws_ok($$ select public.save_app_release(null, '9.9.9', 'Primeira versão', array[]::text[], true, 'publicar sem itens') $$,
  '22023', null, 'não publica sem novidades');

-- Rascunho -> publicado.
select lives_ok($$ select public.save_app_release(null, '9.9.9', 'Primeira versão', array['Feed novo', '  ', 'Chat melhor'], false, 'rascunho inicial') $$,
  'cria rascunho');
reset role;
select is((select items from public.app_releases where version = '9.9.9'), array['Feed novo', 'Chat melhor'], 'itens vazios somem');
select is((select status from public.app_releases where version = '9.9.9'), 'draft', 'nasce como rascunho');

-- Visitante não vê rascunho.
set local role anon;
select is((select count(*)::int from public.app_releases where version = '9.9.9'), 0, 'anon não vê rascunho');
reset role;

select pg_temp.as_user('00000000-0000-4000-a000-000000000004', 'aal2');
select lives_ok($$ select public.save_app_release((select id from public.app_releases where version = '9.9.9'), '9.9.9', 'Primeira versão', array['Feed novo', 'Chat melhor'], true, 'publicando a primeira') $$,
  'publica');
select throws_ok($$ select public.save_app_release((select id from public.app_releases where version = '9.9.9'), '9.9.8', 'Primeira versão', array['Feed novo'], true, 'trocar número') $$,
  '22023', null, 'publicada não muda de número');
select throws_ok($$ select public.delete_app_release_draft((select id from public.app_releases where version = '9.9.9'), 'excluir publicada') $$,
  '22023', null, 'publicada não é excluída');
reset role;

set local role anon;
select is((select count(*)::int from public.app_releases where version = '9.9.9'), 1, 'anon vê a publicada');
reset role;
select ok((select published_at is not null from public.app_releases where version = '9.9.9'), 'data de publicação gravada');
select ok((select count(*) = 1 from public.admin_audit_logs where action = 'release.publish' and reason = 'publicando a primeira'),
  'publicação auditada');

select * from finish();
rollback;
