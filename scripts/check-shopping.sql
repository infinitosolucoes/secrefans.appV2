-- Run in an isolated test database with an auth user or the embedded harness.
begin;
do $$
declare u uuid; b uuid; c uuid; o ad_orders; p ad_orders; n int;
begin
 select id into u from auth.users limit 1;
 if u is null then u:=gen_random_uuid(); insert into auth.users(id) values(u); end if;
 insert into businesses(owner_id,name,slug,legal,cnpj,contact,category,region,bio,site,phone,logo,cover,document,status)
 values(u,'Demo','demo-test','Demo','123','demo','Moda','SP','','','','','','','approved') returning id into b;
 p:=ad_book(b,'business',null,'card');
 perform ad_settle(p.id,'test-payment','test-sub',9900,'paid');
 perform ad_settle(p.id,'test-payment','test-sub',9900,'paid');
 if (ad_plan(b)).id<>'business' then raise exception 'plan'; end if;
 update ad_rates set capacity=1 where id='feed';
 for n in 1..2 loop
 insert into ad_campaigns(business_id,slot,title,alternate,image,url,region,context,device,starts,days,hour_from,hour_to,weekdays,status)
 values(b,'feed','test','','','','','','',current_date+2,7,0,24,'{1}','approved') returning id into c;
 if n=1 then
 o:=ad_book(b,'feed',c,'pix');
 if o.amount<>11155 or o.credit<>3000 then raise exception 'credit'; end if;
 perform ad_settle(o.id,'test-ad',null,o.amount,'paid');
 else
 begin perform ad_book(b,'feed',c,'pix'); raise exception 'overbooking';
 exception when others then if sqlerrm<>'full' then raise; end if; end;
 end if;
 end loop;
 perform ad_settle(o.id,'test-ad',null,o.amount,'refunded');
 perform ad_settle(o.id,'test-ad',null,o.amount,'paid');
 if (select status from ad_orders where id=o.id)<>'refunded' then raise exception 'replay'; end if;
 o:=ad_book(b,'feed',c,'pix');
 update ad_orders set expires=now() where id=o.id;
 if ad_settle(o.id,'test-late',null,o.amount,'paid')<>'review' then raise exception 'late'; end if;
 if not ad_track(b,c,'test','view','A') or ad_track(b,c,'test','view','A') then raise exception 'duplicate'; end if;
 begin
  perform ad_settle(p.id,'bad-amount','test-sub',1,'paid'); raise exception 'accepted mismatched amount';
 exception when others then if sqlerrm<>'amount' then raise; end if; end;
 perform ad_settle(p.id,'test-renewal','test-sub',9900,'paid');
 perform ad_settle(p.id,'test-renewal','test-sub',9900,'paid');
 if (select count(*) from ad_orders where subscription='test-sub' and status='paid')<>2 then raise exception 'renewal'; end if;
 perform ad_settle(p.id,'test-renewal','test-sub',9900,'chargeback');
 if (select status from ad_orders where charge='test-renewal')<>'chargeback' then raise exception 'chargeback'; end if;
 if not exists(select 1 from notifications where user_id=u and link='/empresa/financeiro') then raise exception 'notice'; end if;
 if has_table_privilege('authenticated','businesses','select') or has_function_privilege('anon','ad_book(uuid,text,uuid,text)','execute') then raise exception 'access'; end if;
end $$;
rollback;
