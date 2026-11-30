-- Selo de verificado: vem da verificação de identidade APROVADA, não do papel de criador.
-- (O papel pode existir sem verificação aprovada, ex.: concedido manualmente; e verificação
-- suspensa tira o selo.) Só expõe um booleano; nenhum dado da verificação sai daqui.

create or replace view public.public_profiles
with (security_invoker = false) as
  select p.id, p.handle, p.display_name, p.bio, p.avatar_path, p.banner_path,
         exists (select 1 from public.user_roles ur where ur.user_id = p.id and ur.role = 'creator') as is_creator,
         p.created_at, p.categories, p.links, p.socials, p.creator_type, p.subscription_price_cents,
         exists (select 1 from public.creator_verifications cv
                 where cv.user_id = p.id and cv.status = 'approved') as is_verified
  from public.profiles p
  where p.status = 'active' and p.visibility <> 'private';

create or replace view public.feed_posts
with (security_invoker = false) as
  select po.id, po.creator_id, pr.handle, pr.display_name, pr.avatar_path,
         po.body, po.visibility, po.price_cents, po.published_at,
         (select count(*) from public.post_media m where m.post_id = po.id)::integer as media_count,
         (select count(*) from public.post_likes l where l.post_id = po.id)::integer as like_count,
         (select count(*) from public.post_comments c where c.post_id = po.id and c.status = 'visible')::integer as comment_count,
         exists (select 1 from public.post_likes l where l.post_id = po.id and l.user_id = auth.uid()) as liked_by_me,
         public.can_view_post_media(po.id) as unlocked,
         (select count(*) from public.post_media m where m.post_id = po.id and m.kind = 'video')::integer as video_count,
         exists (select 1 from public.creator_verifications cv
                 where cv.user_id = po.creator_id and cv.status = 'approved') as creator_verified
  from public.posts po
  join public.profiles pr on pr.id = po.creator_id
  where po.status = 'published' and public.post_card_visible(po.id);
