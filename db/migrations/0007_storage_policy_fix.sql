-- Fix: anon could not run the subquery inside the storage policies (no table access), so uploads failed.
-- Policies now call small helper functions that run as the database.
create or replace function public.path_open_for_upload(p text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.file_versions v join public.uploaded_files f on f.id = v.file_id join public.print_jobs j on j.id = f.job_id
    where v.storage_path = p and j.created_at > now() - interval '10 minutes') $$;
create or replace function public.path_open_for_bridge(p text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.file_versions v join public.uploaded_files f on f.id = v.file_id join public.print_jobs j on j.id = f.job_id
    where v.storage_path = p and j.status = 'printing') $$;
grant execute on function public.path_open_for_upload(text), public.path_open_for_bridge(text) to anon, authenticated;
drop policy if exists "customer upload to fresh job" on storage.objects;
create policy "customer upload to fresh job" on storage.objects for insert to anon, authenticated with check (bucket_id = 'print-files' and public.path_open_for_upload(name));
drop policy if exists "bridge reads printing files" on storage.objects;
create policy "bridge reads printing files" on storage.objects for select to anon using (bucket_id = 'print-files' and public.path_open_for_bridge(name));
