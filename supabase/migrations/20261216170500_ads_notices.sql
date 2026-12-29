-- Commercial updates use the existing in-app delivery channel only.
create function public.ad_notice() returns trigger language plpgsql set search_path=public as $$
declare recipient uuid; heading text; message text; href text;
begin
 if tg_op='UPDATE' and old.status=new.status then return new; end if;
 if tg_table_name='businesses' then
  recipient:=new.owner_id; heading:='Verificação de empresa'; href:='/empresa'; message:=new.name;
 elsif tg_table_name='ad_partnerships' and tg_op='INSERT' then
  recipient:=new.creator; heading:='Nova proposta de parceria'; href:='/empresa/parcerias'; message:='Confira a proposta antes de responder';
 else
  select owner_id into recipient from businesses where id=new.business_id;
  if tg_table_name='ad_orders' then
   heading:='Pagamento empresarial'; href:='/empresa/financeiro'; message:='SecretFans Ads';
  elsif tg_table_name='ad_partnerships' then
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
revoke execute on function public.ad_notice() from public,anon,authenticated;
create trigger ad_company_notice after update of status on public.businesses for each row execute function public.ad_notice();
create trigger ad_campaign_notice after update of status on public.ad_campaigns for each row execute function public.ad_notice();
create trigger ad_order_notice after insert or update of status on public.ad_orders for each row execute function public.ad_notice();
create trigger ad_partner_notice after insert or update of status on public.ad_partnerships for each row execute function public.ad_notice();
