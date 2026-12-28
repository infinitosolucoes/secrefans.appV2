begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
do $$
declare
  first_seen timestamptz;
begin
  delete from private.security_signals where kind like 'redis%';
  if has_function_privilege('authenticated','public.sf_redis_observe(text)','execute')
    or has_function_privilege('anon','public.sf_redis_observe(text)','execute')
    then raise exception 'Unprivileged execution'; end if;
  if public.sf_redis_observe('ok') is not null then raise exception 'Unexpected recovery'; end if;
  perform public.sf_security_signal('redis_down','system');
  first_seen := public.sf_redis_observe('ok');
  if first_seen is null or public.sf_redis_observe('ok') is distinct from first_seen
    then raise exception 'Missing or duplicated recovery'; end if;
  if (select sum(hits) from private.security_signals where kind='redis_recovered') <> 1
    then raise exception 'Repeated recovery'; end if;
  perform public.sf_redis_observe('timeout');
  if not exists (select 1 from private.security_signals where kind='redis_down_timeout')
    then raise exception 'Missing timeout'; end if;
end $$;
select pass('Redis observations require service access and record one recovery per incident');
select * from finish();
rollback;
