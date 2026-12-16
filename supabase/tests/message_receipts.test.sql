begin;
create extension if not exists pgtap with schema extensions;
select plan(10);
delete from public.conversations where creator_id = '00000000-0000-4000-a000-000000000002'
  and fan_id = '00000000-0000-4000-a000-000000000001';
insert into public.conversations(id, creator_id, fan_id, creator_unread, fan_unread)
values ('aaaaaaaa-0000-4000-a000-000000000010','00000000-0000-4000-a000-000000000002',
  '00000000-0000-4000-a000-000000000001',2,1);
insert into public.messages(id,conversation_id,sender_id,body)
select ('aaaaaaaa-0000-4000-a000-00000000000'||i)::uuid,'aaaaaaaa-0000-4000-a000-000000000010',
  ('00000000-0000-4000-a000-00000000000'||s)::uuid,'teste'
from (values (1,1),(2,1),(3,2)) as t(i,s);

create function pg_temp.ack(who int, ids int[], reading boolean) returns void language plpgsql as $$
declare batch uuid[];
begin
  select array_agg(('aaaaaaaa-0000-4000-a000-00000000000'||i)::uuid) into batch from unnest(ids) i;
  perform set_config('request.jwt.claims',json_build_object('sub','00000000-0000-4000-a000-00000000000'||who,'role','authenticated')::text,true);
  execute 'set local role authenticated';
  if reading then
    perform public.mark_messages_read('aaaaaaaa-0000-4000-a000-000000000010',batch);
  else
    perform public.mark_messages_delivered(batch);
  end if;
  execute 'reset role';
end; $$;
create temp view receipts as select * from public.messages where conversation_id='aaaaaaaa-0000-4000-a000-000000000010';
create temp view counts as select * from public.conversations where id='aaaaaaaa-0000-4000-a000-000000000010';
select is((select count(delivered_at) from receipts),0::bigint,'offline: somente enviada');
select pg_temp.ack(3,array[1,2,3],false);
select pg_temp.ack(3,array[1,2,3],true);
select is((select count(delivered_at) from receipts),0::bigint,'terceiro não confirma');
select pg_temp.ack(1,array[1,2],false);
select pg_temp.ack(1,array[1,2],true);
select is((select count(delivered_at) from receipts),0::bigint,'remetente não confirma');
select pg_temp.ack(2,array[1,2,3],false);
select is((select count(delivered_at) from receipts),2::bigint,'entrega apenas as recebidas');
select is((select count(read_at) from receipts),0::bigint,'entrega não significa leitura');
select pg_temp.ack(2,array[1],true);
create temp table first_read as select id, read_at, delivered_at from receipts where read_at is not null;
select pg_temp.ack(2,array[1],true);
select pg_temp.ack(2,array[1],false);
select is((select creator_unread from counts),1,'outra mensagem continua pendente');
select is((select count(*) from receipts join first_read using(id,read_at,delivered_at)),1::bigint,'repetir preserva horários');
select pg_temp.ack(1,array[3],true);
select is((select fan_unread from counts),0,'fã leu a resposta');
select is((select count(*) from receipts where delivered_at <= read_at),2::bigint,'leitura implica entrega');
update public.messages set deleted_at=now() where id='aaaaaaaa-0000-4000-a000-000000000002';
select pg_temp.ack(2,array[2],true);
select is((select count(read_at) from receipts),2::bigint,'apagada não recebe confirmação de leitura');
select * from finish();
rollback;
