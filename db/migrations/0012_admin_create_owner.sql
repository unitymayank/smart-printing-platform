-- Closed sign-up: only the platform admin can create shop-owner accounts (free, no email service needed).
create extension if not exists pgcrypto with schema extensions;
create or replace function public.admin_create_owner(p_email text, p_business text) returns jsonb
language plpgsql security definer set search_path = public, extensions, auth as $$
declare v_id uuid := gen_random_uuid(); v_pw text; v_email text := lower(trim(p_email));
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then raise exception 'not allowed'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad email'; end if;
  if length(trim(coalesce(p_business, ''))) < 2 then raise exception 'bad business'; end if;
  if exists (select 1 from auth.users where lower(email) = v_email) then raise exception 'exists'; end if;
  v_pw := encode(gen_random_bytes(24), 'hex'); -- throwaway: the owner sets their own password from the emailed link
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email, crypt(v_pw, gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('business_name', left(trim(p_business), 120)), now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text, jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true), 'email', now(), now(), now());
  return jsonb_build_object('email', v_email);
end $$;
revoke all on function public.admin_create_owner(text, text) from public, anon;
grant execute on function public.admin_create_owner(text, text) to authenticated;
