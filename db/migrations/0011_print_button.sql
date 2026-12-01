-- One-tap "Print": a new request can go straight to the print queue (approve + queue in one step).
create or replace function public.owner_set_job_status(p_job uuid, p_status text, p_note text default null, p_customer_note text default null)
returns text language plpgsql security definer set search_path = public as $$
declare j public.print_jobs; b public.businesses;
begin
  select * into j from public.print_jobs where id = p_job;
  if not found then raise exception 'not found'; end if;
  select * into b from public.businesses where id = j.business_id and owner_id = auth.uid();
  if not found then raise exception 'not allowed'; end if;
  if not (
    (j.status in ('submitted','pending_approval') and p_status in ('approved','rejected','queued')) or
    (j.status = 'approved' and p_status in ('queued','rejected')) or
    (j.status in ('queued','printing') and p_status in ('printed','failed','cancelled')) or
    (j.status = 'printed' and p_status = 'ready_for_pickup') or
    (j.status in ('failed','printer_offline') and p_status in ('queued','cancelled'))
  ) then raise exception 'invalid change from % to %', j.status, p_status; end if;
  update public.print_jobs set status = p_status,
    owner_note = coalesce(left(p_note,500), owner_note),
    customer_note = coalesce(left(p_customer_note,500), customer_note)
  where id = p_job;
  insert into public.job_status_history(job_id, status, actor) values (p_job, p_status, 'owner');
  if p_status in ('approved','queued') then
    insert into public.job_approvals(job_id, owner_id, approved_settings) values (p_job, auth.uid(), j.settings)
    on conflict (job_id) do update set approved_at = now(), approved_settings = excluded.approved_settings;
  end if;
  return p_status;
end $$;
revoke all on function public.owner_set_job_status(uuid, text, text, text) from public, anon;
grant execute on function public.owner_set_job_status(uuid, text, text, text) to authenticated;
