-- Sofia V1. Only the application server can mutate transcripts and usage.
create table public.sofia_conversations (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sofia_conversations_owner_idx on public.sofia_conversations (creator_id, updated_at desc, id desc);
create index sofia_conversations_expiry_idx on public.sofia_conversations (updated_at);

create table public.sofia_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.sofia_conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null default '' check (char_length(content) <= 10000),
  status text not null check (status in ('pending', 'complete', 'blocked', 'cancelled', 'failed')),
  request_id uuid not null,
  created_at timestamptz not null default clock_timestamp(),
  unique (request_id, role)
);
create index sofia_messages_history_idx on public.sofia_messages (conversation_id, created_at desc, id desc);

create table public.sofia_prompt_versions (
  id bigint generated always as identity primary key,
  content text not null check (char_length(content) between 1 and 4000),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create table public.sofia_config (
  id boolean primary key default true check (id),
  enabled boolean not null default false,
  model text not null default 'openai/gpt-6-luna'
    check (model in ('openai/gpt-6-luna', 'openai/gpt-6.1-sol')),
  prompt_version bigint not null references public.sofia_prompt_versions(id),
  daily_limit integer not null default 20 check (daily_limit between 1 and 100),
  max_output_tokens integer not null default 1024 check (max_output_tokens between 256 and 2048),
  updated_at timestamptz not null default now()
);
insert into public.sofia_prompt_versions (content) values
  ('Seja carismática, profissional, objetiva e criativa. Responda em português brasileiro por padrão e adapte-se ao idioma do criador.');
insert into public.sofia_config (prompt_version) select id from public.sofia_prompt_versions;

create table public.sofia_usage (
  creator_id uuid not null references public.profiles(id) on delete cascade,
  request_id uuid not null,
  conversation_id uuid references public.sofia_conversations(id) on delete set null,
  user_message_id uuid references public.sofia_messages(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'complete', 'blocked', 'cancelled', 'failed')),
  input_tokens integer check (input_tokens >= 0),
  output_tokens integer check (output_tokens >= 0),
  estimated_cost numeric(16, 8) check (estimated_cost >= 0),
  created_at timestamptz not null default now(),
  primary key (creator_id, request_id),
  unique (request_id)
);
create unique index sofia_one_pending_request on public.sofia_usage(creator_id) where status = 'pending';
create index sofia_usage_period_idx on public.sofia_usage(created_at);
create index sofia_usage_conversation_idx on public.sofia_usage(conversation_id);
create index sofia_usage_message_idx on public.sofia_usage(user_message_id);
create index sofia_usage_owner_period_idx on public.sofia_usage(creator_id, created_at);

create table public.sofia_knowledge (
  id bigint generated always as identity primary key,
  title text not null,
  content text not null,
  source_path text not null check (source_path like '/%' and source_path not like '//%'),
  published boolean not null default false
);
insert into public.sofia_knowledge(title, content, source_path, published) values
  ('Cadastro e confirmação de e-mail', 'O cadastro é gratuito e a plataforma é exclusiva para maiores de 18 anos. Escolha Sou fã ou Sou criador, preencha os dados da conta e confirme o e-mail pelo link recebido. Se você fez o pré-cadastro, use o mesmo e-mail. Se a confirmação não chegar, confira o endereço e a pasta de spam.', '/como-comecar', true),
  ('Verificação e publicação no Studio', 'Envie os documentos solicitados na área de verificação do Studio. Após a aprovação, abra Nova publicação, adicione a foto ou o vídeo e escreva a legenda. Confirme que tem os direitos sobre o material e a autorização de quem aparece nele. Use Salvar rascunho se quiser terminar depois.', '/como-comecar', true),
  ('Termos de uso', 'Consulte os Termos de Uso do SecretFans para confirmar as regras vigentes sobre uso da plataforma, conteúdo e conduta.', '/termos', true),
  ('Privacidade', 'A Política de Privacidade do SecretFans explica o tratamento de dados e os canais para contato.', '/privacidade', true);

alter table public.sofia_conversations enable row level security;
alter table public.sofia_messages enable row level security;
alter table public.sofia_prompt_versions enable row level security;
alter table public.sofia_config enable row level security;
alter table public.sofia_usage enable row level security;
alter table public.sofia_knowledge enable row level security;

revoke all on public.sofia_conversations, public.sofia_messages, public.sofia_prompt_versions,
  public.sofia_config, public.sofia_usage, public.sofia_knowledge from anon, authenticated;
grant select on public.sofia_conversations, public.sofia_messages to authenticated;
grant select, update on public.sofia_messages to service_role;
grant select on public.sofia_config, public.sofia_prompt_versions, public.sofia_knowledge to service_role;

create function private.sofia_creator(p_creator uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p join public.user_roles r on r.user_id = p.id
    where p.id = p_creator and p.status = 'active' and r.role = 'creator'
  );
$$;
revoke all on function private.sofia_creator(uuid) from public;

create function private.sofia_can_read_history() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.sofia_creator(auth.uid()) and (
    public.is_mfa_session() or not exists (
      select 1 from auth.mfa_factors where user_id = auth.uid() and status = 'verified'
    )
  );
$$;
revoke all on function private.sofia_can_read_history() from public;
grant execute on function private.sofia_can_read_history() to authenticated;

create policy sofia_own_conversations on public.sofia_conversations for select to authenticated
  using (creator_id = (select auth.uid()) and (select private.sofia_can_read_history())
    and updated_at > now() - interval '90 days');
create policy sofia_own_messages on public.sofia_messages for select to authenticated
  using (exists (select 1 from public.sofia_conversations c where c.id = conversation_id));

create function public.sofia_reconcile(p_creator uuid default null) returns void
language sql security definer set search_path = '' as $$
  with expired as (
    update public.sofia_usage set status = 'failed'
    where status = 'pending' and created_at < now() - interval '2 minutes'
      and (p_creator is null or creator_id = p_creator)
    returning request_id
  )
  update public.sofia_messages set status = 'failed'
  where role = 'assistant' and request_id in (select request_id from expired);
$$;

create function public.sofia_reserve(p_creator uuid, p_request uuid,
  p_conversation uuid default null, p_retry uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  cfg public.sofia_config%rowtype;
  previous public.sofia_usage%rowtype;
  existing public.sofia_usage%rowtype;
  input_text text;
  conversation uuid := p_conversation;
  day_start timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo')
    at time zone 'America/Sao_Paulo';
begin
  if not private.sofia_creator(p_creator) then return jsonb_build_object('code', 'forbidden'); end if;
  perform pg_advisory_xact_lock(hashtextextended('sofia:' || p_creator::text, 0));
  perform public.sofia_reconcile(p_creator);
  select * into existing from public.sofia_usage where request_id = p_request and creator_id = p_creator;
  if found then
    return jsonb_build_object('code', 'existing', 'status', existing.status,
      'conversationId', existing.conversation_id);
  end if;
  if exists (select 1 from public.sofia_usage where request_id = p_request) then
    return jsonb_build_object('code', 'conflict');
  end if;
  select * into cfg from public.sofia_config;
  if not coalesce(cfg.enabled, false) then return jsonb_build_object('code', 'unavailable'); end if;
  if p_retry is not null then
    select * into previous from public.sofia_usage where request_id = p_retry and creator_id = p_creator
      and status in ('failed', 'cancelled');
    if not found or previous.user_message_id is null or previous.conversation_id is null
      or (p_conversation is not null and p_conversation <> previous.conversation_id)
      then return jsonb_build_object('code', 'missing'); end if;
    if exists (select 1 from public.sofia_usage where user_message_id = previous.user_message_id and status = 'complete')
      then return jsonb_build_object('code', 'conflict'); end if;
    conversation := previous.conversation_id;
    select content into input_text from public.sofia_messages where id = previous.user_message_id;
    if exists (
      select 1 from public.sofia_messages newer join public.sofia_messages original on original.id = previous.user_message_id
      where newer.conversation_id = conversation and newer.role = 'user'
        and (newer.created_at, newer.id) > (original.created_at, original.id)
    ) then return jsonb_build_object('code', 'conflict'); end if;
  end if;
  if conversation is not null and not exists (
    select 1 from public.sofia_conversations where id = conversation and creator_id = p_creator
      and updated_at > now() - interval '90 days'
  ) then return jsonb_build_object('code', 'missing'); end if;
  if exists (select 1 from public.sofia_usage where creator_id = p_creator and status = 'pending')
    then return jsonb_build_object('code', 'busy'); end if;
  if (select count(*) from public.sofia_usage where creator_id = p_creator and created_at >= day_start) >= cfg.daily_limit
    then return jsonb_build_object('code', 'limit'); end if;
  insert into public.sofia_usage(creator_id, request_id, conversation_id, user_message_id)
    values (p_creator, p_request, conversation, previous.user_message_id)
    on conflict (request_id) do nothing;
  if not found then return jsonb_build_object('code', 'conflict'); end if;
  return jsonb_build_object('code', 'reserved', 'conversationId', conversation, 'retryMessage', input_text,
    'model', cfg.model, 'maxOutputTokens', cfg.max_output_tokens, 'prompt',
    (select content from public.sofia_prompt_versions where id = cfg.prompt_version));
end;
$$;

create function public.sofia_begin(p_creator uuid, p_request uuid, p_message text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  entry public.sofia_usage%rowtype;
  context jsonb;
begin
  select * into strict entry from public.sofia_usage
    where creator_id = p_creator and request_id = p_request and status = 'pending' for update;
  if not private.sofia_creator(p_creator) or not exists (select 1 from public.sofia_config where enabled)
    then raise insufficient_privilege; end if;
  if entry.conversation_id is null then
    insert into public.sofia_conversations(creator_id, title)
      values(p_creator, left(regexp_replace(p_message, '\s+', ' ', 'g'), 70)) returning id into entry.conversation_id;
  end if;
  if entry.user_message_id is null then
    insert into public.sofia_messages(conversation_id, role, content, status, request_id)
      values(entry.conversation_id, 'user', p_message, 'complete', p_request) returning id into entry.user_message_id;
  end if;
  select coalesce(jsonb_agg(to_jsonb(history) order by history.created_at, history.id), '[]'::jsonb) into context
  from (
    select m.id, m.role, m.content, m.created_at
    from public.sofia_messages m
    where m.conversation_id = entry.conversation_id and m.status = 'complete'
    order by m.created_at desc, m.id desc limit 12
  ) history;
  insert into public.sofia_messages(conversation_id, role, status, request_id)
    values(entry.conversation_id, 'assistant', 'pending', p_request);
  update public.sofia_usage set conversation_id = entry.conversation_id, user_message_id = entry.user_message_id
    where request_id = p_request;
  update public.sofia_conversations set updated_at = now() where id = entry.conversation_id;
  return jsonb_build_object('conversationId', entry.conversation_id, 'history', context);
end;
$$;

create function public.sofia_finish(p_creator uuid, p_request uuid, p_status text,
  p_input_tokens integer default null, p_output_tokens integer default null, p_cost numeric default null) returns void
language sql security definer set search_path = '' as $$
  with finished as (
    update public.sofia_usage set status = p_status, input_tokens = p_input_tokens,
      output_tokens = p_output_tokens, estimated_cost = p_cost
    where creator_id = p_creator and request_id = p_request and status = 'pending'
      and p_status in ('complete', 'blocked', 'cancelled', 'failed')
    returning request_id
  )
  update public.sofia_messages set status = p_status
  where role = 'assistant' and request_id in (select request_id from finished);
$$;

create function public.sofia_delete(p_creator uuid, p_conversation uuid) returns text
language plpgsql security definer set search_path = '' as $$
begin
  if not private.sofia_creator(p_creator) then return 'forbidden'; end if;
  perform pg_advisory_xact_lock(hashtextextended('sofia:' || p_creator::text, 0));
  perform public.sofia_reconcile(p_creator);
  if exists (select 1 from public.sofia_usage
    where conversation_id = p_conversation and creator_id = p_creator and status = 'pending') then return 'busy'; end if;
  delete from public.sofia_conversations where id = p_conversation and creator_id = p_creator;
  if found then return 'deleted'; end if;
  return 'missing';
end;
$$;

create function public.sofia_cleanup() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.sofia_reconcile();
  delete from public.sofia_conversations c where c.updated_at <= now() - interval '90 days'
    and not exists (select 1 from public.sofia_usage u where u.conversation_id = c.id and u.status = 'pending');
  delete from public.sofia_usage where created_at <= now() - interval '90 days';
end;
$$;

create function private.sofia_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.has_role('super_admin') and public.is_mfa_session()
    and exists (select 1 from public.profiles where id = auth.uid() and status = 'active');
$$;
revoke all on function private.sofia_admin() from public;

create function public.sofia_admin_overview() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not private.sofia_admin() then raise insufficient_privilege; end if;
  return jsonb_build_object(
    'config', (select to_jsonb(c) || jsonb_build_object('prompt', p.content)
      from public.sofia_config c join public.sofia_prompt_versions p on p.id = c.prompt_version),
    'metrics', (select jsonb_build_object('attempts', count(*), 'complete', count(*) filter (where status = 'complete'),
      'failed', count(*) filter (where status = 'failed'), 'blocked', count(*) filter (where status = 'blocked'),
      'cancelled', count(*) filter (where status = 'cancelled'),
      'unknown_usage', count(*) filter (where status <> 'pending' and input_tokens is null),
      'input_tokens', coalesce(sum(input_tokens), 0), 'output_tokens', coalesce(sum(output_tokens), 0),
      'estimated_cost', coalesce(sum(estimated_cost), 0))
      from public.sofia_usage where created_at > now() - interval '30 days')
  );
end;
$$;

create function public.sofia_admin_update(p_enabled boolean, p_model text, p_daily_limit integer,
  p_max_tokens integer, p_prompt text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  prior public.sofia_config%rowtype;
  version bigint;
begin
  if not private.sofia_admin() then raise insufficient_privilege; end if;
  if p_reason is null or char_length(btrim(p_reason)) not between 5 and 500 then raise invalid_parameter_value; end if;
  select * into strict prior from public.sofia_config for update;
  version := prior.prompt_version;
  if btrim(p_prompt) is distinct from (select content from public.sofia_prompt_versions where id = version) then
    insert into public.sofia_prompt_versions(content, created_by)
      values(btrim(p_prompt), auth.uid()) returning id into version;
  end if;
  update public.sofia_config set enabled = p_enabled, model = p_model, daily_limit = p_daily_limit,
    max_output_tokens = p_max_tokens, prompt_version = version, updated_at = now();
  perform private.audit('sofia.config.update', 'sofia_config', 'global', btrim(p_reason),
    jsonb_build_object('enabled', p_enabled, 'model', p_model, 'daily_limit', p_daily_limit,
      'max_output_tokens', p_max_tokens, 'prompt_version', version));
end;
$$;

revoke all on function public.sofia_reconcile(uuid), public.sofia_reserve(uuid, uuid, uuid, uuid),
  public.sofia_begin(uuid, uuid, text), public.sofia_finish(uuid, uuid, text, integer, integer, numeric),
  public.sofia_delete(uuid, uuid), public.sofia_cleanup(), public.sofia_admin_overview(),
  public.sofia_admin_update(boolean, text, integer, integer, text, text) from public, anon, authenticated;
grant execute on function public.sofia_reserve(uuid, uuid, uuid, uuid), public.sofia_begin(uuid, uuid, text),
  public.sofia_finish(uuid, uuid, text, integer, integer, numeric), public.sofia_delete(uuid, uuid),
  public.sofia_cleanup() to service_role;
grant execute on function public.sofia_admin_overview(),
  public.sofia_admin_update(boolean, text, integer, integer, text, text) to authenticated;
