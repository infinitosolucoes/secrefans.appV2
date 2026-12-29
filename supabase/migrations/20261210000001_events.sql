insert into public.feature_flags (key, enabled, description)
values ('events_enabled', false, 'Catálogo de eventos, agenda e gestão no Estúdio.');

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.profiles(id),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text not null check (char_length(btrim(description)) between 1 and 3000),
  starts_at timestamptz not null check (isfinite(starts_at)),
  time_zone text not null,
  modality text not null check (modality in ('in_person', 'online')),
  city text check (char_length(btrim(city)) between 1 and 100),
  venue text check (char_length(btrim(venue)) between 1 and 240),
  online_url text check (char_length(online_url) <= 2048 and online_url ~ '^https?://[^[:space:]/?#\\]+[^[:space:]\\]*$'),
  admission text not null check (admission in ('free', 'paid')),
  ticket_url text check (char_length(ticket_url) <= 2048 and ticket_url ~ '^https?://[^[:space:]/?#\\]+[^[:space:]\\]*$'),
  status text not null default 'published' check (status in ('published', 'cancelled', 'removed')),
  check (
    (modality = 'in_person' and city is not null and venue is not null and online_url is null)
    or (modality = 'online' and online_url is not null and city is null and venue is null)
  ),
  check ((admission = 'paid') = (ticket_url is not null))
);

create index events_catalog_idx on public.events (starts_at, id) where status = 'published';
create index events_organizer_idx on public.events (organizer_id, starts_at, id);

create table public.event_rsvps (
  event_id uuid not null references public.events(id) on delete cascade,
  participant_id uuid not null references public.profiles(id) on delete cascade,
  primary key (event_id, participant_id)
);
create index event_rsvps_agenda_idx on public.event_rsvps (participant_id, event_id);

alter table public.events enable row level security;
alter table public.event_rsvps enable row level security;
revoke all on public.events, public.event_rsvps from public, anon, authenticated;
grant select on public.events to anon, authenticated;
grant select on public.event_rsvps to authenticated;
grant all on public.events, public.event_rsvps to service_role;

create function private.events_enabled()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.feature_flags where key = 'events_enabled' and enabled);
$$;

create function private.event_organizer_eligible(p_user_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.is_active_creator(p_user_id)
    and exists (
      select 1 from public.creator_verifications
      where user_id = p_user_id and status = 'approved'
    );
$$;

create function private.event_participant_active()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'active');
$$;

revoke execute on function private.events_enabled(), private.event_organizer_eligible(uuid),
  private.event_participant_active() from public, anon, authenticated;
grant execute on function private.events_enabled(), private.event_organizer_eligible(uuid)
  to anon, authenticated;
grant execute on function private.event_participant_active() to authenticated;

create policy events_public_read on public.events for select to anon, authenticated
  using ((select private.events_enabled()) and (select public.audience_age_status()) <> 'required'
    and status in ('published', 'cancelled')
    and private.event_organizer_eligible(organizer_id));
create policy events_owner_read on public.events for select to authenticated
  using ((select private.events_enabled()) and (select public.audience_age_status()) <> 'required'
    and organizer_id = (select auth.uid())
    and (select private.event_organizer_eligible(auth.uid())));
create policy event_rsvps_read_own on public.event_rsvps for select to authenticated
  using ((select private.events_enabled()) and (select public.audience_age_status()) <> 'required'
    and (select private.event_participant_active())
    and participant_id = (select auth.uid()) and exists (
      select 1 from public.events
      where id = event_id and status in ('published', 'cancelled')
        and private.event_organizer_eligible(organizer_id)
    ));

create function public.can_manage_events()
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.events_enabled() and public.audience_age_status() <> 'required'
    and private.event_organizer_eligible(auth.uid());
$$;

-- O horário do formulário é local ao evento. A conversão usa o fuso IANA cadastrado.
create function public.save_event(
  p_event_id uuid, p_title text, p_description text, p_local_start text, p_time_zone text,
  p_modality text, p_city text, p_venue text, p_online_url text, p_admission text, p_ticket_url text
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_local timestamp;
  v_starts_at timestamptz;
  v_id uuid;
begin
  if not public.can_manage_events() then
    raise exception 'publicação de eventos indisponível' using errcode = '42501';
  end if;
  if p_local_start is null or p_local_start !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}$'
     or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone) then
    raise exception 'data ou fuso inválido' using errcode = '22023';
  end if;
  v_local := p_local_start::timestamp;
  v_starts_at := v_local at time zone p_time_zone;
  if (v_starts_at at time zone p_time_zone) <> v_local or v_starts_at <= clock_timestamp() then
    raise exception 'horário inválido ou fora do futuro' using errcode = '22023';
  end if;

  if p_event_id is null then
    insert into public.events (
      organizer_id, title, description, starts_at, time_zone, modality, city, venue,
      online_url, admission, ticket_url
    ) values (
      auth.uid(), p_title, p_description, v_starts_at, p_time_zone, p_modality, p_city,
      p_venue, p_online_url, p_admission, p_ticket_url
    ) returning id into v_id;
  else
    update public.events set title = p_title, description = p_description, starts_at = v_starts_at,
      time_zone = p_time_zone, modality = p_modality, city = p_city, venue = p_venue,
      online_url = p_online_url, admission = p_admission, ticket_url = p_ticket_url
    where id = p_event_id and organizer_id = auth.uid() and status = 'published'
      and starts_at > clock_timestamp()
    returning id into v_id;
    if not found then
      raise exception 'evento indisponível para edição' using errcode = 'P0002';
    end if;
  end if;
  return v_id;
end;
$$;

create function public.cancel_event(p_event_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if not public.can_manage_events() then
    raise exception 'gestão de eventos indisponível' using errcode = '42501';
  end if;
  update public.events set status = 'cancelled'
  where id = p_event_id and organizer_id = auth.uid() and status = 'published'
    and starts_at > clock_timestamp();
  return found;
end;
$$;

create function public.set_event_rsvp(p_event_id uuid, p_confirmed boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_event public.events;
begin
  if not private.events_enabled() or public.audience_age_status() = 'required'
     or not private.event_participant_active() then
    raise exception 'confirmação de eventos indisponível' using errcode = '42501';
  end if;
  if not p_confirmed then
    delete from public.event_rsvps where event_id = p_event_id and participant_id = auth.uid();
    return;
  end if;

  -- O mesmo lock serializa confirmação, edição, cancelamento e retirada.
  select * into v_event from public.events where id = p_event_id for update;
  if not found or v_event.status <> 'published' or v_event.starts_at <= clock_timestamp()
     or not private.event_organizer_eligible(v_event.organizer_id) then
    raise exception 'evento indisponível para confirmar presença' using errcode = 'P0002';
  end if;
  insert into public.event_rsvps (event_id, participant_id) values (p_event_id, auth.uid())
  on conflict do nothing;
end;
$$;

create function public.event_organizer(p_event_id uuid)
returns table (display_name text, handle text)
language sql stable security definer set search_path = ''
as $$
  select p.display_name, p.handle::text from public.events e
  join public.profiles p on p.id = e.organizer_id
  where e.id = p_event_id and e.status in ('published', 'cancelled')
    and private.events_enabled() and public.audience_age_status() <> 'required'
    and private.event_organizer_eligible(e.organizer_id);
$$;

create function public.event_attendees(p_event_id uuid)
returns table (display_name text, handle text)
language sql stable security definer set search_path = ''
as $$
  select p.display_name, p.handle::text from public.events e
  join public.event_rsvps r on r.event_id = e.id
  join public.profiles p on p.id = r.participant_id
  where e.id = p_event_id and e.organizer_id = auth.uid() and e.status <> 'removed'
    and public.can_manage_events() and p.status = 'active'
  order by p.display_name, p.handle;
$$;

create function public.events_for_moderation(p_event_ids uuid[])
returns setof public.events
language sql stable security definer set search_path = ''
as $$
  select e.* from public.events e
  where e.id = any(p_event_ids) and private.events_enabled() and public.staff_can('reports.read');
$$;

revoke execute on function public.can_manage_events(),
  public.save_event(uuid, text, text, text, text, text, text, text, text, text, text),
  public.cancel_event(uuid), public.set_event_rsvp(uuid, boolean),
  public.event_organizer(uuid), public.event_attendees(uuid), public.events_for_moderation(uuid[])
  from public, anon, authenticated;
grant execute on function public.can_manage_events(),
  public.save_event(uuid, text, text, text, text, text, text, text, text, text, text),
  public.cancel_event(uuid), public.set_event_rsvp(uuid, boolean),
  public.event_attendees(uuid), public.events_for_moderation(uuid[]) to authenticated;
grant execute on function public.event_organizer(uuid) to anon, authenticated;

alter type public.report_target add value 'event';

-- O cast permite criar a política na mesma transação que adiciona o valor ao enum.
alter policy reports_insert on public.reports with check (
  reporter_id = (select auth.uid()) and status = 'open' and (
    target_type::text <> 'event' or (
      (select private.event_participant_active()) and exists (
        select 1 from public.events
        where id = target_id and status in ('published', 'cancelled')
          and private.event_organizer_eligible(organizer_id)
      )
    )
  )
);

create or replace function public.decide_report(
  p_report_id uuid, p_status public.report_status, p_reason text, p_remove_target boolean default false
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.reports;
begin
  if not public.staff_can('reports.decide') then
    raise exception 'permissão negada' using errcode = '42501';
  end if;
  if p_status = 'open' or char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'decisão inválida' using errcode = '22023';
  end if;

  select * into r from public.reports where id = p_report_id for update;
  if not found or r.status <> 'open' then
    raise exception 'denúncia não encontrada ou já decidida' using errcode = 'P0002';
  end if;
  if r.target_type::text = 'event' and not private.events_enabled() then
    raise exception 'moderação de eventos indisponível' using errcode = '42501';
  end if;

  update public.reports
     set status = p_status, decided_by = auth.uid(), decided_at = now(), decision_reason = p_reason
   where id = p_report_id;

  if p_remove_target and p_status = 'resolved' then
    if r.target_type = 'post' then
      update public.posts set status = 'removed', removed_reason = p_reason where id = r.target_id;
      perform private.audit('post.remove', 'post', r.target_id::text, p_reason, jsonb_build_object('report_id', p_report_id));
    elsif r.target_type = 'comment' then
      update public.post_comments set status = 'removed' where id = r.target_id;
      perform private.audit('comment.remove', 'comment', r.target_id::text, p_reason, jsonb_build_object('report_id', p_report_id));
    elsif r.target_type::text = 'event' then
      update public.events set status = 'removed' where id = r.target_id;
      perform private.audit('event.remove', 'event', r.target_id::text, p_reason, jsonb_build_object('report_id', p_report_id));
    end if;
  end if;

  perform private.audit('report.decide', 'report', p_report_id::text, p_reason,
    jsonb_build_object('status', p_status, 'target_type', r.target_type, 'target_id', r.target_id,
                       'removed', p_remove_target and p_status = 'resolved'));
end;
$$;
