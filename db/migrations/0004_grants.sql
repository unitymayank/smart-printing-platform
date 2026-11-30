-- Fix: signed-in owners got "permission denied" on businesses, so the QR page found no business and bounced to login.
grant usage on schema public to authenticated;
grant select, insert, update on public.businesses to authenticated;
grant select, insert on public.qr_codes to authenticated;
grant select on public.print_jobs, public.job_status_history, public.job_approvals, public.uploaded_files, public.file_versions to authenticated;
