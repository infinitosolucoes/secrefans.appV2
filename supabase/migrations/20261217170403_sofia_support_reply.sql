-- Only server-side, reviewed help text may be posted as Sofia.
alter table public.support_messages add column from_sofia boolean not null default false
  constraint support_sofia_is_staff check (not from_sofia or from_staff);

create function public.sofia_support_reply(p_message uuid, p_answer text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid;
  sent_at timestamptz;
  reply_id uuid := gen_random_uuid();
  previous public.support_messages%rowtype;
begin
  if coalesce(length(btrim(p_answer)),0) not between 1 and 1900
     or not exists (select 1 from public.sofia_config where enabled) then
    return false;
  end if;

  select t.user_id into owner_id from public.support_threads t
    join public.support_messages m on m.user_id=t.user_id
    join public.profiles p on p.id=t.user_id
    where m.id=p_message and not m.from_staff and p.status='active'
      and t.awaiting_reply and t.updated_at=m.created_at
    for update of t;
  if not found then return false; end if;

  -- Leave unanswered earlier messages and follow-ups to the human team.
  select * into previous from public.support_messages
    where user_id=owner_id and id<>p_message
    order by created_at desc,id desc limit 1;
  if found and (not previous.from_staff or
    (previous.from_sofia and previous.created_at > now() - interval '24 hours')) then
    return false;
  end if;

  sent_at := clock_timestamp();
  insert into public.support_messages (id,user_id,from_staff,from_sofia,body,created_at)
    values (reply_id,owner_id,true,true,'Sofia IA: ' || btrim(p_answer),sent_at);
  update public.support_threads set updated_at=sent_at,awaiting_reply=false where user_id=owner_id;
  insert into public.notifications (user_id,kind,title,link)
    values (owner_id,'message','Sofia IA respondeu no suporte','/mensagens/suporte');
  perform private.audit('support.reply','support_message',reply_id::text,
    'Resposta automática da Sofia',jsonb_build_object('source','sofia','in_reply_to',p_message));
  return true;
end;
$$;
revoke all on function public.sofia_support_reply(uuid,text) from public, anon, authenticated;
grant execute on function public.sofia_support_reply(uuid,text) to service_role;
