-- Private bucket for customer files (50 MB hard cap per file, set again in the app).
insert into storage.buckets (id, name, public, file_size_limit)
values ('print-files', 'print-files', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = 26214400;

-- Create a job + file rows for a shop. Called by the server with the public key. Returns the job id, pickup code and storage paths.
create or replace function public.create_print_job(p_code text, p_token_hash text, p_settings jsonb, p_files jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare b public.businesses; j public.print_jobs; f jsonb; fid uuid; i int := 0; pc text; paths jsonb := '[]'::jsonb; p text; tries int := 0;
begin
  select * into b from public.businesses where code = lower(p_code) and status = 'active' and paused = false;
  if not found then raise exception 'shop_unavailable'; end if;
  if jsonb_array_length(p_files) < 1 or jsonb_array_length(p_files) > 5 then raise exception 'bad_file_count'; end if;
  loop
    pc := lpad((floor(random()*1000000))::int::text, 6, '0'); tries := tries + 1;
    exit when not exists (select 1 from public.print_jobs where business_id = b.id and pickup_code = pc);
    if tries > 20 then raise exception 'no_code'; end if;
  end loop;
  insert into public.print_jobs (business_id, pickup_code, access_token_hash, status, settings)
    values (b.id, pc, p_token_hash, 'submitted', coalesce(p_settings,'{}'::jsonb)) returning * into j;
  insert into public.job_status_history (job_id, status, actor) values (j.id, 'submitted', 'customer');
  for f in select * from jsonb_array_elements(p_files) loop
    fid := gen_random_uuid();
    insert into public.uploaded_files (id, job_id, position, original_name) values (fid, j.id, i, left(f->>'name', 200));
    p := j.id::text || '/' || fid::text || '.' || (f->>'ext');
    insert into public.file_versions (file_id, kind, storage_path, mime_type, byte_size)
      values (fid, 'original', p, f->>'mime', (f->>'size')::bigint);
    paths := paths || to_jsonb(p); i := i + 1;
  end loop;
  return jsonb_build_object('job_id', j.id, 'pickup_code', pc, 'paths', paths);
end $$;
revoke all on function public.create_print_job(text,text,jsonb,jsonb) from public;
grant execute on function public.create_print_job(text,text,jsonb,jsonb) to anon, authenticated;

-- Customers may add a file only to a job created in the last 10 minutes, and only at a path the job registered.
create policy "customer upload to fresh job" on storage.objects for insert to anon, authenticated
with check (bucket_id = 'print-files' and exists (
  select 1 from public.file_versions v join public.uploaded_files f on f.id = v.file_id join public.print_jobs j on j.id = f.job_id
  where v.storage_path = storage.objects.name and j.created_at > now() - interval '10 minutes'));

-- Owners may read files that belong to their own business only.
create policy "owner reads own files" on storage.objects for select to authenticated
using (bucket_id = 'print-files' and exists (
  select 1 from public.file_versions v join public.uploaded_files f on f.id = v.file_id join public.print_jobs j on j.id = f.job_id join public.businesses b on b.id = j.business_id
  where v.storage_path = storage.objects.name and b.owner_id = auth.uid()));
