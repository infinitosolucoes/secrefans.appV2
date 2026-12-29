-- Only new password signups from Auth. Existing accounts and invitations are untouched.
create function private.consume_signup_captcha() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update private.signup_captchas set ticket = null
    where ticket = nullif(new.raw_user_meta_data->>'signup_ticket','')::uuid
      and email = lower(new.email)
      and issued_at > now() - interval '2 minutes';
  if not found then
    raise exception 'Signup CAPTCHA required' using errcode = '23514';
  end if;
  new.raw_user_meta_data := new.raw_user_meta_data - 'signup_ticket';
  return new;
end $$;
revoke all on function private.consume_signup_captcha() from public, anon, authenticated;
create trigger consume_signup_captcha before insert on auth.users
for each row when (
  current_user = 'supabase_auth_admin'
  and new.email is not null and new.invited_at is null
  and new.email_confirmed_at is null and coalesce(new.encrypted_password,'') <> ''
  and new.raw_app_meta_data->>'provider' = 'email'
) execute function private.consume_signup_captcha();
