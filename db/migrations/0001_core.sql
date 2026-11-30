-- 0001_core: businesses, QR codes, jobs, files, approvals, history, audit. RLS on everything.
create extension if not exists pgcrypto;

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references auth.users(id) on delete cascade,
  code text not null unique default lower(substr(encode(gen_random_bytes(6),'hex'),1,8)),
  name text not null check (char_length(name) between 2 and 120),
  owner_name text,
  category text,
  location text,
  description text,
  welcome_message text,
  service_instructions text,
  logo_path text,
  paused boolean not null default false,
  status text not null default 'active' check (status in ('active','suspended')),
  created_at timestamptz not null default now()
);

create table public.qr_codes (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  created_at timestamptz not null default now(),
  regenerated_at timestamptz
);

create table public.print_jobs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  pickup_code text not null,
  access_token_hash text not null,
  status text not null default 'submitted' check (status in
    ('submitted','pending_approval','approved','rejected','queued','printing','printed','ready_for_pickup','failed','printer_offline','cancelled')),
  settings jsonb not null default '{}'::jsonb,
  estimated_sheets int,
  owner_note text,
  created_at timestamptz not null default now(),
  unique (business_id, pickup_code)
);
create index on public.print_jobs (business_id, status, created_at desc);

create table public.job_status_history (
  id bigserial primary key,
  job_id uuid not null references public.print_jobs(id) on delete cascade,
  status text not null,
  actor text not null,
  created_at timestamptz not null default now()
);

create table public.job_approvals (
  job_id uuid primary key references public.print_jobs(id) on delete cascade,
  owner_id uuid not null references auth.users(id),
  approved_settings jsonb not null,
  approved_at timestamptz not null default now()
);

create table public.uploaded_files (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.print_jobs(id) on delete cascade,
  position int not null default 0,
  original_name text,
  created_at timestamptz not null default now()
);

create table public.file_versions (
  id uuid primary key default gen_random_uuid(),
  file_id uuid not null references public.uploaded_files(id) on delete cascade,
  kind text not null check (kind in ('original','scanned','edited','final')),
  storage_path text not null,
  mime_type text,
  byte_size bigint,
  created_at timestamptz not null default now()
);

create table public.admin_audit_log (
  id bigserial primary key,
  admin_id uuid,
  action text not null,
  detail jsonb,
  created_at timestamptz not null default now()
);

alter table public.businesses enable row level security;
alter table public.qr_codes enable row level security;
alter table public.print_jobs enable row level security;
alter table public.job_status_history enable row level security;
alter table public.job_approvals enable row level security;
alter table public.uploaded_files enable row level security;
alter table public.file_versions enable row level security;
alter table public.admin_audit_log enable row level security;

-- Owners see and edit only their own business.
create policy biz_select on public.businesses for select to authenticated using (owner_id = auth.uid());
create policy biz_insert on public.businesses for insert to authenticated with check (owner_id = auth.uid());
create policy biz_update on public.businesses for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy qr_select on public.qr_codes for select to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));
create policy qr_insert on public.qr_codes for insert to authenticated
  with check (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));

-- Jobs: owner reads own business jobs. Customer access goes through the server only (no anon policies).
create policy jobs_select on public.print_jobs for select to authenticated
  using (exists (select 1 from public.businesses b where b.id = business_id and b.owner_id = auth.uid()));
create policy hist_select on public.job_status_history for select to authenticated
  using (exists (select 1 from public.print_jobs j join public.businesses b on b.id=j.business_id where j.id=job_id and b.owner_id=auth.uid()));
create policy appr_select on public.job_approvals for select to authenticated
  using (owner_id = auth.uid());
create policy files_select on public.uploaded_files for select to authenticated
  using (exists (select 1 from public.print_jobs j join public.businesses b on b.id=j.business_id where j.id=job_id and b.owner_id=auth.uid()));
create policy fv_select on public.file_versions for select to authenticated
  using (exists (select 1 from public.uploaded_files f join public.print_jobs j on j.id=f.job_id join public.businesses b on b.id=j.business_id where f.id=file_id and b.owner_id=auth.uid()));
-- admin_audit_log: no policies = no access from the browser; server only.
