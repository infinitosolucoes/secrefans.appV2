-- Separate commercial data for production deployments sharing the Auth project.
-- Mirrors shopping and ads_notices. No users, shops, campaigns or charges are copied.
-- All access through checked server actions. Ownership is independent of fan/creator roles.
create table public.prd_businesses(
 id uuid primary key default gen_random_uuid(), owner_id uuid unique not null references auth.users,
 slug text unique not null, name text not null, legal text not null, cnpj text unique not null,
 contact text not null, category text not null, region text not null, bio text not null,
 site text not null, phone text not null, storefront boolean not null default false,
 logo text not null, cover text not null, document text not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected','suspended')),
 note text not null default '', customer text, created_at timestamptz default now()
);
create table public.prd_ad_rates(
 id text primary key, label text not null, prices int[] not null, capacity int not null default 4 check(capacity between 1 and 100),
 products int not null default 0, coupons int not null default 0, credit int not null default 0, discount int not null default 0,
 enabled boolean not null default true
);
insert into public.prd_ad_rates(id,label,prices,products,coupons,credit,discount) values
 ('free','Gratuito','{0}',5,1,0,0),('business','Business','{9900}',30,5,3000,5),
 ('premium','Premium','{24900}',100,15,10000,10),('black','Black','{49900}',300,30,25000,15);
-- 1, 3, 7 and 30 days
insert into public.prd_ad_rates(id,label,prices) values
 ('coupon','Cupom patrocinado','{900,1900,3900,11900}'),
 ('product','Produto em destaque','{1500,2900,5900,17900}'),
 ('store','Loja em destaque','{1900,3900,7900,24900}'),
 ('explore','Explorar','{2500,4900,9900,29900}'),
 ('feed','Feed Para você','{3500,6900,14900,44900}'),
 ('shopping','Banner Shopping','{4900,9900,19900,59900}'),
 ('master','Banner Master','{7900,14900,34900,99900}'),
 ('sidebar','Lateral desktop','{2500,4900,9900,29900}'),
 ('event','Eventos','{4900,9900,19900,59900}');
create table public.prd_shop_items(
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.prd_businesses,
 kind text not null check(kind in ('product','coupon')), title text not null, description text not null,
 price int not null, code text not null, image text not null, url text not null,
 ends timestamptz, active boolean not null default true, created_at timestamptz default now()
);
create table public.prd_ad_campaigns(
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.prd_businesses,
 slot text not null references public.prd_ad_rates, title text not null, alternate text not null, image text not null,
 url text not null, region text not null, context text not null, device text not null,
 starts date not null, days int not null check(days in (1,3,7,30)),
 hour_from int not null, hour_to int not null, weekdays int[] not null,
 status text not null default 'pending' check(status in ('pending','approved','rejected','suspended','paused')),
 note text not null default '', created_at timestamptz default now()
);
create table public.prd_ad_orders(
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.prd_businesses,
 campaign_id uuid references public.prd_ad_campaigns, rate text not null references public.prd_ad_rates,
 amount int not null check(amount>=0), credit int not null default 0, credit_source uuid references public.prd_ad_orders,
 allowance int not null default 0, method text not null, charge text unique, subscription text, canceled boolean default false,
 status text not null default 'pending', created_at timestamptz not null default now(),
 expires timestamptz not null default now()+interval '30 minutes', paid_at timestamptz, valid_until timestamptz,
 invoice text, pix text
);
create index prd_ad_order_campaign on public.prd_ad_orders(campaign_id,status);
create index prd_ad_order_business on public.prd_ad_orders(business_id,status);
create table public.prd_ad_events(
 id bigint generated always as identity primary key, business_id uuid not null references public.prd_businesses,
 target uuid not null, visitor text not null, variant text not null, kind text not null,
 created_at timestamptz not null default now()
);
create index prd_ad_event_cap on public.prd_ad_events(target,visitor,created_at);
create index prd_ad_event_stats on public.prd_ad_events(business_id,created_at);
create table public.prd_shop_favorites(
 user_id uuid not null references auth.users, target uuid not null, primary key(user_id,target)
);
create table public.prd_ad_log(
 id uuid primary key default gen_random_uuid(), actor uuid references auth.users, business_id uuid references public.prd_businesses,
 action text not null, detail text not null, created_at timestamptz default now()
);
create table public.prd_ad_partnerships(
 id uuid primary key default gen_random_uuid(), business_id uuid not null references public.prd_businesses, creator uuid not null references auth.users,
 proposal text not null, status text default 'pending', created_at timestamptz default now()
);
do $$ declare t text;
begin
 foreach t in array array['prd_businesses','prd_ad_rates','prd_shop_items','prd_ad_campaigns','prd_ad_orders','prd_ad_events','prd_shop_favorites','prd_ad_log','prd_ad_partnerships'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant all on public.%I to service_role',t);
 end loop;
end $$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('prd-business-private','prd-business-private',false,900000,array['image/jpeg','image/png','image/webp','application/pdf']),
 ('prd-business-media','prd-business-media',false,900000,array['image/jpeg','image/png','image/webp']);

create function public.prd_ad_plan(bid uuid) returns public.prd_ad_rates language sql stable set search_path=public as $$
 select * from prd_ad_rates where id=coalesce((select rate from prd_ad_orders where business_id=bid and campaign_id is null and status='paid' and valid_until>now() order by paid_at desc limit 1),'free')
$$;
create function public.prd_shop_limit() returns trigger language plpgsql set search_path=public as $$
declare p prd_ad_rates;
begin
 perform 1 from prd_businesses where id=new.business_id for update;
 p:=prd_ad_plan(new.business_id);
 if (select count(*) from prd_shop_items where business_id=new.business_id and active and kind=new.kind)>=(case when new.kind='coupon' then p.coupons else p.products end) then raise exception 'limit'; end if;
 return new;
end $$;
create trigger prd_shop_limit before insert on public.prd_shop_items for each row execute function public.prd_shop_limit();

create function public.prd_ad_book(bid uuid, placement text, campaign uuid, pay text) returns public.prd_ad_orders language plpgsql set search_path=public as $$
declare c prd_ad_campaigns; r prd_ad_rates; p prd_ad_rates; src prd_ad_orders; o prd_ad_orders; cost int; used int:=0;
begin
 perform 1 from prd_businesses where id=bid and status='approved' for update;
 if not found then raise exception 'business'; end if;
 select * into strict r from prd_ad_rates where id=placement and enabled and id<>'free' for update;
 if campaign is null then
  if r.products=0 or exists(select 1 from prd_ad_orders where business_id=bid and campaign_id is null and
   ((status='pending' and expires>now()) or (status='paid' and valid_until>now()) or (subscription is not null and not canceled and status in ('paid','pending','failed')))) then raise exception 'plan'; end if;
  cost:=r.prices[1];
 else
  select * into strict c from prd_ad_campaigns where id=campaign and business_id=bid and status='approved' and slot=placement and starts>=(now() at time zone 'America/Sao_Paulo')::date for update;
  if r.products>0 or exists(select 1 from prd_ad_orders where campaign_id=campaign and (status='paid' or (status='pending' and expires>now()))) then raise exception 'duplicate'; end if;
  if exists(select 1 from generate_series(0,c.days-1) d where
    (select count(*) from prd_ad_orders o2 join prd_ad_campaigns a on a.id=o2.campaign_id where a.slot=placement and c.starts+d>=a.starts and c.starts+d<a.starts+a.days and
    (o2.status='paid' or (o2.status='pending' and o2.expires>now())))>=r.capacity) then raise exception 'full'; end if;
  p:=prd_ad_plan(bid);
  cost:=round(r.prices[array_position(array[1,3,7,30],c.days)]*(100-p.discount)/100.0);
  select * into src from prd_ad_orders where business_id=bid and campaign_id is null and status='paid' and valid_until>now() order by paid_at desc limit 1;
  if found then
    used:=greatest(0,least(cost,src.allowance-(select coalesce(sum(credit),0) from prd_ad_orders where credit_source=src.id and (status='paid' or (status='pending' and expires>now())))));
    if cost-used between 1 and 499 then used:=greatest(0,cost-500); end if;
  end if;
 end if;
 insert into prd_ad_orders(business_id,rate,campaign_id,amount,credit,credit_source,allowance,method,status,paid_at)
 values(bid,placement,campaign,cost-used,used,src.id,r.credit,pay,case when cost=used then 'paid' else 'pending' end,case when cost=used then now() end) returning * into o;
 return o;
end $$;

create function public.prd_ad_settle(ref uuid, payment text, sub text, gross int, result text) returns text language plpgsql set search_path=public as $$
declare orig prd_ad_orders; o prd_ad_orders; finish timestamptz;
begin
 select * into strict orig from prd_ad_orders where id=ref for update;
 select * into o from prd_ad_orders where charge=payment for update;
 if not found then
   if orig.charge is null then
    update prd_ad_orders set charge=payment,subscription=sub where id=ref returning * into o;
   elsif orig.subscription=sub and orig.campaign_id is null then
    insert into prd_ad_orders(business_id,rate,amount,method,allowance,charge,subscription,canceled)
    values(orig.business_id,orig.rate,orig.amount,orig.method,orig.allowance,payment,sub,orig.canceled) returning * into o;
   else raise exception 'reference'; end if;
 end if;
 if o.business_id<>orig.business_id or (o.id<>ref and (sub is null or o.subscription is distinct from sub or orig.subscription is distinct from sub)) or gross is distinct from o.amount then raise exception 'amount'; end if;
 if result in ('refunded','chargeback') then
   update prd_ad_orders set status=result where id=o.id;
   update prd_ad_orders set status='review' where credit_source=o.id and credit>0 and status='paid';
 elsif result='paid' and o.status in ('pending','failed') then
   if o.campaign_id is not null and (o.expires<=now() or o.status='failed' or (o.credit>0 and not exists(select 1 from prd_ad_orders where id=o.credit_source and status='paid'))) then
     update prd_ad_orders set status='review',paid_at=now() where id=o.id;
     return 'review';
   end if;
   if o.campaign_id is null then
    select greatest(now(),max(valid_until))+interval '1 month' into finish from prd_ad_orders where business_id=o.business_id and status='paid' and campaign_id is null;
   end if;
   update prd_ad_orders set status='paid',paid_at=now(),valid_until=finish where id=o.id;
 elsif result='failed' and o.status='pending' then update prd_ad_orders set status='failed' where id=o.id;
 end if;
 return 'ads';
end $$;

create function public.prd_ad_track(bid uuid, item uuid, who text, event text, version text) returns boolean language plpgsql set search_path=public as $$
begin
 perform pg_advisory_xact_lock(hashtext(who||item::text));
 if exists(select 1 from prd_ad_events where target=item and visitor=who and kind=event and created_at>now()-interval '30 seconds') then return false; end if;
 if event='view' and (select count(*) from prd_ad_events where target=item and visitor=who and kind='view' and created_at>now()-interval '24 hours')>=3 then return false; end if;
 insert into prd_ad_events(business_id,target,visitor,kind,variant) values(bid,item,who,event,version);
 return true;
end $$;
do $$ declare fn regprocedure;
begin
 foreach fn in array array['public.prd_ad_plan(uuid)'::regprocedure,'public.prd_ad_book(uuid,text,uuid,text)'::regprocedure,
 'public.prd_ad_settle(uuid,text,text,int,text)'::regprocedure,'public.prd_ad_track(uuid,uuid,text,text,text)'::regprocedure,'public.prd_shop_limit()'::regprocedure] loop
 execute format('revoke execute on function %s from public,anon,authenticated',fn);
 execute format('grant execute on function %s to service_role',fn);
 end loop;
end $$;

-- Commercial updates use the existing in-app delivery channel only.
create function public.prd_ad_notice() returns trigger language plpgsql set search_path=public as $$
declare recipient uuid; heading text; message text; href text;
begin
 if tg_op='UPDATE' and old.status=new.status then return new; end if;
 if tg_table_name='prd_businesses' then
  recipient:=new.owner_id; heading:='Verificação de empresa'; href:='/empresa'; message:=new.name;
 elsif tg_table_name='prd_ad_partnerships' and tg_op='INSERT' then
  recipient:=new.creator; heading:='Nova proposta de parceria'; href:='/empresa/parcerias'; message:='Confira a proposta antes de responder';
 else
  select owner_id into recipient from prd_businesses where id=new.business_id;
  if tg_table_name='prd_ad_orders' then
   heading:='Pagamento empresarial'; href:='/empresa/financeiro'; message:='SecretFans Ads';
  elsif tg_table_name='prd_ad_partnerships' then
   heading:='Resposta à proposta'; href:='/empresa/parcerias'; message:='Parceria';
  else
   heading:='Campanha publicitária'; href:='/empresa/campanhas'; message:=new.title;
  end if;
 end if;
 message:=message||' · '||case new.status when 'approved' then 'Aprovação concluída'
  when 'pending' then 'Pendente' when 'suspended' then 'Suspensão' when 'rejected' then 'Recusado'
  when 'paid' then 'Pagamento confirmado' when 'failed' then 'Pagamento recusado'
  when 'refunded' then 'Estorno' when 'chargeback' then 'Contestação' when 'accepted' then 'Aceita'
  when 'declined' then 'Recusada' when 'paused' then 'Pausada' else 'Em revisão' end;
 insert into notifications(user_id,kind,title,body,link) values(recipient,'platform_announcement',heading,message,href);
 return new;
end $$;
revoke execute on function public.prd_ad_notice() from public,anon,authenticated;
create trigger prd_ad_company_notice after update of status on public.prd_businesses for each row execute function public.prd_ad_notice();
create trigger prd_ad_campaign_notice after update of status on public.prd_ad_campaigns for each row execute function public.prd_ad_notice();
create trigger prd_ad_order_notice after insert or update of status on public.prd_ad_orders for each row execute function public.prd_ad_notice();
create trigger prd_ad_partner_notice after insert or update of status on public.prd_ad_partnerships for each row execute function public.prd_ad_notice();
