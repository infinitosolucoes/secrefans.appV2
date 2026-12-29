alter table public.events add column banner_id uuid unique;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-banners', 'event-banners', false, 3145728, array['image/webp']);

-- O servidor grava o arquivo. A leitura segue a visibilidade do evento.
create policy event_banner_read on storage.objects for select to anon, authenticated
using (bucket_id = 'event-banners' and exists (
  select 1 from public.events e
  where e.banner_id is not null
    and storage.objects.name = e.organizer_id::text || '/' || e.banner_id::text || '.webp'
));

create function public.save_event_with_banner(
  p_event_id uuid, p_title text, p_description text, p_local_start text, p_time_zone text,
  p_modality text, p_city text, p_venue text, p_online_url text, p_admission text,
  p_ticket_url text, p_banner_id uuid
) returns table(event_id uuid, previous_banner uuid)
language plpgsql security definer set search_path = ''
as $$
begin
  event_id := public.save_event(p_event_id, p_title, p_description, p_local_start,
    p_time_zone, p_modality, p_city, p_venue, p_online_url, p_admission, p_ticket_url);
  if p_banner_id is not null and not exists (
    select 1 from storage.objects where bucket_id = 'event-banners'
      and name = auth.uid()::text || '/' || p_banner_id::text || '.webp'
  ) then
    raise exception 'Banner indisponível';
  end if;
  select banner_id into previous_banner from public.events where id = event_id;
  update public.events set banner_id = p_banner_id where id = event_id;
  return next;
end;
$$;
revoke all on function public.save_event_with_banner from public, anon;
grant execute on function public.save_event_with_banner to authenticated;
