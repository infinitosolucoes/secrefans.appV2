begin;
select plan(1);
do $$ declare test uuid:=gen_random_uuid(); begin
begin
create temp table user_roles(user_id uuid, role text);
create temp table creator_pix_keys(creator_id uuid);
create temp table withdrawals(creator_id uuid,amount_cents bigint);
create temp table creator_verifications(user_id uuid,id uuid,status text,decided_by uuid,decided_at timestamptz,submitted_at timestamptz,decision_reason text);
create trigger watch after insert or delete on pg_temp.user_roles for each row execute function private.watch_account_changes();
create trigger watch after insert on pg_temp.creator_pix_keys for each row execute function private.watch_account_changes();
create trigger watch after insert on pg_temp.withdrawals for each row execute function private.watch_account_changes();
create trigger watch after update on pg_temp.creator_verifications for each row execute function private.watch_account_changes();
insert into pg_temp.user_roles values(test,'super_admin');
delete from pg_temp.user_roles;
insert into pg_temp.creator_pix_keys values(test);
insert into pg_temp.withdrawals values(test,100);
insert into pg_temp.creator_verifications values(test,test,'pending',null,null,now(),'');
update pg_temp.creator_verifications set status='approved';
if (select count(distinct kind) from private.security_signals where subject=test::text)<>5 then raise exception 'missing signal %',(select array_agg(kind) from private.security_signals where subject=test::text); end if;
raise sqlstate 'Z0001';
exception when sqlstate 'Z0001' then null;
end;end $$;select pass('admin, approval and financial signals');
select * from finish();
rollback;
