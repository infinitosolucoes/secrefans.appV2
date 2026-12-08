-- Verificação de maioridade do público. A ativação exige credenciais Yoti homologadas.
insert into public.feature_flags (key, enabled, description) values
  ('audience_age_verification', false, 'Exige verificação documental de maioridade para cadastro e conteúdo restrito.');

create table public.audience_age_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  provider_session uuid unique,
  return_path text not null,
  expires_at timestamptz not null,
  verified_at timestamptz
);
create index audience_age_checks_user_idx on public.audience_age_checks (user_id, expires_at)
  where verified_at is not null;
create index audience_age_checks_expiry_idx on public.audience_age_checks (expires_at);
alter table public.audience_age_checks enable row level security;
revoke all on public.audience_age_checks from public, anon, authenticated;
grant select, insert, update, delete on public.audience_age_checks to service_role;

create function private.audience_age_required() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select enabled from public.feature_flags where key = 'audience_age_verification'), true);
$$;
revoke all on function private.audience_age_required() from public, anon, authenticated;

create function public.audience_age_status() returns text
language sql stable security definer set search_path = ''
as $$
  select case
    when not private.audience_age_required() then 'off'
    when exists (
      select 1 from public.audience_age_checks
      where user_id = (select auth.uid()) and verified_at is not null and expires_at > now()
    ) then 'verified'
    else 'required'
  end;
$$;
revoke all on function public.audience_age_status() from public;
grant execute on function public.audience_age_status() to anon, authenticated, service_role;

-- A prova para cadastro é consumida na mesma transação que cria auth.users.
-- Mesmo que ocorram dois cadastros concorrentes, só um pode usar a linha aprovada.
create function private.consume_audience_age_check() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_proof text := new.raw_user_meta_data ->> 'audience_age_proof';
begin
  if private.audience_age_required() then
    if v_proof is null or v_proof !~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then
      raise exception 'age verification required' using errcode = '42501';
    end if;
    update public.audience_age_checks
      set user_id = new.id, provider_session = null, return_path = '/inicio',
          expires_at = now() + interval '180 days'
      where id = v_proof::uuid and user_id is null and verified_at is not null and expires_at > now();
    if not found then
      raise exception 'age verification required' using errcode = '42501';
    end if;
  end if;
  if v_proof is not null then
    update auth.users set raw_user_meta_data = raw_user_meta_data - 'audience_age_proof'
      where id = new.id;
  end if;
  return new;
end;
$$;
revoke all on function private.consume_audience_age_check() from public, anon, authenticated;
create trigger on_auth_user_age_verified after insert on auth.users
  for each row execute function private.consume_audience_age_check();

-- Capas e mídia de perfil passam pela rota da aplicação depois da ativação da flag.
create function private.sync_audience_age_image_buckets() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update storage.buckets set public = not new.enabled
  where id in ('avatars', 'banners', 'package-covers');
  return new;
end;
$$;
revoke all on function private.sync_audience_age_image_buckets() from public, anon, authenticated;
create trigger sync_audience_age_image_buckets after update of enabled on public.feature_flags
  for each row when (new.key = 'audience_age_verification'
                     and new.enabled is distinct from old.enabled)
  execute function private.sync_audience_age_image_buckets();

-- As views e RPCs SECURITY DEFINER têm filtros próprios abaixo. Estas políticas
-- fecham também as leituras diretas com os papéis do PostgREST e do Storage.
create policy audience_age_read on public.posts as restrictive for select to anon, authenticated
  using ((select public.audience_age_status()) <> 'required');
create policy audience_age_read on public.post_media as restrictive for select to anon, authenticated
  using ((select public.audience_age_status()) <> 'required');
create policy audience_age_read on public.post_comments as restrictive for select to anon, authenticated
  using ((select public.audience_age_status()) <> 'required');
create policy audience_age_read on public.post_likes as restrictive for select to anon, authenticated
  using ((select public.audience_age_status()) <> 'required');
create policy audience_age_read on public.packages as restrictive for select to anon, authenticated
  using ((select public.audience_age_status()) <> 'required');
create policy audience_age_read on public.package_versions as restrictive for select to anon, authenticated
  using ((select public.audience_age_status()) <> 'required');
create policy audience_age_read on public.package_items as restrictive for select to anon, authenticated
  using ((select public.audience_age_status()) <> 'required');
create policy audience_age_read on public.conversations as restrictive for select to anon, authenticated
  using ((select public.audience_age_status()) <> 'required');
create policy audience_age_read on public.messages as restrictive for select to anon, authenticated
  using ((select public.audience_age_status()) <> 'required');
create policy audience_age_read on public.message_media as restrictive for select to anon, authenticated
  using ((select public.audience_age_status()) <> 'required');
create policy audience_age_read on public.message_broadcasts as restrictive for select to anon, authenticated
  using ((select public.audience_age_status()) <> 'required');
create policy audience_age_read on public.notifications as restrictive for select to anon, authenticated
  using ((select public.audience_age_status()) <> 'required');

create policy audience_age_media_read on storage.objects as restrictive for select to anon, authenticated
  using (bucket_id not in ('post-media', 'avatars', 'banners', 'package-covers')
         or (select public.audience_age_status()) <> 'required');

create or replace view public.public_profiles
with (security_invoker = false) as
  select p.id, p.handle, p.display_name, p.bio, p.avatar_path, p.banner_path,
         exists (select 1 from public.user_roles ur where ur.user_id = p.id and ur.role = 'creator') as is_creator,
         p.created_at, p.categories, p.links, p.socials, p.creator_type, p.subscription_price_cents,
         exists (select 1 from public.creator_verifications cv
                 where cv.user_id = p.id and cv.status = 'approved') as is_verified
  from public.profiles p
  where (select public.audience_age_status()) <> 'required' and p.status = 'active' and p.visibility <> 'private';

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
  where (select public.audience_age_status()) <> 'required' and po.status = 'published' and public.post_card_visible(po.id);

create or replace view public.public_packages
with (security_invoker = false) as
  select p.id, p.creator_id, pr.handle, pr.display_name,
         v.version, v.title, v.description, v.category, v.price_cents, v.audience, v.cover_path,
         (select count(*) from public.package_items i where i.version_id = v.id and i.kind = 'image')::integer as photo_count,
         (select count(*) from public.package_items i where i.version_id = v.id and i.kind = 'video')::integer as video_count,
         p.published_at, v.published_at as version_published_at,
         v.id as version_id
  from public.packages p
  join public.package_versions v on v.id = p.current_version_id
  join public.profiles pr on pr.id = p.creator_id
  where (select public.audience_age_status()) <> 'required' and p.status = 'published'
    and pr.status = 'active'
    and (pr.visibility = 'public'
         or p.creator_id = auth.uid()
         or (pr.visibility = 'followers' and exists (
               select 1 from public.follows f where f.follower_id = auth.uid() and f.creator_id = p.creator_id)))
    and (auth.uid() is null or not public.is_blocked_with(p.creator_id) or p.creator_id = auth.uid());

create or replace function public.post_card_visible(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.posts po
    join public.profiles pr on pr.id = po.creator_id
    where (select public.audience_age_status()) <> 'required' and po.id = p_post_id
      and pr.status = 'active'
      and (
        po.creator_id = auth.uid()
        or (
          po.status = 'published'
          and (
            pr.visibility = 'public'
            or (pr.visibility = 'followers' and exists (
              select 1 from public.follows f where f.follower_id = auth.uid() and f.creator_id = po.creator_id))
          )
          and (auth.uid() is null or not private.is_blocked_between(auth.uid(), po.creator_id))
        )
      )
  );
$$;

create or replace function public.can_view_post_media(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.posts po
    where (select public.audience_age_status()) <> 'required' and po.id = p_post_id
      and (
        po.creator_id = auth.uid()
        or public.staff_can('content.moderate')
        or (public.post_card_visible(po.id) and (
              po.visibility = 'free'
              or (po.visibility = 'subscribers' and public.has_active_subscription(po.creator_id))
              or (po.visibility = 'ppv' and public.has_entitlement('post', po.id))
        ))
      )
  );
$$;

create or replace function public.package_items_for(p_version_id uuid)
returns table (storage_path text, kind text, poster_path text, width integer, height integer,
               duration_seconds integer, "position" smallint)
language sql
stable
security definer
set search_path = ''
as $$
  select i.storage_path, i.kind, i.poster_path, i.width, i.height, i.duration_seconds, i.position
    from public.package_items i
    join public.package_versions v on v.id = i.version_id
    join public.packages p on p.id = v.package_id
   where (select public.audience_age_status()) <> 'required' and i.version_id = p_version_id
     and (p.creator_id = auth.uid()
          or public.staff_can('content.moderate')
          or public.has_entitlement('package_version', p_version_id))
   order by i.position;
$$;

create or replace function public.message_media_for(p_message_id uuid)
returns table (storage_path text, kind text, poster_path text, width integer, height integer,
               duration_seconds integer, "position" smallint)
language sql
stable
security definer
set search_path = ''
as $$
  select mm.storage_path, mm.kind, mm.poster_path, mm.width, mm.height, mm.duration_seconds, mm.position
    from public.message_media mm
    join public.messages m on m.id = mm.message_id
    join public.conversations c on c.id = m.conversation_id
   where (select public.audience_age_status()) <> 'required' and mm.message_id = p_message_id
     and m.deleted_at is null
     and (
       m.sender_id = auth.uid()
       or (auth.uid() in (c.creator_id, c.fan_id)
           and (m.price_cents is null or public.has_entitlement('message', m.id)))
     )
   order by mm.position;
$$;

create or replace function public.message_media_counts(p_conversation_id uuid)
returns table (message_id uuid, media_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  select mm.message_id, count(*)::integer
    from public.message_media mm
    join public.messages m on m.id = mm.message_id
    join public.conversations c on c.id = m.conversation_id
   where (select public.audience_age_status()) <> 'required' and c.id = p_conversation_id and auth.uid() in (c.creator_id, c.fan_id) and m.deleted_at is null
   group by mm.message_id;
$$;
