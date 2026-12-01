-- Trial accounts: auto-block when the trial ends (server side). Data is kept, nothing is deleted automatically.
alter table public.profiles add column if not exists trial_ends_at timestamptz;

create or replace function public.expire_trials() returns int language plpgsql security definer set search_path = public, auth as $$
declare n int := 0; r record;
begin
  for r in select p.id from public.profiles p join auth.users u on u.id = p.id
           where p.trial_ends_at is not null and p.trial_ends_at <= now() and (u.banned_until is null or u.banned_until < now() + interval '100 years') loop
    update auth.users set banned_until = 'infinity' where id = r.id;
    delete from auth.refresh_tokens where user_id = r.id::text;
    delete from auth.sessions where user_id = r.id;
    update public.businesses set status = 'suspended' where owner_id = r.id;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.expire_trials() from public, anon, authenticated;

-- Called on every dashboard request: blocks an expired trial at once, without waiting for the minute timer.
create or replace function public.check_my_access() returns boolean language plpgsql security definer set search_path = public, auth as $$
begin
  if exists (select 1 from public.profiles where id = auth.uid() and trial_ends_at is not null and trial_ends_at <= now()) then
    perform public.expire_trials(); return false;
  end if;
  return true;
end $$;
revoke all on function public.check_my_access() from public, anon;
grant execute on function public.check_my_access() to authenticated;

create or replace function public.admin_create_owner(p_email text, p_business text, p_trial_days int default null) returns jsonb
language plpgsql security definer set search_path = public, extensions, auth as $$
declare v_id uuid := gen_random_uuid(); v_email text := lower(trim(p_email));
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then raise exception 'not allowed'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad email'; end if;
  if length(trim(coalesce(p_business, ''))) < 2 then raise exception 'bad business'; end if;
  if p_trial_days is not null and (p_trial_days < 1 or p_trial_days > 365) then raise exception 'bad days'; end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then raise exception 'exists'; end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email, crypt(encode(gen_random_bytes(24), 'hex'), gen_salt('bf')), null,
    '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('business_name', left(trim(p_business), 120)), now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text, jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', false), 'email', now(), now(), now());
  insert into public.profiles(id, email) values (v_id, v_email) on conflict (id) do nothing;
  if p_trial_days is not null then update public.profiles set trial_ends_at = now() + make_interval(days => p_trial_days) where id = v_id; end if;
  return jsonb_build_object('email', v_email, 'token', public._new_invite(v_id));
end $$;
revoke all on function public.admin_create_owner(text, text, int) from public, anon;
grant execute on function public.admin_create_owner(text, text, int) to authenticated;
drop function if exists public.admin_create_owner(text, text);

-- Extend a trial by N days (from today if it already ended, which also unblocks the account), or convert it to a normal account (p_days null).
create or replace function public.admin_set_trial(p_email text, p_days int) returns void
language plpgsql security definer set search_path = public, auth as $$
declare v_id uuid; v_end timestamptz;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then raise exception 'not allowed'; end if;
  select id into v_id from auth.users where lower(email) = lower(trim(p_email));
  if v_id is null then raise exception 'unknown'; end if;
  if p_days is null then
    update public.profiles set trial_ends_at = null where id = v_id;
  else
    if p_days < 1 or p_days > 365 then raise exception 'bad days'; end if;
    select greatest(coalesce(trial_ends_at, now()), now()) into v_end from public.profiles where id = v_id;
    update public.profiles set trial_ends_at = v_end + make_interval(days => p_days) where id = v_id;
  end if;
  update auth.users set banned_until = null where id = v_id;
  update public.businesses set status = 'active' where owner_id = v_id;
end $$;
revoke all on function public.admin_set_trial(text, int) from public, anon;
grant execute on function public.admin_set_trial(text, int) to authenticated;

create or replace function public.admin_overview() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then raise exception 'not allowed'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'name', b.name, 'code', b.code, 'email', p.email, 'joined', b.created_at, 'trial_ends', p.trial_ends_at,
      'jobs', (select count(*) from public.print_jobs j where j.business_id = b.id),
      'new_jobs', (select count(*) from public.print_jobs j where j.business_id = b.id and j.status in ('submitted','pending_approval')),
      'printers', (select count(*) from public.bridge_devices d where d.business_id = b.id),
      'printer_last_seen', (select max(d.last_seen) from public.bridge_devices d where d.business_id = b.id)
    ) order by b.created_at desc), '[]'::jsonb)
  from public.businesses b left join public.profiles p on p.id = b.owner_id);
end $$;

create extension if not exists pg_cron;
select cron.unschedule('expire-trials') where exists (select 1 from cron.job where jobname = 'expire-trials');
select cron.schedule('expire-trials', '* * * * *', 'select public.expire_trials()');
notify pgrst, 'reload schema';
