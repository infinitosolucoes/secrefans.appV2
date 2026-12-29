-- Um canal privado por destinatário. Só o servidor pode publicar o sinal.
create policy chat_typing_receive on realtime.messages
  for select to authenticated
  using (
    extension = 'broadcast'
    and (select realtime.topic()) = 'chat-typing:' || (select auth.uid())::text
    and topic = (select realtime.topic())
  );

create function public.signal_chat_typing(p_conversation_id uuid, p_typing boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  recipient uuid;
begin
  select case when creator_id = me then fan_id else creator_id end
    into recipient from public.conversations
    where id = p_conversation_id and me in (creator_id, fan_id);
  if recipient is null or private.is_blocked_between(me, recipient) then return; end if;
  if p_typing and exists (
    select 1 from private.chat_presence where user_id = me and not visible
  ) then return; end if;

  perform realtime.send(
    jsonb_build_object('conversationId', p_conversation_id, 'typing', p_typing),
    'typing', 'chat-typing:' || recipient::text, true
  );
end;
$$;
revoke all on function public.signal_chat_typing(uuid, boolean) from public, anon;
grant execute on function public.signal_chat_typing(uuid, boolean) to authenticated;
