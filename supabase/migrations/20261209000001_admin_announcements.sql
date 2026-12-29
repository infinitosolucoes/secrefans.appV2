insert into public.permissions (key, description)
values ('announcements.send', 'Enviar comunicados em massa');

insert into public.role_permissions (role, permission_key)
values ('super_admin', 'announcements.send');

alter table public.notifications drop constraint notifications_kind;
alter table public.notifications add constraint notifications_kind check (kind in
  ('sale', 'tip', 'new_subscriber', 'renewal', 'payment_failed', 'message', 'new_post', 'new_follower',
   'report_urgent', 'payout', 'like', 'comment', 'verification', 'subscription_expiring',
   'platform_announcement'));

create function public.send_admin_announcement(
  p_request_id uuid, p_audience text, p_title text, p_body text, p_reason text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_title text := btrim(p_title, E' \t\n\r');
  v_body text := btrim(p_body, E' \t\n\r');
  v_reason text := btrim(p_reason, E' \t\n\r');
  v_count integer;
  v_previous public.admin_audit_logs;
  v_message jsonb;
begin
  if not public.staff_can('announcements.send') then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  if p_request_id is null or p_audience is null or p_audience not in ('creators', 'users', 'all')
    or coalesce(char_length(v_title), 0) not between 1 and 140
    or coalesce(char_length(v_body), 0) not between 1 and 280
    or coalesce(char_length(v_reason), 0) not between 5 and 300 then
    raise exception 'Dados do comunicado inválidos' using errcode = '22023';
  end if;

  v_message := jsonb_build_object('audience', p_audience, 'title', v_title, 'body', v_body);

  -- A mesma solicitação pode ser repetida após uma falha de rede sem duplicar a entrega.
  perform pg_advisory_xact_lock(hashtextextended(v_actor::text || ':' || p_request_id::text, 0));
  select * into v_previous from public.admin_audit_logs
    where actor_id = v_actor and action = 'announcement.send'
      and target_type = 'announcement' and target_id = p_request_id::text;
  if found then
    if (v_previous.metadata - 'recipients') is distinct from v_message
      or v_previous.reason is distinct from v_reason then
      raise exception 'Solicitação já utilizada' using errcode = '23505';
    end if;
    return (v_previous.metadata ->> 'recipients')::integer;
  end if;

  insert into public.notifications (user_id, kind, title, body, link)
    select p.id, 'platform_announcement', v_title, v_body, '/notificacoes'
    from public.profiles p
    where p.status = 'active'
      and case p_audience
        when 'all' then true
        else (p_audience = 'creators') = exists (
          select 1 from public.user_roles ur where ur.user_id = p.id and ur.role = 'creator'
        )
      end;
  get diagnostics v_count = row_count;

  if v_count > 0 then
    perform private.audit('announcement.send', 'announcement', p_request_id::text, v_reason,
      v_message || jsonb_build_object('recipients', v_count));
  end if;
  return v_count;
end;
$$;

revoke execute on function public.send_admin_announcement(uuid, text, text, text, text)
  from public, anon;
grant execute on function public.send_admin_announcement(uuid, text, text, text, text)
  to authenticated;
