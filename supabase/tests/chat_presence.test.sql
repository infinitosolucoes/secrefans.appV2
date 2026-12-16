begin;
create extension if not exists pgtap with schema extensions;
select plan(16);

create function pg_temp.account(n int) returns uuid language sql immutable as $$
  select ('00000000-0000-4000-a000-00000000000' || n)::uuid;
$$;
create function pg_temp.sees_online(viewer int, contact int, preference boolean default null)
returns boolean language plpgsql as $$
declare result boolean;
begin
  perform set_config('request.jwt.claims', json_build_object('sub',pg_temp.account(viewer),'role','authenticated')::text,true);
  execute 'set local role authenticated';
  select pg_temp.account(contact) = any(s.online_ids) into result
    from public.sync_chat_presence(array[pg_temp.account(contact)],preference) s;
  execute 'reset role';
  return result;
end; $$;
create function pg_temp.last_seen(viewer int, contact int)
returns timestamptz language plpgsql as $$
declare result timestamptz;
begin
  perform set_config('request.jwt.claims',json_build_object('sub',pg_temp.account(viewer),'role','authenticated')::text,true);
  execute 'set local role authenticated';
  select last_seen_at into result from public.sync_conversation_presence(
    pg_temp.account(contact), array[pg_temp.account(contact)]);
  execute 'reset role';
  return result;
end; $$;

delete from private.chat_presence;
delete from public.user_blocks;
insert into public.conversations(creator_id,fan_id)
values (pg_temp.account(2),pg_temp.account(1)) on conflict do nothing;
select ok(not pg_temp.sees_online(1,2),'criador ausente');
select ok(pg_temp.last_seen(1,2) is null,'sem atividade não inventa um horário');
select ok(pg_temp.sees_online(2,1),'criador vê fã conectado');
select ok(pg_temp.sees_online(1,2),'fã vê criador conectado');
select ok(pg_temp.last_seen(1,2) is null,'online não mostra último acesso');
select ok(not pg_temp.sees_online(3,2),'terceiros não veem presença');
select pg_temp.sees_online(2,1,false);
select pg_temp.sees_online(2,1);
select ok(not pg_temp.sees_online(1,2),'nova conexão respeita opção de ocultar');
select ok(pg_temp.last_seen(1,2) is null,'invisível não mostra último acesso');
select pg_temp.sees_online(2,1,true);
select ok(pg_temp.sees_online(1,2),'criador pode voltar a aparecer');
update private.chat_presence set active_at=now()-interval '46 seconds' where user_id=pg_temp.account(2);
select ok(not pg_temp.sees_online(1,2),'presença expira');
select is(pg_temp.last_seen(1,2),date_trunc('minute',now()-interval '46 seconds'),'último acesso em minutos');
select ok(pg_temp.last_seen(3,2) is null,'terceiro não consulta o horário');
select ok(not has_function_privilege('anon','public.sync_conversation_presence(uuid,uuid[],boolean)','execute'),'sem acesso anônimo');
insert into public.user_blocks(blocker_id,blocked_id) values (pg_temp.account(1),pg_temp.account(2));
select ok(pg_temp.last_seen(1,2) is null,'bloqueio oculta o horário');
select ok(not pg_temp.sees_online(2,1),'bloqueado não vê quem bloqueou');
select ok(not pg_temp.sees_online(1,2),'quem bloqueou também não vê');
select * from finish();
rollback;
