-- Serialize dashboard probes across instances. Existing rate limiter signals also
-- count as failures, including legacy alerts without a reason.
create function public.sf_redis_observe(p_reason text)
returns timestamptz language plpgsql security definer set search_path='' as $$
declare
  failure private.security_signals%rowtype;
  recovered timestamptz;
begin
  if p_reason not in ('ok','config','timeout','auth','quota','unavailable','network','response')
     or p_reason is null then raise exception 'Invalid Redis observation'; end if;
  perform pg_advisory_xact_lock(hashtext('sf_redis_observe'));
  select * into failure from private.security_signals
    where subject='system' and (kind='redis_down' or starts_with(kind,'redis_down_'))
    order by last_seen desc limit 1;
  select max(last_seen) into recovered from private.security_signals
    where subject='system' and kind='redis_recovered';
  if p_reason='ok' then
    if failure.last_seen is not null and (recovered is null or recovered < failure.last_seen) then
      perform public.sf_security_signal('redis_recovered','system');
      recovered := now();
    end if;
  elsif failure.kind is distinct from ('redis_down_' || p_reason)
      or recovered >= failure.last_seen or failure.last_seen <= now()-interval '1 minute' then
    perform public.sf_security_signal('redis_down_' || p_reason,'system');
  end if;
  return recovered;
end $$;
revoke all on function public.sf_redis_observe(text) from public,anon,authenticated;
grant execute on function public.sf_redis_observe(text) to service_role;
