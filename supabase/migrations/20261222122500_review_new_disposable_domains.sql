create table private.domain_reviews (
  domain text primary key check (length(domain)<=253 and domain ~ '^[a-z0-9.-]+[.][a-z]{2,}$'),
  state text not null default 'pending' check(state in ('pending','block','ignore')),
  reviewed_by uuid, reviewed_at timestamptz
);
revoke all on private.domain_reviews from public,anon,authenticated;
create function public.sf_stage_domains(p_domains text[]) returns void
language plpgsql security definer set search_path='' as $$
begin
  if p_domains is null or cardinality(p_domains)>20000 then raise exception 'Invalid domain batch'; end if;
  delete from private.domain_reviews where state='pending' and not(domain=any(p_domains));
  insert into private.domain_reviews(domain) select unnest(p_domains) on conflict do nothing;
end $$;
create function public.sf_domain_blocked(p_domains text[]) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from private.domain_reviews where state='block' and domain=any(p_domains));
$$;
revoke all on function public.sf_stage_domains(text[]),public.sf_domain_blocked(text[]) from public,anon,authenticated;
grant execute on function public.sf_stage_domains(text[]),public.sf_domain_blocked(text[]) to service_role;

create function public.sf_pending_domains() returns table(domain text,total bigint)
language sql stable security definer set search_path='' as $$
  select d.domain,count(*) over() from private.domain_reviews d where d.state='pending'
    and public.is_mfa_session() and exists(select from public.user_roles where user_id=auth.uid() and role='super_admin')
    order by d.domain limit 50;
$$;
create function public.sf_review_domains(p_domains text[],p_state text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if not coalesce(public.is_mfa_session(),false) or not exists(select from public.user_roles where user_id=auth.uid() and role='super_admin')
    then raise exception 'Forbidden' using errcode='42501'; end if;
  if p_state not in ('ignore','block') or cardinality(p_domains)>50 then raise exception 'Invalid review'; end if;
  update private.domain_reviews set state=p_state,reviewed_by=auth.uid(),reviewed_at=now()
    where state='pending' and domain=any(p_domains);
end $$;
revoke all on function public.sf_pending_domains(),public.sf_review_domains(text[],text) from public,anon;
grant execute on function public.sf_pending_domains(),public.sf_review_domains(text[],text) to authenticated;
