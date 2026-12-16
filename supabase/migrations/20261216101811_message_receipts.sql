-- O contador legado indica quais mensagens ainda estão pendentes, mas não
-- comprova que as demais foram lidas. Não inventar horários para o histórico.
alter table public.messages
  add column delivered_at timestamptz,
  add column read_at timestamptz,
  add column pending_unread boolean not null default false,
  add constraint message_receipt_order check (
    read_at is null or (delivered_at is not null and delivered_at <= read_at)
  );

with ranked as (
  select m.id, row_number() over (
    partition by m.conversation_id, m.sender_id order by m.created_at desc, m.id desc
  ) as position,
  case when m.sender_id = c.creator_id then c.fan_unread else c.creator_unread end as unread
  from public.messages m join public.conversations c on c.id = m.conversation_id
  where c.fan_unread > 0 or c.creator_unread > 0
)
update public.messages m set pending_unread = true
from ranked r where m.id = r.id and r.position <= r.unread;

alter table public.messages alter column pending_unread set default true;
create index messages_pending_delivery on public.messages(conversation_id, id)
  where pending_unread and delivered_at is null and deleted_at is null;

create function public.mark_messages_delivered(p_ids uuid[]) returns void
language sql security definer set search_path = '' as $$
  update public.messages m set delivered_at = clock_timestamp()
  from public.conversations c
  where m.id = any(p_ids) and m.conversation_id = c.id
    and m.sender_id <> auth.uid() and auth.uid() in (c.creator_id, c.fan_id)
    and m.delivered_at is null and m.deleted_at is null;
$$;

-- Serializar com o envio. Uma mensagem que chegou após a renderização
-- não pertence ao lote e não deve perder seu indicador de não lida.
create function public.mark_messages_read(p_conversation_id uuid, p_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  n integer;
  stamp timestamptz;
begin
  perform 1 from public.conversations where id = p_conversation_id
    and me in (creator_id, fan_id) for update;
  if not found then return; end if;
  stamp := clock_timestamp();
  with changed as (
    update public.messages m
    set delivered_at = case when deleted_at is null then coalesce(delivered_at, stamp) else delivered_at end,
        read_at = case when deleted_at is null then greatest(stamp, delivered_at) end,
        pending_unread = false
    where conversation_id = p_conversation_id and sender_id <> me
      and id = any(p_ids) and pending_unread
    returning 1
  ) select count(*) into n from changed;
  if n > 0 then
    update public.conversations
    set creator_unread = case when creator_id = me then greatest(0, creator_unread - n) else creator_unread end,
        fan_unread = case when fan_id = me then greatest(0, fan_unread - n) else fan_unread end
    where id = p_conversation_id;
  end if;
end;
$$;

-- Compatibilidade com clientes antigos. Zerar o contador não comprova leitura.
create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations
    set creator_unread = case when creator_id = auth.uid() then 0 else creator_unread end,
        fan_unread = case when fan_id = auth.uid() then 0 else fan_unread end
    where id = p_conversation_id and auth.uid() in (creator_id, fan_id);
  if found then
    update public.messages set pending_unread = false
    where conversation_id = p_conversation_id and sender_id <> auth.uid() and pending_unread;
  end if;
end;
$$;

revoke all on function public.mark_messages_delivered(uuid[]), public.mark_messages_read(uuid,uuid[])
  from public, anon;
grant execute on function public.mark_messages_delivered(uuid[]), public.mark_messages_read(uuid,uuid[])
  to authenticated;
