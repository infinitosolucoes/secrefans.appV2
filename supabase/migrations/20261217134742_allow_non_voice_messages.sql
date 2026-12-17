alter table public.messages
  drop constraint messages_check,
  add constraint messages_voice_check check (
    voice_seconds is null
    or (voice_seconds between 1 and 120 and price_cents is null and broadcast_id is null)
  );
