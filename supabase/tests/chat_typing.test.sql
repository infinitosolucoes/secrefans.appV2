begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

create function pg_temp.qa_user(n int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-a000-00000000000' || n)::uuid;
$$;
create temp table qa_chat as
  with chat as (
    insert into public.conversations(creator_id,fan_id)
    values (pg_temp.qa_user(2), pg_temp.qa_user(1))
    on conflict (creator_id, fan_id) do update set creator_id = excluded.creator_id
    returning id
  ) select * from chat;
grant select on qa_chat to authenticated;
create function pg_temp.signal_as(n int, active boolean) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub',pg_temp.qa_user(n),'role','authenticated')::text,true);
  execute 'set local role authenticated';
  perform public.signal_chat_typing((select id from qa_chat), active);
  execute 'reset role';
end; $$;
create temp view signals as
  select topic, payload from realtime.messages
  where event='typing' and private and payload->>'conversationId'=(select id::text from qa_chat)
    and inserted_at >= transaction_timestamp();
delete from public.user_blocks where blocker_id in (pg_temp.qa_user(1),pg_temp.qa_user(2));
delete from private.chat_presence where user_id in (pg_temp.qa_user(1),pg_temp.qa_user(2));
select ok(not has_function_privilege('anon','public.signal_chat_typing(uuid,boolean)','execute'),'sem acesso anônimo');
select pg_temp.signal_as(3,true);
select is((select count(*) from signals),0::bigint,'terceiro não publica');
select pg_temp.signal_as(1,true);
select is((select topic from signals),'chat-typing:'||pg_temp.qa_user(2)::text,'só o criador recebe');
-- O Realtime pode acrescentar o identificador do evento.
select is((select payload - 'id' from signals), jsonb_build_object('conversationId',(select id from qa_chat),'typing',true),'sinal sem rascunho');
select pg_temp.signal_as(1,false);
select is((select count(*) from signals where payload->>'typing'='false'),1::bigint,'sinal de parada');
insert into private.chat_presence(user_id,visible) values(pg_temp.qa_user(2),false);
select pg_temp.signal_as(2,true);
select is((select count(*) from signals),2::bigint,'ocultar online também oculta digitação');
insert into public.user_blocks(blocker_id,blocked_id) values(pg_temp.qa_user(2),pg_temp.qa_user(1));
select pg_temp.signal_as(1,true);
select is((select count(*) from signals),2::bigint,'bloqueado não publica');
select * from finish();
rollback;
