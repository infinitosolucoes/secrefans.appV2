-- Reaproveita os interruptores do banco também nas escritas que chegam direto pela API.
update public.feature_flags
   set enabled = false
 where key in ('payments_enabled', 'wallets');

create function private.require_commerce_flag()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.feature_flags where key = tg_argv[0] and enabled
  ) then
    raise exception 'Recurso comercial indisponível' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke all on function private.require_commerce_flag() from public, anon, authenticated;

create trigger require_payments_for_order
  before insert on public.orders
  for each row execute function private.require_commerce_flag('payments_enabled');

create trigger require_payments_for_paid_post
  before insert or update of visibility, status on public.posts
  for each row when (new.visibility <> 'free' and new.status = 'published')
  execute function private.require_commerce_flag('payments_enabled');

create trigger require_payments_for_paid_message
  before insert or update of price_cents on public.messages
  for each row when (new.price_cents is not null)
  execute function private.require_commerce_flag('payments_enabled');

create trigger require_payments_for_paid_broadcast
  before insert or update of price_cents on public.message_broadcasts
  for each row when (new.price_cents is not null)
  execute function private.require_commerce_flag('payments_enabled');

create trigger require_payments_for_market_package
  before insert or update of status on public.packages
  for each row when (new.status = 'published')
  execute function private.require_commerce_flag('payments_enabled');

create trigger require_wallets_for_withdrawal
  before insert on public.withdrawals
  for each row execute function private.require_commerce_flag('wallets');

create function private.set_launch_dm_policy()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.feature_flags where key = 'payments_enabled' and enabled
  ) then
    new.dm_policy := 'everyone';
  end if;
  return new;
end;
$$;

revoke all on function private.set_launch_dm_policy() from public, anon, authenticated;

create trigger set_launch_dm_policy
  before insert or update of dm_policy on public.profiles
  for each row when (new.dm_policy = 'subscribers')
  execute function private.set_launch_dm_policy();
