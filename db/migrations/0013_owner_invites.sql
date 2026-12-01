-- Closed sign-up, part 2: the admin gets a one-time "set your password" link for the owner (works without any email service).
create table if not exists public.owner_invites (token_hash text primary key, user_id uuid not null references auth.users(id) on delete cascade, expires_at timestamptz not null, used boolean not null default false, created_at timestamptz not null default now());
alter table public.owner_invites enable row level security;
revoke all on public.owner_invites from anon, authenticated;

create or replace function public._new_invite(p_user uuid) returns text language plpgsql security definer set search_path = public, extensions as $$
declare t text := encode(gen_random_bytes(24), 'hex');
begin
  update public.owner_invites set used = true where user_id = p_user and not used;
  insert into public.owner_invites(token_hash, user_id, expires_at) values (encode(digest(t, 'sha256'), 'hex'), p_user, now() + interval '7 days');
  return t;
end $$;
revoke all on function public._new_invite(uuid) from public, anon, authenticated;

create or replace function public.admin_create_owner(p_email text, p_business text) returns jsonb
language plpgsql security definer set search_path = public, extensions, auth as $$
declare v_id uuid := gen_random_uuid(); v_email text := lower(trim(p_email));
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then raise exception 'not allowed'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad email'; end if;
  if length(trim(coalesce(p_business, ''))) < 2 then raise exception 'bad business'; end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then raise exception 'exists'; end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email, crypt(encode(gen_random_bytes(24), 'hex'), gen_salt('bf')), null,
    '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('business_name', left(trim(p_business), 120)), now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text, jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', false), 'email', now(), now(), now());
  return jsonb_build_object('email', v_email, 'token', public._new_invite(v_id));
end $$;
revoke all on function public.admin_create_owner(text, text) from public, anon;
grant execute on function public.admin_create_owner(text, text) to authenticated;

create or replace function public.admin_resend_invite(p_email text) returns jsonb
language plpgsql security definer set search_path = public, extensions, auth as $$
declare v_id uuid; v_email text := lower(trim(p_email));
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then raise exception 'not allowed'; end if;
  select id into v_id from auth.users where lower(email) = v_email;
  if v_id is null then raise exception 'unknown'; end if;
  return jsonb_build_object('email', v_email, 'token', public._new_invite(v_id));
end $$;
revoke all on function public.admin_resend_invite(text) from public, anon;
grant execute on function public.admin_resend_invite(text) to authenticated;

create or replace function public.redeem_invite(p_token text, p_password text) returns text
language plpgsql security definer set search_path = public, extensions, auth as $$
declare r public.owner_invites; v_email text;
begin
  if length(coalesce(p_password, '')) < 8 then raise exception 'short'; end if;
  select * into r from public.owner_invites where token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') and not used and expires_at > now() for update;
  if not found then raise exception 'invalid'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), email_confirmed_at = coalesce(email_confirmed_at, now()), updated_at = now() where id = r.user_id returning email into v_email;
  update auth.identities set identity_data = identity_data || '{"email_verified":true}'::jsonb where user_id = r.user_id;
  update public.owner_invites set used = true where token_hash = r.token_hash;
  return v_email;
end $$;
revoke all on function public.redeem_invite(text, text) from public;
grant execute on function public.redeem_invite(text, text) to anon, authenticated;
