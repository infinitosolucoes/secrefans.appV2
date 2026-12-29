-- A conta continua sendo criada pelo fluxo normal. Só o e-mail verificado vincula o pré-cadastro.
create function private.link_verified_pre_registration()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email_confirmed_at is not null and new.email is not null then
    update public.pre_registrations
       set converted_user_id = new.id
     where lower(email) = lower(trim(new.email))
       and lgpd_consent
       and converted_user_id is null;
  end if;
  return new;
end;
$$;

revoke all on function private.link_verified_pre_registration() from public, anon, authenticated;

create trigger link_verified_pre_registration
  after insert or update of email_confirmed_at, email on auth.users
  for each row execute function private.link_verified_pre_registration();

create function public.import_lovable_pre_registrations(p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_imported integer;
begin
  insert into public.pre_registrations (
    name, email, whatsapp, profile_type, instagram, lgpd_consent, consented_at,
    source, created_at, imported_from, imported_at
  )
  select trim(r.name), lower(trim(r.email)), nullif(trim(r.whatsapp), ''), r.profile_type,
         nullif(trim(r.instagram), ''), r.lgpd_consent, r.consented_at,
         r.source, r.created_at, 'lovable:secretfans-reveal-soon', now()
    from jsonb_to_recordset(p_rows) as r(
      name text, email text, whatsapp text, profile_type text, instagram text,
      lgpd_consent boolean, consented_at timestamptz, source text, created_at timestamptz
    )
   where r.lgpd_consent is true
     and r.consented_at is not null
     and r.profile_type in ('fan', 'creator')
     and length(trim(r.name)) > 0
     and strpos(trim(r.email), '@') > 1
  on conflict (lower(email)) do nothing;
  get diagnostics v_imported = row_count;

  -- As contas confirmadas antes da importação também podem corresponder aos pré-cadastros.
  update public.pre_registrations as p
     set converted_user_id = u.id
    from auth.users as u
   where p.imported_from = 'lovable:secretfans-reveal-soon'
     and p.converted_user_id is null
     and p.lgpd_consent
     and u.email_confirmed_at is not null
     and lower(p.email) = lower(trim(u.email));

  return v_imported;
end;
$$;

revoke all on function public.import_lovable_pre_registrations(jsonb) from public, anon, authenticated;
grant execute on function public.import_lovable_pre_registrations(jsonb) to service_role;
