-- Um registro por conta, compartilhado entre dispositivos. O horário é privado.
create table private.chat_presence (
  user_id uuid primary key references auth.users(id) on delete cascade,
  visible boolean not null default true,
  active_at timestamptz
);
revoke all on private.chat_presence from public, anon, authenticated;

create function public.sync_chat_presence(
  p_contacts uuid[] default '{}', p_visible boolean default null
) returns table (show_online boolean, online_ids uuid[])
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then return; end if;

  insert into private.chat_presence as p (user_id, visible, active_at)
  values (me, coalesce(p_visible, true), case when p_visible is not false then now() end)
  on conflict (user_id) do update
    set visible = coalesce(p_visible, p.visible),
        active_at = case when coalesce(p_visible, p.visible) then now() end
    where p_visible is not null
       or (p.visible and p.active_at < now() - interval '8 seconds');

  return query
  select mine.visible, array(
    select p.user_id from private.chat_presence p
    where p.user_id = any(p_contacts) and p.user_id <> me and p.visible
      and p.active_at > now() - interval '45 seconds'
      and exists (
        select 1 from public.conversations c
        where (c.creator_id = me and c.fan_id = p.user_id)
           or (c.fan_id = me and c.creator_id = p.user_id)
      )
      and not private.is_blocked_between(me, p.user_id)
  ) from private.chat_presence mine where mine.user_id = me;
end;
$$;
revoke all on function public.sync_chat_presence(uuid[], boolean) from public, anon;
grant execute on function public.sync_chat_presence(uuid[], boolean) to authenticated;
