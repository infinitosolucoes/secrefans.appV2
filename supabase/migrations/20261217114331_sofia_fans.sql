-- creator_id is the existing owner key for both fans and creators.
create or replace function private.sofia_creator(p_creator uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p join public.user_roles r on r.user_id = p.id
    where p.id = p_creator and p.status = 'active' and r.role in ('creator', 'fan')
  );
$$;
revoke all on function private.sofia_creator(uuid) from public;
