-- Keep the routing history on the original question, independent of current queue status.
alter table public.support_messages add column support_route text
  check (support_route is null or (not from_staff and support_route in
    ('direct','triage','followup','unresolved')));

create function public.route_support_question(p_id uuid, p_body text, p_automatic boolean, p_human_only boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  can_answer boolean;
  previous public.support_messages%rowtype;
  route text;
begin
  if auth.uid() is null or p_id is null then raise exception 'Acesso negado' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('support:' || p_id::text, 0));
  if exists(select 1 from public.support_messages where id=p_id) then
    -- Validate ownership and content using the original idempotent send.
    perform public.send_support_message(p_id,p_body,null);
    return false;
  end if;
  can_answer := public.send_support_question(p_id,p_body,p_automatic and not p_human_only);
  if can_answer then return true; end if;
  select * into previous from public.support_messages where user_id=auth.uid() and id<>p_id
    order by created_at desc,id desc limit 1;
  route := case
    when p_human_only then 'direct'
    when not exists(select 1 from public.sofia_config where enabled) then null
    when previous.from_sofia and previous.created_at > now() - interval '24 hours' then 'followup'
    when previous.from_staff = false then null
    else 'triage' end;
  if route is not null then
    update public.support_messages set support_route=route where id=p_id and user_id=auth.uid() and not from_staff;
  end if;
  return false;
end;
$$;
revoke all on function public.route_support_question(uuid,text,boolean,boolean) from public,anon;
grant execute on function public.route_support_question(uuid,text,boolean,boolean) to authenticated;

create index support_sofia_history_idx on public.support_messages(user_id,created_at desc,id desc) where from_sofia;
create index support_handoff_history_idx on public.support_messages(user_id,created_at desc,id desc)
  where support_route in ('triage','followup','unresolved');

create function public.admin_support_inbox(p_filter text, p_page integer, p_size integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(public.staff_can('support.manage'),false) then
    raise exception 'Acesso negado' using errcode='42501';
  end if;
  if p_filter is null or p_filter not in ('todas','sofia','equipe','pendentes')
     or coalesce(p_page,0) not between 1 and 1000000 or coalesce(p_size,0) not between 1 and 100 then
    raise exception 'Filtro inválido' using errcode='22023';
  end if;
  return (
    with threads as materialized (
      select t.user_id,t.awaiting_reply,t.updated_at,
        exists(select from public.support_messages m where m.user_id=t.user_id and m.from_sofia) as sofia,
        exists(select from public.support_messages m where m.user_id=t.user_id
          and m.support_route in ('triage','followup','unresolved')) as equipe
      from public.support_threads t
    ), selected as (
      select * from threads where case p_filter when 'sofia' then sofia when 'equipe' then equipe
        when 'pendentes' then awaiting_reply else true end
      order by awaiting_reply desc,updated_at desc,user_id
      limit p_size offset (p_page-1)*p_size
    ), rows_with_preview as (
      select s.*,p.handle,p.display_name,m.created_at as event_at,m.from_sofia,m.from_staff,m.support_route,
        left(m.body,160) as preview,
        (select count(*) from public.support_messages newer where newer.user_id=s.user_id
          and (newer.created_at,newer.id)>(m.created_at,m.id))/p_size+1 as message_page
      from selected s join public.profiles p on p.id=s.user_id
      join lateral (
        select * from public.support_messages x where x.user_id=s.user_id
          and case p_filter when 'sofia' then x.from_sofia when 'equipe' then
            x.support_route in ('triage','followup','unresolved') else true end
        order by x.created_at desc,x.id desc limit 1
      ) m on true
    )
    select jsonb_build_object('todas',count(*),'pendentes',count(*) filter(where awaiting_reply),
      'sofia',count(*) filter(where sofia),'equipe',count(*) filter(where equipe),
      'items',coalesce((select jsonb_agg(to_jsonb(r) order by r.awaiting_reply desc,r.updated_at desc,r.user_id)
        from rows_with_preview r),'[]'::jsonb)) from threads
  );
end;
$$;
revoke all on function public.admin_support_inbox(text,integer,integer) from public,anon;
grant execute on function public.admin_support_inbox(text,integer,integer) to authenticated;
