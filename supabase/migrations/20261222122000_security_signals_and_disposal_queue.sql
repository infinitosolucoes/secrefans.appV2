-- Only staff with audit permission and MFA can read alerts. Subjects are opaque.
create table private.security_signals (
  kind text not null, subject text not null, slot timestamptz not null,
  hits integer not null default 1, last_seen timestamptz not null default now(),
  primary key(kind,subject,slot)
);
create index security_seen on private.security_signals(last_seen desc);
revoke all on private.security_signals from public,anon,authenticated;
create function public.sf_security_signal(p_kind text,p_subject text)
returns void language sql security definer set search_path='' as $$
  insert into private.security_signals(kind,subject,slot)
  values (p_kind,p_subject,date_bin('15 minutes',now(),'2025-01-01'::timestamptz))
  on conflict(kind,subject,slot) do update
  set hits=private.security_signals.hits+1,last_seen=now();
$$;
revoke all on function public.sf_security_signal(text,text) from public,anon,authenticated;
grant execute on function public.sf_security_signal(text,text) to service_role;

create function private.watch_account_changes() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  item jsonb := case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
  subject text := coalesce(item->>'user_id',item->>'creator_id');
  kind text;
begin
  case tg_table_name
  when 'user_roles' then
    if item->>'role' not in ('fan','creator') then
      kind := case when tg_op='DELETE' then 'role_removed' else 'role_changed' end;
    elsif tg_op='UPDATE' and old.role::text not in ('fan','creator') then
      kind := 'role_removed';
    end if;
  when 'creator_verifications' then
    if new.status::text='approved' and old.status is distinct from new.status and
      (new.decided_by is null or new.decided_at < new.submitted_at + interval '2 minutes'
       or length(trim(coalesce(new.decision_reason,''))) < 10
       or not exists (select 1 from public.admin_audit_logs a where a.action='verification.document_viewed'
         and a.target_id::text=new.id::text and a.actor_id=new.decided_by and a.created_at>=new.submitted_at))
    then kind := 'approval_review'; end if;
  when 'creator_pix_keys','creator_payout_accounts' then
    kind := 'bank_change';
  when 'withdrawals' then
    if new.amount_cents >= 100000 or
       exists(select 1 from private.security_signals s where s.subject=new.creator_id::text
         and s.kind='bank_change' and last_seen>now()-interval '24 hours') or
       (select count(*) from public.withdrawals w where w.creator_id=new.creator_id and w.requested_at>now()-interval '1 hour')>=3
    then kind := 'withdrawal_review'; end if;
  end case;
  if kind is not null then perform public.sf_security_signal(kind,subject); end if;
  return null;
exception when others then
  raise warning 'security signal unavailable for % (%)',tg_table_name,sqlstate;
  return null;
end $$;
revoke all on function private.watch_account_changes() from public,anon,authenticated;
create trigger sf_role_signal after insert or delete or update of role,user_id on public.user_roles for each row execute function private.watch_account_changes();
create trigger sf_approval_signal after update of status on public.creator_verifications for each row execute function private.watch_account_changes();
create trigger sf_pix_signal after insert or delete or update of key_type,key_value on public.creator_pix_keys for each row execute function private.watch_account_changes();
create trigger sf_payout_signal after insert or delete or update of wallet_id,provider_account_id on public.creator_payout_accounts for each row execute function private.watch_account_changes();
create trigger sf_withdrawal_signal after insert on public.withdrawals for each row execute function private.watch_account_changes();

create function public.sf_security_feed()
returns table(kind text,subject text,hits integer,last_seen timestamptz)
language sql stable security definer set search_path='' as $$
  select s.kind,s.subject,s.hits,s.last_seen from private.security_signals s
  where public.staff_can('audit.read') and s.last_seen>=now()-interval '30 days'
    and s.hits>=case s.kind when 'signup' then 3 when 'login_failed' then 5 else 1 end
  order by s.last_seen desc limit 30;
$$;
revoke all on function public.sf_security_feed() from public,anon;
grant execute on function public.sf_security_feed() to authenticated;

-- Only an explicit, time-limited approval can release object names to the Storage worker.
create table private.document_disposal (
  object_id uuid primary key, object_version text not null, owner_id uuid not null,
  queued_at timestamptz not null default now(), approval_hash text, expires_at timestamptz,
  completed_at timestamptz
);
revoke all on private.document_disposal from public,anon,authenticated;
create function public.sf_security_maintenance() returns integer
language plpgsql security definer set search_path='' as $$
declare pending integer;
begin
  delete from private.security_signals where last_seen<now()-interval '30 days';
  delete from private.signup_captchas where issued_at<now()-interval '15 minutes';
  insert into private.document_disposal(object_id,object_version,owner_id)
    select o.id,o.version,u.id from storage.objects o join auth.users u on o.owner_id=u.id::text
    where o.bucket_id='verification-documents' and u.deleted_at is not null
      and split_part(o.name,'/',1)=u.id::text and o.version is not null
    on conflict(object_id) do nothing;
  update private.document_disposal d set completed_at=now(),approval_hash=null
    where completed_at is null and not exists(select from storage.objects o where o.id=d.object_id);
  select count(*) into pending from private.document_disposal where completed_at is null;
  if pending>0 then perform public.sf_security_signal('documents_pending','storage');
  else delete from private.security_signals where kind='documents_pending'; end if;
  return pending;
end $$;
create function public.sf_claim_disposal(p_hash text) returns table(path text)
language sql security definer set search_path='' as $$
  update private.document_disposal d set approval_hash=null
    from storage.objects o,auth.users u
    where d.approval_hash=p_hash and d.expires_at>now() and d.completed_at is null
    and o.id=d.object_id and o.version=d.object_version and o.bucket_id='verification-documents'
    and u.deleted_at is not null and u.id=d.owner_id and o.owner_id=u.id::text
    and split_part(o.name,'/',1)=u.id::text
    returning o.name;
$$;
revoke all on function public.sf_security_maintenance(),public.sf_claim_disposal(text) from public,anon,authenticated;
grant execute on function public.sf_security_maintenance(),public.sf_claim_disposal(text) to service_role;

