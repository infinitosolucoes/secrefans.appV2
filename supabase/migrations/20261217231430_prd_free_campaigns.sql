create or replace function public.prd_ad_book_free(bid uuid, placement text, campaign uuid)
returns public.prd_ad_orders language plpgsql set search_path=public as $$
declare
  c prd_ad_campaigns;
  r prd_ad_rates;
  reservation prd_ad_orders;
begin
  perform 1 from prd_businesses where id=bid and status='approved' for update;
  if not found then raise exception 'business'; end if;
  select * into strict r from prd_ad_rates
    where id=placement and enabled and products=0 and id<>'free' for update;
  select * into strict c from prd_ad_campaigns
    where id=campaign and business_id=bid and status='approved' and slot=placement
      and starts>=(now() at time zone 'America/Sao_Paulo')::date for update;
  if exists(select 1 from prd_ad_orders where campaign_id=campaign
    and (status='paid' or (status='pending' and expires>now())))
    then raise exception 'duplicate'; end if;
  if exists(select 1 from generate_series(0,c.days-1) d where
    (select count(*) from prd_ad_orders o join prd_ad_campaigns a on a.id=o.campaign_id
      where a.slot=placement and c.starts+d>=a.starts and c.starts+d<a.starts+a.days
        and (o.status='paid' or (o.status='pending' and o.expires>now())))>=r.capacity)
    then raise exception 'full'; end if;
  insert into prd_ad_orders(business_id,rate,campaign_id,amount,method,status)
    values(bid,placement,campaign,0,'free','paid') returning * into reservation;
  return reservation;
end $$;
revoke execute on function public.prd_ad_book_free(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.prd_ad_book_free(uuid,text,uuid) to service_role;

-- Free reservations must not send a payment confirmation.
drop trigger prd_ad_order_notice on public.prd_ad_orders;
create trigger prd_ad_order_notice after insert or update of status on public.prd_ad_orders
  for each row when (new.method <> 'free') execute function public.prd_ad_notice();
