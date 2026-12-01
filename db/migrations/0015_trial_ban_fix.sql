-- Use a far-future date, not infinity (the auth service cannot read infinity).
create or replace function public.expire_trials() returns int language plpgsql security definer set search_path = public, auth as $$
declare n int := 0; r record;
begin
  for r in select p.id from public.profiles p join auth.users u on u.id = p.id
           where p.trial_ends_at is not null and p.trial_ends_at <= now() and (u.banned_until is null or u.banned_until < '2998-01-01') loop
    update auth.users set banned_until = '2999-12-31 00:00:00+00' where id = r.id;
    delete from auth.refresh_tokens where user_id = r.id::text;
    delete from auth.sessions where user_id = r.id;
    update public.businesses set status = 'suspended' where owner_id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.expire_trials() from public, anon, authenticated;
