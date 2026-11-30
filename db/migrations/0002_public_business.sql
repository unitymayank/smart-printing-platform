-- Public, read-only view of a business for the customer page. Returns only safe fields. Never returns owner_id.
create or replace function public.get_public_business(p_code text)
returns table (code text, name text, category text, location text, description text, welcome_message text, service_instructions text, paused boolean)
language sql security definer set search_path = public as $$
  select b.code, b.name, b.category, b.location, b.description, b.welcome_message, b.service_instructions, b.paused
  from public.businesses b where b.code = lower(p_code) and b.status = 'active' limit 1;
$$;
revoke all on function public.get_public_business(text) from public;
grant execute on function public.get_public_business(text) to anon, authenticated;
