alter table public.platform_feed_posts
  add column media jsonb not null default '[]'::jsonb,
  drop constraint platform_feed_posts_body_check,
  add constraint platform_feed_posts_body_check
    check (char_length(body) <= 2000 and (body <> '' or media <> '[]'::jsonb));

create index platform_feed_posts_media_idx
  on public.platform_feed_posts using gin (media jsonb_path_ops);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('platform-feed-media', 'platform-feed-media', false, 52428800,
  array['image/webp', 'video/mp4']);

create policy "platform media: staff upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'platform-feed-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.staff_can('announcements.send'))
  );

create policy "platform media: published or owner read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'platform-feed-media' and (
      (owner_id = (select auth.uid())::text and (select public.staff_can('announcements.send')))
      or exists (
        select 1 from public.platform_feed_posts p
        where p.media @> jsonb_build_array(jsonb_build_object('path', objects.name))
           or p.media @> jsonb_build_array(jsonb_build_object('poster', objects.name))
      )
    )
  );

create policy "platform media: staff delete unused uploads"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'platform-feed-media'
    and owner_id = (select auth.uid())::text
    and (select public.staff_can('announcements.send'))
    and not exists (
      select 1 from public.platform_feed_posts p
      where p.media @> jsonb_build_array(jsonb_build_object('path', objects.name))
         or p.media @> jsonb_build_array(jsonb_build_object('poster', objects.name))
    )
  );

drop function public.publish_platform_feed_post(uuid, text, text, text);

create function public.publish_platform_feed_post(
  p_id uuid, p_title text, p_body text, p_reason text, p_media jsonb default '[]'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_title text := btrim(p_title, E' \t\n\r');
  v_body text := btrim(p_body, E' \t\n\r');
  v_reason text := btrim(p_reason, E' \t\n\r');
  v_file_pattern text := '^' || v_actor::text || '/' || p_id::text ||
    '/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}[.]';
  v_item jsonb;
  v_kind text;
  v_path text;
  v_poster text;
  v_mime text;
begin
  if not public.staff_can('announcements.send') then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  if p_id is null or coalesce(char_length(v_title), 0) not between 1 and 140
    or v_body is null or char_length(v_body) > 2000
    or coalesce(char_length(v_reason), 0) not between 5 and 300
    or jsonb_typeof(p_media) is distinct from 'array' then
    raise exception 'Dados da publicação inválidos' using errcode = '22023';
  end if;

  if jsonb_array_length(p_media) > 10 or (v_body = '' and p_media = '[]'::jsonb) then
    raise exception 'Dados da publicação inválidos' using errcode = '22023';
  end if;

  for v_item in select value from jsonb_array_elements(p_media) loop
    v_kind := v_item ->> 'kind';
    v_path := v_item ->> 'path';
    v_poster := v_item ->> 'poster';
    v_mime := case v_kind when 'video' then 'video/mp4' else 'image/webp' end;
    if jsonb_typeof(v_item) <> 'object'
      or not (v_item ?& array['kind', 'path', 'poster']) then
      raise exception 'Arquivo de mídia inválido' using errcode = '22023';
    end if;

    if v_item - array['kind', 'path', 'poster'] <> '{}'::jsonb
      or v_kind is null or v_kind not in ('image', 'video') or v_path is null
      or (v_kind = 'image' and (v_path !~ (v_file_pattern || 'webp$') or v_poster is not null))
      or (v_kind = 'video' and (v_path !~ (v_file_pattern || 'mp4$') or
        v_poster is null or v_poster !~ (v_file_pattern || 'webp$')))
      or not exists (
        select 1 from storage.objects o
        where o.bucket_id = 'platform-feed-media' and o.name = v_path
          and o.owner_id = v_actor::text and o.metadata ->> 'mimetype' = v_mime
      )
      or (v_poster is not null and not exists (
        select 1 from storage.objects o
        where o.bucket_id = 'platform-feed-media' and o.name = v_poster
          and o.owner_id = v_actor::text and o.metadata ->> 'mimetype' = 'image/webp'
      )) then
      raise exception 'Arquivo de mídia inválido' using errcode = '22023';
    end if;
  end loop;

  insert into public.platform_feed_posts (id, title, body, media)
  values (p_id, v_title, v_body, p_media)
  on conflict (id) do nothing;
  if found then
    perform private.audit('platform_feed.publish', 'platform_feed_post', p_id::text, v_reason,
      jsonb_build_object('media_count', jsonb_array_length(p_media)));
  elsif not exists (
    select 1 from public.platform_feed_posts p
    join public.admin_audit_logs a on a.target_id = p.id::text
    where p.id = p_id and p.title = v_title and p.body = v_body and p.media = p_media
      and a.action = 'platform_feed.publish' and a.target_type = 'platform_feed_post'
      and a.actor_id = v_actor and a.reason = v_reason
  ) then
    raise exception 'Solicitação já utilizada' using errcode = '23505';
  end if;
end;
$$;

revoke execute on function public.publish_platform_feed_post(uuid, text, text, text, jsonb)
  from public, anon;
grant execute on function public.publish_platform_feed_post(uuid, text, text, text, jsonb)
  to authenticated;
