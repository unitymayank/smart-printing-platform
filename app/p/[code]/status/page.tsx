import { createClient } from "@supabase/supabase-js";
const LABEL: Record<string, string> = { submitted: "Received. Waiting for the shop to review.", pending_approval: "Received. Waiting for the shop to review.", approved: "Approved by the shop.", rejected: "Rejected by the shop.", queued: "Approved and waiting to print.", printing: "Printing now.", printed: "Printed.", ready_for_pickup: "Ready for pickup.", failed: "There was a printing problem. Please ask the shop.", printer_offline: "Waiting for the shop's printer.", cancelled: "Cancelled." };
export default async function Status({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ pc?: string }> }) {
  const { code } = await params; const { pc } = await searchParams;
  let res: { status: string; note: string | null } | null = null;
  let lookErr: string | null = null;
  const valid = !!pc && /^\d{6}$/.test(pc) && /^[a-z0-9]{4,16}$/i.test(code);
  if (valid) {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    const { data, error } = await supabase.rpc("get_job_status", { p_shop: code, p_pickup: pc });
    if (error) lookErr = "Too many tries. Please wait a few minutes and try again."; else res = data ?? null;
  }
  return (<main className="authwrap"><div className="authcard">
    <h2>Check your request</h2>
    <form method="get" className="form"><label>Pickup code (6 digits)<input name="pc" defaultValue={pc ?? ""} inputMode="numeric" maxLength={6} pattern="\d{6}" required /></label><button className="pill">Check</button></form>
    {pc && !valid && <p className="err">Enter the 6-digit code.</p>}
    {lookErr && <p className="err">{lookErr}</p>}
    {valid && !lookErr && !res && <p className="err">No request found with that code for this shop.</p>}
    {res && <><p><b>{LABEL[res.status] ?? res.status}</b></p>{res.note && <p className="muted">Note from the shop: {res.note}</p>}</>}
  </div></main>);
}
