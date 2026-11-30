-- Print bridge: pairing codes, paired devices, and the calls the bridge program makes.
create table public.bridge_pairings (code text primary key, business_id uuid not null references public.businesses(id) on delete cascade, expires_at timestamptz not null);
create table public.bridge_devices (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null, token_hash text not null unique, last_seen timestamptz, created_at timestamptz not null default now());
alter table public.bridge_pairings enable row level security;
alter table public.bridge_devices enable row level security;
create policy dev_select on public.bridge_devices for select to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));
grant select on public.bridge_devices to authenticated;

create or replace function public.owner_create_pairing_code() returns text language plpgsql security definer set search_path = public as $$
declare b public.businesses; c text;
begin
  select * into b from public.businesses where owner_id = auth.uid();
  if not found then raise exception 'no business'; end if;
  delete from public.bridge_pairings where business_id = b.id or expires_at < now();
  c := lpad((floor(random()*100000000))::int::text, 8, '0');
  insert into public.bridge_pairings values (c, b.id, now() + interval '10 minutes');
  return c;
end $$;
revoke all on function public.owner_create_pairing_code() from public, anon;
grant execute on function public.owner_create_pairing_code() to authenticated;

create or replace function public.bridge_pair(p_code text, p_name text, p_token text) returns text language plpgsql security definer set search_path = public, extensions as $$
declare pr public.bridge_pairings; bn text;
begin
  if length(coalesce(p_token,'')) < 32 then raise exception 'bad token'; end if;
  select * into pr from public.bridge_pairings where code = p_code and expires_at > now();
  if not found then raise exception 'invalid_or_expired_code'; end if;
  delete from public.bridge_pairings where code = p_code;
  insert into public.bridge_devices(business_id, name, token_hash, last_seen)
    values (pr.business_id, left(coalesce(p_name,'Shop computer'),80), encode(digest(p_token,'sha256'),'hex'), now());
  select name into bn from public.businesses where id = pr.business_id;
  return bn;
end $$;
grant execute on function public.bridge_pair(text,text,text) to anon, authenticated;

create or replace function public.bridge_next_job(p_token text) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare d public.bridge_devices; j public.print_jobs; files jsonb;
begin
  select * into d from public.bridge_devices where token_hash = encode(digest(p_token,'sha256'),'hex');
  if not found then raise exception 'unknown_device'; end if;
  update public.bridge_devices set last_seen = now() where id = d.id;
  select * into j from public.print_jobs where business_id = d.business_id and status = 'queued' order by created_at limit 1 for update skip locked;
  if not found then return null; end if;
  update public.print_jobs set status = 'printing' where id = j.id;
  insert into public.job_status_history(job_id, status, actor) values (j.id, 'printing', 'bridge');
  select coalesce(jsonb_agg(jsonb_build_object('name', f.original_name, 'path', v.storage_path, 'mime', v.mime_type) order by f.position), '[]'::jsonb)
    into files from public.uploaded_files f join public.file_versions v on v.file_id = f.id where f.job_id = j.id;
  return jsonb_build_object('job_id', j.id, 'pickup_code', j.pickup_code, 'settings', j.settings, 'files', files);
end $$;
grant execute on function public.bridge_next_job(text) to anon, authenticated;

create or replace function public.bridge_finish_job(p_token text, p_job uuid, p_ok boolean, p_msg text default null) returns void language plpgsql security definer set search_path = public, extensions as $$
declare d public.bridge_devices; s text;
begin
  select * into d from public.bridge_devices where token_hash = encode(digest(p_token,'sha256'),'hex');
  if not found then raise exception 'unknown_device'; end if;
  s := case when p_ok then 'printed' else 'failed' end;
  update public.print_jobs set status = s, owner_note = case when p_ok then owner_note else left(coalesce(p_msg,'Print failed'),500) end
    where id = p_job and business_id = d.business_id and status = 'printing';
  if found then insert into public.job_status_history(job_id, status, actor) values (p_job, s, 'bridge'); end if;
end $$;
grant execute on function public.bridge_finish_job(text,uuid,boolean,text) to anon, authenticated;

-- The bridge may read a file only while its job is being printed.
create policy "bridge reads printing files" on storage.objects for select to anon
using (bucket_id = 'print-files' and exists (
  select 1 from public.file_versions v join public.uploaded_files f on f.id = v.file_id join public.print_jobs j on j.id = f.job_id
  where v.storage_path = storage.objects.name and j.status = 'printing'));
