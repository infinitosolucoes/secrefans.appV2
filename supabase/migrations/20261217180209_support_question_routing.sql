-- Save once before any inference. Only a first, eligible delivery can invoke Sofia.
create or replace function public.send_support_question(p_id uuid, p_body text, p_automatic boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  seen boolean;
  previous public.support_messages%rowtype;
begin
  if owner_id is null or p_id is null then
    raise exception 'Acesso negado' using errcode='42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('support:' || p_id::text, 0));
  select exists(select 1 from public.support_messages where id=p_id) into seen;
  perform public.send_support_message(p_id,p_body,null);
  if seen or not coalesce(p_automatic,false)
     or not exists(select 1 from public.sofia_config where enabled) then
    return false;
  end if;
  select * into previous from public.support_messages
    where user_id=owner_id and id<>p_id order by created_at desc,id desc limit 1;
  return not found or (previous.from_staff and
    (not previous.from_sofia or previous.created_at <= now() - interval '24 hours'));
end;
$$;
revoke all on function public.send_support_question(uuid,text,boolean) from public,anon;
grant execute on function public.send_support_question(uuid,text,boolean) to authenticated;
