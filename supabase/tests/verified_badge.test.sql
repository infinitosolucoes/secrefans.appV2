-- Selo de verificado: só com verificação de identidade aprovada (papel de criador não basta).
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

delete from public.creator_verifications where user_id = '00000000-0000-4000-a000-000000000002';
delete from public.posts where creator_id = '00000000-0000-4000-a000-000000000002';
insert into public.user_roles (user_id, role) values ('00000000-0000-4000-a000-000000000002', 'creator') on conflict do nothing;
insert into public.posts (id, creator_id, body, visibility, status, content_attested_at, content_attestation_version) values
  ('10000000-0000-4000-a000-0000000000b1', '00000000-0000-4000-a000-000000000002', 'pub', 'free', 'published', now(), 1);

set local role anon;
select is((select is_verified from public.public_profiles where id = '00000000-0000-4000-a000-000000000002'), false,
  'criador sem verificação aprovada não tem selo');
select is((select creator_verified from public.feed_posts where id = '10000000-0000-4000-a000-0000000000b1'), false,
  'publicação de criador sem verificação aprovada não tem selo');
reset role;

insert into public.creator_verifications (id, user_id, status, legal_name, birth_date, document_front_path, selfie_path,
  decided_at, decision_reason)
values ('99999999-0000-4000-a000-0000000000b1', '00000000-0000-4000-a000-000000000002', 'approved', 'Criador Teste',
  '1990-01-01', 'x/doc.jpg', 'x/selfie.jpg', now(), 'ok');

set local role anon;
select is((select is_verified from public.public_profiles where id = '00000000-0000-4000-a000-000000000002'), true,
  'verificação aprovada dá o selo no perfil');
select is((select creator_verified from public.feed_posts where id = '10000000-0000-4000-a000-0000000000b1'), true,
  'verificação aprovada dá o selo na publicação');
reset role;

update public.creator_verifications set status = 'suspended', decision_reason = 'suspensa'
 where id = '99999999-0000-4000-a000-0000000000b1';
set local role anon;
select is((select is_verified from public.public_profiles where id = '00000000-0000-4000-a000-000000000002'), false,
  'verificação suspensa tira o selo');
reset role;

select * from finish();
rollback;
