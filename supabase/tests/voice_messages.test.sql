begin;
create extension if not exists pgtap with schema extensions;
select plan(7);
select ok(not has_function_privilege('anon','public.send_voice_message(uuid,uuid)','execute'),'anônimo não envia');
select ok((select not public from storage.buckets where id='chat-voice'),'áudio em bucket privado');
create temp table voice_ids as
  with chat as (
    insert into public.conversations(creator_id,fan_id)
    values ('00000000-0000-4000-a000-000000000002','00000000-0000-4000-a000-000000000001')
    on conflict(creator_id,fan_id) do update set creator_id=excluded.creator_id
    returning id,creator_id,fan_id
  ) select *, gen_random_uuid() as message_id from chat;
grant select on voice_ids to authenticated;
insert into storage.objects(bucket_id,name,metadata)
select 'chat-voice',fan_id::text||'/'||id::text||'/'||message_id::text||'.wav',
  '{"mimetype":"audio/wav","size":64044}'::jsonb from voice_ids;
create function pg_temp.voice_as(n int) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',json_build_object('sub','00000000-0000-4000-a000-00000000000'||n,'role','authenticated')::text,true);
  execute 'set local role authenticated';
  perform public.send_voice_message(id,message_id) from voice_ids;
  execute 'reset role';
end; $$;
select throws_ok('select pg_temp.voice_as(3)','42501',null,'terceiro não envia');
select throws_ok('select pg_temp.voice_as(2)','22023',null,'criador não usa áudio do fã');
insert into public.user_blocks(blocker_id,blocked_id) select creator_id,fan_id from voice_ids on conflict do nothing;
select throws_ok('select pg_temp.voice_as(1)','42501',null,'bloqueado não envia');
delete from public.user_blocks b using voice_ids v where b.blocker_id=v.creator_id and b.blocked_id=v.fan_id;
select lives_ok('select pg_temp.voice_as(1)','fã envia áudio próprio');
select is((select voice_seconds::int from public.messages where id=(select message_id from voice_ids)),2,'duração calculada pelo tamanho do áudio');
select * from finish();
rollback;
