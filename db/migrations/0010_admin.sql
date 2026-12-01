-- Platform admin: profiles with an admin flag; only the flagged account can read the overview.
create table if not exists public.profiles (id uuid primary key references auth.users(id) on delete cascade, email text, is_admin boolean not null default false, created_at timestamptz not null default now());
alter table public.profiles enable row level security;
create policy self_read on public.profiles for select to authenticated using (id = auth.uid());
grant select on public.profiles to authenticated;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin insert into public.profiles(id, email) values (new.id, new.email) on conflict (id) do nothing; return new; end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
insert into public.profiles(id, email) select id, email from auth.users on conflict (id) do nothing;

-- Mayank's own account (owner of his shop) is the platform admin.
update public.profiles set is_admin = true where id = (select owner_id from public.businesses where code = '6975f851');

create or replace function public.admin_overview() returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then raise exception 'not allowed'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'name', b.name, 'code', b.code, 'email', p.email, 'joined', b.created_at,
      'jobs', (select count(*) from public.print_jobs j where j.business_id = b.id),
      'new_jobs', (select count(*) from public.print_jobs j where j.business_id = b.id and j.status in ('submitted','pending_approval')),
      'printers', (select count(*) from public.bridge_devices d where d.business_id = b.id),
      'printer_last_seen', (select max(d.last_seen) from public.bridge_devices d where d.business_id = b.id)
    ) order by b.created_at desc), '[]'::jsonb)
  from public.businesses b left join public.profiles p on p.id = b.owner_id);
end $$;
revoke all on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;
