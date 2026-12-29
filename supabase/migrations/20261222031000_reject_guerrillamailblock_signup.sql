create or replace function private.reject_guerrillamailblock_signup() returns trigger
language plpgsql set search_path = '' as $$
begin
  if lower(rtrim(split_part(new.email, '@', -1), '.')) = 'guerrillamailblock.com' then
    raise exception 'Disposable email is not allowed' using errcode = '23514';
  end if;
  return new;
end $$;

create trigger reject_guerrillamailblock_signup before insert on auth.users
for each row execute function private.reject_guerrillamailblock_signup();
