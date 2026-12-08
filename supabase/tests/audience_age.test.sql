begin;
create extension if not exists pgtap with schema extensions;
select plan(17);

insert into public.user_roles(user_id, role)
values ('00000000-0000-4000-a000-000000000002', 'creator')
on conflict do nothing;
insert into public.posts(id, creator_id, body, visibility, status, content_attested_at)
values ('31000000-0000-4000-8000-000000000001', '00000000-0000-4000-a000-000000000002',
        'Post restrito no teste', 'free', 'published', now());
insert into public.post_media(post_id, creator_id, storage_path)
values ('31000000-0000-4000-8000-000000000001', '00000000-0000-4000-a000-000000000002',
        '00000000-0000-4000-a000-000000000002/31000000-0000-4000-8000-000000000001/31000000-0000-4000-8000-000000000002.webp');

set local role anon;
select is(public.audience_age_status(), 'off', 'instalação começa desligada');
select is((select count(*)::int from public.feed_posts where id = '31000000-0000-4000-8000-000000000001'), 1,
  'o comportamento anterior permanece durante a preparação');
reset role;

update public.feature_flags set enabled = true where key = 'audience_age_verification';
select is((select count(*)::int from storage.buckets
  where id in ('avatars','banners','package-covers') and public), 0, 'capas e fotos deixam de ser públicas');

set local role anon;
select is(public.audience_age_status(), 'required', 'visitante precisa verificar a idade');
select is((select count(*)::int from public.feed_posts), 0, 'visitante não lista posts');
select is((select count(*)::int from public.public_profiles), 0, 'visitante não lista perfis');
select is((select count(*)::int from public.public_packages), 0, 'visitante não lista títulos de pacotes');
select is(public.can_view_post_media('31000000-0000-4000-8000-000000000001'), false,
  'visitante não acessa mídia pela função de autorização');
reset role;

select throws_ok($$insert into auth.users(id, email, raw_user_meta_data)
  values ('31000000-0000-4000-8000-000000000003','age-block@test.invalid','{}')$$,
  '42501', 'age verification required', 'cadastro sem verificação é recusado no Auth');
insert into public.audience_age_checks(id, return_path, expires_at, verified_at)
values ('31000000-0000-4000-8000-000000000004','/criar-conta',now() + interval '20 minutes', now());
select lives_ok($$insert into auth.users(id, email, raw_user_meta_data)
  values ('31000000-0000-4000-8000-000000000005','age-verified@test.invalid',
          '{"handle":"ageverified","audience_age_proof":"31000000-0000-4000-8000-000000000004"}')$$,
  'cadastro consome uma prova aprovada');
select is((select raw_user_meta_data ? 'audience_age_proof' from auth.users
   where id = '31000000-0000-4000-8000-000000000005'), false, 'prova temporária é removida dos metadados do usuário');
select throws_ok($$insert into auth.users(id, email, raw_user_meta_data)
  values ('31000000-0000-4000-8000-000000000006','age-replay@test.invalid',
          '{"handle":"agereplay","audience_age_proof":"31000000-0000-4000-8000-000000000004"}')$$,
  '42501', 'age verification required', 'prova consumida não cria outra conta');

select set_config('request.jwt.claims','{"sub":"31000000-0000-4000-8000-000000000005","role":"authenticated"}',true);
set local role authenticated;
select is(public.audience_age_status(), 'verified', 'o usuário que consumiu a prova está verificado');
select is((select count(*)::int from public.post_media_for('31000000-0000-4000-8000-000000000001')), 1,
  'usuário verificado vê conteúdo permitido');
select throws_ok($$select id from public.audience_age_checks$$, '42501', null,
  'a tabela de provas fica inacessível ao cliente');
reset role;

update public.audience_age_checks set expires_at = now() - interval '1 second'
where id = '31000000-0000-4000-8000-000000000004';
set local role authenticated;
select is(public.audience_age_status(), 'required', 'o acesso deixa de valer após a expiração');
select is((select count(*)::int from public.post_media_for('31000000-0000-4000-8000-000000000001')), 0,
  'prova expirada não libera mídia');
reset role;

select * from finish();
rollback;
