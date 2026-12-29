insert into public.permissions (key, description)
values ('support.manage', 'Atender conversas com o suporte da plataforma');

insert into public.role_permissions (role, permission_key)
values ('super_admin', 'support.manage');

create table public.platform_feed_posts (
  id uuid primary key,
  title text not null check (char_length(title) between 1 and 140),
  body text not null check (char_length(body) between 1 and 2000),
  published_at timestamptz not null default now()
);

create index platform_feed_posts_recent_idx
  on public.platform_feed_posts (published_at desc, id);

alter table public.platform_feed_posts enable row level security;
revoke all on public.platform_feed_posts from public, anon, authenticated;
grant select on public.platform_feed_posts to authenticated;
create policy platform_feed_posts_read on public.platform_feed_posts
  for select to authenticated using (
    exists (select 1 from public.profiles where id = (select auth.uid()) and status = 'active')
  );

create function public.publish_platform_feed_post(
  p_id uuid, p_title text, p_body text, p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text := btrim(p_title, E' \t\n\r');
  v_body text := btrim(p_body, E' \t\n\r');
  v_reason text := btrim(p_reason, E' \t\n\r');
begin
  if not public.staff_can('announcements.send') then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  if p_id is null or coalesce(char_length(v_title), 0) not between 1 and 140
    or coalesce(char_length(v_body), 0) not between 1 and 2000
    or coalesce(char_length(v_reason), 0) not between 5 and 300 then
    raise exception 'Dados da publicação inválidos' using errcode = '22023';
  end if;

  insert into public.platform_feed_posts (id, title, body) values (p_id, v_title, v_body)
  on conflict (id) do nothing;
  if found then
    perform private.audit('platform_feed.publish', 'platform_feed_post', p_id::text, v_reason, '{}'::jsonb);
  elsif not exists (
    select 1 from public.platform_feed_posts p
    join public.admin_audit_logs a on a.target_id = p.id::text
    where p.id = p_id and p.title = v_title and p.body = v_body
      and a.action = 'platform_feed.publish' and a.target_type = 'platform_feed_post'
      and a.actor_id = auth.uid() and a.reason = v_reason
  ) then
    raise exception 'Solicitação já utilizada' using errcode = '23505';
  end if;
end;
$$;

create table public.support_threads (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  updated_at timestamptz not null default now(),
  awaiting_reply boolean not null default true
);

create index support_threads_inbox_idx
  on public.support_threads (awaiting_reply desc, updated_at desc, user_id);

create table public.support_messages (
  id uuid primary key,
  user_id uuid not null references public.support_threads (user_id) on delete cascade,
  from_staff boolean not null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index support_messages_history_idx
  on public.support_messages (user_id, created_at desc, id desc);

alter table public.support_threads enable row level security;
alter table public.support_messages enable row level security;
revoke all on public.support_threads, public.support_messages from public, anon, authenticated;
grant select on public.support_threads, public.support_messages to authenticated;

create policy support_threads_read on public.support_threads for select to authenticated
  using (
    (select public.staff_can('support.manage'))
    or (user_id = (select auth.uid()) and exists (
      select 1 from public.profiles where id = (select auth.uid()) and status = 'active'
    ))
  );

create policy support_messages_read on public.support_messages for select to authenticated
  using (exists (select 1 from public.support_threads t where t.user_id = support_messages.user_id));

-- O destinatário é informado somente no painel. Na área do usuário o banco usa a própria sessão.
create function public.send_support_message(p_id uuid, p_body text, p_user_id uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := coalesce(p_user_id, auth.uid());
  v_staff boolean := p_user_id is not null;
  v_body text := btrim(p_body, E' \t\n\r');
  v_time timestamptz;
begin
  if auth.uid() is null or (v_staff and not public.staff_can('support.manage')) then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;

  if p_id is null or coalesce(char_length(v_body), 0) not between 1 and 2000 then
    raise exception 'Mensagem inválida' using errcode = '22023';
  end if;

  if not exists (select 1 from public.profiles where id = v_user and status = 'active') then
    raise exception 'A conta precisa estar ativa' using errcode = '42501';
  end if;

  if not v_staff then
    insert into public.support_threads (user_id) values (v_user) on conflict do nothing;
  end if;

  perform 1 from public.support_threads where user_id = v_user for update;
  if not found then
    raise exception 'Conversa não encontrada' using errcode = 'P0002';
  end if;

  v_time := clock_timestamp();
  insert into public.support_messages (id, user_id, from_staff, body, created_at)
  values (p_id, v_user, v_staff, v_body, v_time)
  on conflict (id) do nothing;
  if not found then
    if not exists (
      select 1 from public.support_messages
      where id = p_id and user_id = v_user and from_staff = v_staff and body = v_body
    ) then
      raise exception 'Solicitação já utilizada' using errcode = '23505';
    end if;
    return;
  end if;

  update public.support_threads
    set updated_at = v_time, awaiting_reply = not v_staff where user_id = v_user;
  if v_staff then
    insert into public.notifications (user_id, kind, title, link)
      values (v_user, 'message', 'O suporte respondeu à sua mensagem', '/mensagens/suporte');
    perform private.audit('support.reply', 'support_message', p_id::text, 'Resposta pelo painel', '{}'::jsonb);
  end if;
end;
$$;

revoke execute on function public.publish_platform_feed_post(uuid, text, text, text),
  public.send_support_message(uuid, text, uuid) from public, anon;
grant execute on function public.publish_platform_feed_post(uuid, text, text, text),
  public.send_support_message(uuid, text, uuid) to authenticated;
