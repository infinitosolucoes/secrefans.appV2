-- Mantém a RPC dos clientes antigos. Só a conversa aberta recebe o horário,
-- com precisão de um minuto e respeitando a visibilidade e os bloqueios.
create function public.sync_conversation_presence(
  p_contact uuid, p_contacts uuid[], p_visible boolean default null
) returns table (show_online boolean, online_ids uuid[], last_seen_at timestamptz)
language sql security definer set search_path = '' as $$
  select s.show_online, s.online_ids, date_trunc('minute', p.active_at)
  from public.sync_chat_presence(p_contacts, p_visible) s
  left join private.chat_presence p
    on p.user_id = p_contact and p.user_id <> auth.uid()
    and p.visible and p.active_at <= now() - interval '45 seconds'
    and not (p.user_id = any(s.online_ids))
    and exists (
      select 1 from public.conversations c
      where (c.creator_id = auth.uid() and c.fan_id = p.user_id)
         or (c.fan_id = auth.uid() and c.creator_id = p.user_id)
    )
    and not private.is_blocked_between(auth.uid(), p.user_id);
$$;
revoke all on function public.sync_conversation_presence(uuid, uuid[], boolean) from public, anon;
grant execute on function public.sync_conversation_presence(uuid, uuid[], boolean) to authenticated;
