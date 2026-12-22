create table private.signup_captchas (
  signature text primary key,
  ticket uuid unique default gen_random_uuid(),
  email text not null,
  issued_at timestamptz not null default now()
);
revoke all on private.signup_captchas from public, anon, authenticated;
create function public.claim_signup_captcha(p_signature text, p_email text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare result uuid;
begin
  delete from private.signup_captchas where issued_at < now() - interval '15 minutes';
  insert into private.signup_captchas(signature,email) values (p_signature,lower(p_email))
  on conflict(signature) do nothing returning ticket into result;
  return result;
end $$;
revoke all on function public.claim_signup_captcha(text,text) from public,anon,authenticated;
grant execute on function public.claim_signup_captcha(text,text) to service_role;
