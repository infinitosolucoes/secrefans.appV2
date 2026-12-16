-- O navegador envia o áudio ao servidor do app. Nenhuma política de upload
-- público é necessária e o bucket não é compartilhado com fotos ou vídeos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-voice', 'chat-voice', false, 3840044, array['audio/wav']);

alter table public.messages add column voice_seconds smallint
  check (voice_seconds between 1 and 120 and price_cents is null and broadcast_id is null);

create function public.send_voice_message(p_conversation_id uuid, p_message_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  conv public.conversations;
  seconds integer;
begin
  select * into conv from public.conversations
    where id = p_conversation_id and me in (creator_id, fan_id) for update;
  if not found or private.is_blocked_between(conv.creator_id, conv.fan_id)
     or not exists (select 1 from public.profiles where id = me and status = 'active') then
    raise exception 'Conversa indisponível' using errcode = '42501';
  end if;
  -- WAV mono PCM 16 kHz, 16 bits. O servidor verifica o cabeçalho antes de gravar.
  select ceil(((metadata->>'size')::bigint - 44) / 32000.0)::integer into seconds
    from storage.objects
    where bucket_id = 'chat-voice' and metadata->>'mimetype' = 'audio/wav'
      and name = me::text || '/' || p_conversation_id::text || '/' || p_message_id::text || '.wav';
  if seconds is null or seconds not between 1 and 120 then
    raise exception 'Áudio inválido' using errcode = '22023';
  end if;
  perform private.insert_message(p_message_id, conv, me,
    '🎙️ Áudio · ' || (seconds / 60)::text || ':' || lpad((seconds % 60)::text, 2, '0'),
    null, '[]'::jsonb, null);
  update public.messages set voice_seconds = seconds where id = p_message_id;
  return p_message_id;
end;
$$;
revoke all on function public.send_voice_message(uuid, uuid) from public, anon;
grant execute on function public.send_voice_message(uuid, uuid) to authenticated;
