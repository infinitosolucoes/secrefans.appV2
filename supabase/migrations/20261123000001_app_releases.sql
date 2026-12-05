-- Versões do aplicativo e novidades (changelog).
-- A equipe (settings.manage, com MFA) cria rascunhos e publica; qualquer visitante lê só as
-- publicadas. A "versão atual" é a publicada mais recentemente. Toda escrita passa por RPC e vai
-- para a auditoria.

create table public.app_releases (
  id uuid primary key default gen_random_uuid(),
  version text not null unique constraint app_releases_version_format check (version ~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$'),
  title text not null constraint app_releases_title_len check (char_length(title) between 3 and 120),
  items text[] not null default '{}' constraint app_releases_items_max check (cardinality(items) <= 30),
  status text not null default 'draft' constraint app_releases_status check (status in ('draft', 'published')),
  published_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint app_releases_published_has_date check ((status = 'published') = (published_at is not null))
);
create index app_releases_published_idx on public.app_releases (published_at desc) where status = 'published';

alter table public.app_releases enable row level security;
revoke all on public.app_releases from anon, authenticated;
grant select on public.app_releases to anon, authenticated;

-- Visitantes e usuários leem só as publicadas; a equipe com MFA lê também os rascunhos.
create policy app_releases_select_published on public.app_releases
  for select to anon, authenticated using (status = 'published');
create policy app_releases_select_staff on public.app_releases
  for select to authenticated using ((select public.staff_can('settings.read')));

-- Cria ou edita (p_id nulo = nova). Publicada continua publicada (a versão não muda depois de
-- publicar; o texto pode ser corrigido).
create or replace function public.save_app_release(
  p_id uuid, p_version text, p_title text, p_items text[], p_publish boolean, p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_old public.app_releases;
  v_items text[];
  v_action text;
begin
  if not public.staff_can('settings.manage') then
    raise exception 'permissão negada' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'justificativa obrigatória' using errcode = '22023';
  end if;
  p_version := btrim(coalesce(p_version, ''));
  p_title := btrim(coalesce(p_title, ''));
  if p_version !~ '^[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}$' then
    raise exception 'versão inválida (use 1.2.3)' using errcode = '22023';
  end if;
  if char_length(p_title) not between 3 and 120 then
    raise exception 'título inválido' using errcode = '22023';
  end if;
  select coalesce(array_agg(btrim(i)) filter (where btrim(i) <> ''), '{}') into v_items
    from unnest(coalesce(p_items, '{}')) as i;
  if cardinality(v_items) > 30 or exists (select 1 from unnest(v_items) i where char_length(i) > 300) then
    raise exception 'novidades inválidas (até 30 itens de 300 caracteres)' using errcode = '22023';
  end if;
  if coalesce(p_publish, false) and cardinality(v_items) = 0 then
    raise exception 'inclua ao menos uma novidade para publicar' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.app_releases (version, title, items, status, published_at, created_by, updated_by)
    values (p_version, p_title, v_items,
            case when coalesce(p_publish, false) then 'published' else 'draft' end,
            case when coalesce(p_publish, false) then now() end,
            auth.uid(), auth.uid())
    returning id into v_id;
    v_action := case when coalesce(p_publish, false) then 'release.publish' else 'release.create' end;
    perform private.audit(v_action, 'app_release', v_id::text, p_reason,
      jsonb_build_object('version', p_version, 'title', p_title, 'items', to_jsonb(v_items)));
    return v_id;
  end if;

  select * into v_old from public.app_releases where id = p_id for update;
  if not found then
    raise exception 'versão não encontrada' using errcode = 'P0002';
  end if;
  if v_old.status = 'published' and v_old.version <> p_version then
    raise exception 'a versão publicada não muda de número' using errcode = '22023';
  end if;
  update public.app_releases
     set version = p_version, title = p_title, items = v_items,
         status = case when coalesce(p_publish, false) or v_old.status = 'published' then 'published' else 'draft' end,
         published_at = case
           when v_old.status = 'published' then v_old.published_at
           when coalesce(p_publish, false) then now() end,
         updated_by = auth.uid(), updated_at = now()
   where id = p_id;
  v_action := case when v_old.status = 'draft' and coalesce(p_publish, false) then 'release.publish' else 'release.update' end;
  perform private.audit(v_action, 'app_release', p_id::text, p_reason,
    jsonb_build_object('old', jsonb_build_object('version', v_old.version, 'title', v_old.title, 'items', to_jsonb(v_old.items)),
                       'new', jsonb_build_object('version', p_version, 'title', p_title, 'items', to_jsonb(v_items))));
  return p_id;
end;
$$;
revoke execute on function public.save_app_release(uuid, text, text, text[], boolean, text) from public, anon;
grant execute on function public.save_app_release(uuid, text, text, text[], boolean, text) to authenticated;

-- Só rascunho pode ser excluído; publicada fica no histórico.
create or replace function public.delete_app_release_draft(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.app_releases;
begin
  if not public.staff_can('settings.manage') then
    raise exception 'permissão negada' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'justificativa obrigatória' using errcode = '22023';
  end if;
  select * into v_row from public.app_releases where id = p_id for update;
  if not found then
    raise exception 'versão não encontrada' using errcode = 'P0002';
  end if;
  if v_row.status <> 'draft' then
    raise exception 'só rascunho pode ser excluído' using errcode = '22023';
  end if;
  delete from public.app_releases where id = p_id;
  perform private.audit('release.delete', 'app_release', p_id::text, p_reason,
    jsonb_build_object('version', v_row.version, 'title', v_row.title));
end;
$$;
revoke execute on function public.delete_app_release_draft(uuid, text) from public, anon;
grant execute on function public.delete_app_release_draft(uuid, text) to authenticated;
