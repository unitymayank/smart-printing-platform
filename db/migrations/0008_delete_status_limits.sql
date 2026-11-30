-- 1. Owner deletes a request. Storage files are removed by the app first (with the owner's login), then this removes the rows.
create policy "owner deletes own files" on storage.objects for delete to authenticated
using (bucket_id = 'print-files' and exists (
  select 1 from public.file_versions v join public.uploaded_files f on f.id = v.file_id join public.print_jobs j on j.id = f.job_id join public.businesses b on b.id = j.business_id
  where v.storage_path = storage.objects.name and b.owner_id = auth.uid()));
create or replace function public.owner_delete_job(p_job uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.print_jobs j join public.businesses b on b.id = j.business_id where j.id = p_job and b.owner_id = auth.uid()) then raise exception 'not allowed'; end if;
  delete from public.print_jobs where id = p_job;
end $$;
revoke all on function public.owner_delete_job(uuid) from public, anon;
grant execute on function public.owner_delete_job(uuid) to authenticated;

-- 2. Pairing code attempt limit: 10 wrong tries per 10 minutes, then blocked until they age out.
create table public.bridge_attempts (id bigserial primary key, created_at timestamptz not null default now());
alter table public.bridge_attempts enable row level security;
create or replace function public.bridge_pair(p_code text, p_name text, p_token text) returns text language plpgsql security definer set search_path = public, extensions as $$
declare pr public.bridge_pairings; bn text;
begin
  delete from public.bridge_attempts where created_at < now() - interval '1 day';
  if (select count(*) from public.bridge_attempts where created_at > now() - interval '10 minutes') >= 10 then raise exception 'too_many_attempts'; end if;
  if length(coalesce(p_token,'')) < 32 then raise exception 'bad token'; end if;
  select * into pr from public.bridge_pairings where code = p_code and expires_at > now();
  if not found then insert into public.bridge_attempts default values; return null; end if;
  delete from public.bridge_pairings where code = p_code;
  insert into public.bridge_devices(business_id, name, token_hash, last_seen)
    values (pr.business_id, left(coalesce(p_name,'Shop computer'),80), encode(digest(p_token,'sha256'),'hex'), now());
  select name into bn from public.businesses where id = pr.business_id;
  return bn;
end $$;

-- 3. Customer status lookup: status word and owner note only.
create or replace function public.get_job_status(p_shop text, p_pickup text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('status', j.status, 'note', j.owner_note) from public.print_jobs j join public.businesses b on b.id = j.business_id
  where b.code = lower(p_shop) and j.pickup_code = p_pickup limit 1 $$;
grant execute on function public.get_job_status(text, text) to anon, authenticated;
