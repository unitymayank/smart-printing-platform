-- Customer status page: show only the status word plus an explicitly customer-visible message.
alter table public.print_jobs add column if not exists customer_note text;

-- Rate limit status lookups: 120 per shop per 10 minutes (stops code guessing, allows busy shops).
create table if not exists public.status_lookups (id bigserial primary key, shop text not null, created_at timestamptz not null default now());
alter table public.status_lookups enable row level security;

create or replace function public.get_job_status(p_shop text, p_pickup text) returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  delete from public.status_lookups where created_at < now() - interval '1 day';
  if (select count(*) from public.status_lookups where shop = lower(p_shop) and created_at > now() - interval '10 minutes') >= 120 then
    raise exception 'too many tries. Please wait a few minutes and try again.'; end if;
  insert into public.status_lookups(shop) values (lower(p_shop));
  select jsonb_build_object('status', j.status, 'note', j.customer_note) into r
    from public.print_jobs j join public.businesses b on b.id = j.business_id
   where b.code = lower(p_shop) and j.pickup_code = p_pickup limit 1;
  return r;
end $$;
revoke all on function public.get_job_status(text, text) from public, anon;
grant execute on function public.get_job_status(text, text) to anon, authenticated;

-- Owner note splits into two fields: private owner note + customer-visible message.
drop function if exists public.owner_set_job_status(uuid, text, text);
create or replace function public.owner_set_job_status(p_job uuid, p_status text, p_note text default null, p_customer_note text default null)
returns text language plpgsql security definer set search_path = public as $$
declare j public.print_jobs; b public.businesses;
begin
  select * into j from public.print_jobs where id = p_job;
  if not found then raise exception 'not found'; end if;
  select * into b from public.businesses where id = j.business_id and owner_id = auth.uid();
  if not found then raise exception 'not allowed'; end if;
  if not (
    (j.status in ('submitted','pending_approval') and p_status in ('approved','rejected')) or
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
  if p_status = 'approved' then
    insert into public.job_approvals(job_id, owner_id, approved_settings) values (p_job, auth.uid(), j.settings)
    on conflict (job_id) do update set approved_at = now(), approved_settings = excluded.approved_settings;
  end if;
  return p_status;
end $$;
revoke all on function public.owner_set_job_status(uuid, text, text, text) from public, anon;
grant execute on function public.owner_set_job_status(uuid, text, text, text) to authenticated;
