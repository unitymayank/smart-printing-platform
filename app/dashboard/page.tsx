import { redirect } from "next/navigation";
import { getOrCreateBusiness, siteUrl } from "@/lib/business";

const LABEL: Record<string, string> = { submitted: "New", pending_approval: "New", approved: "Approved", rejected: "Rejected", queued: "Waiting to print", printing: "Printing", printed: "Printed", ready_for_pickup: "Ready for pickup", failed: "Failed", printer_offline: "Printer offline", cancelled: "Cancelled" };
const DONE = new Set(["printed", "ready_for_pickup"]);
const NOT_PRINTED = new Set(["rejected", "cancelled", "failed"]);
const istDate = (d: Date) => new Date(d.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { user, business, supabase } = await getOrCreateBusiness();
  if (!user) redirect("/login");
  if (business) redirect("/dashboard/jobs");
  const today = istDate(new Date());
  const sp = await searchParams;
  const picked = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) && sp.date <= today ? sp.date : today;
  const isToday = picked === today;
  const start = new Date(`${picked}T00:00:00+05:30`);
  const end = new Date(start.getTime() + 24 * 3600 * 1000);
  const { data: jobs } = business ? await supabase.from("print_jobs")
    .select("id,pickup_code,status,settings,created_at")
    .eq("business_id", business.id).gte("created_at", start.toISOString()).lt("created_at", end.toISOString())
    .order("created_at", { ascending: false }).limit(500) : { data: [] };
  const rows = (jobs ?? []) as any[];
  const copies = (j: any) => Math.max(1, Number(j.settings?.copies) || 1);
  const printed = rows.filter((j) => DONE.has(j.status));
  const waiting = rows.filter((j) => !DONE.has(j.status) && !NOT_PRINTED.has(j.status));
  const dropped = rows.filter((j) => NOT_PRINTED.has(j.status));
  const sum = (xs: any[]) => xs.reduce((n, j) => n + copies(j), 0);
  const colour = sum(printed.filter((j) => j.settings?.color === "color"));
  const bw = sum(printed) - colour;
  const pretty = new Date(`${picked}T12:00:00+05:30`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
  const stat = (n: number | string, label: string) => (<div className="panel" style={{ minWidth: 130, flex: "1 1 130px" }}><b style={{ fontSize: "1.8rem" }}>{n}</b><span className="muted">{label}</span></div>);
  return (<>
    <h1 className="h2">{business?.name}</h1>
    <p className="muted">Signed in as {user.email}</p>
    <div className="panel"><b>Your customer link</b><p className="mono">{siteUrl()}/p/{business?.code}</p>
      <a className="pill" href="/dashboard/qr">Get your QR code</a></div>

    <h2 className="h2">{isToday ? "Today" : "Daily summary"}</h2>
    <form method="get" className="row" style={{ alignItems: "flex-end", flexWrap: "wrap" }}>
      <label>Pick a day<input type="date" name="date" defaultValue={picked} max={today} /></label>
      <button className="pill">Show</button>
      {!isToday && <a className="pill" href="/dashboard">Back to today</a>}
    </form>
    <p className="muted">{pretty}</p>
    <div className="row" style={{ flexWrap: "wrap", alignItems: "stretch" }}>
      {stat(rows.length, "Requests received")}
      {stat(printed.length, "Printed")}
      {stat(sum(printed), "Copies printed")}
      {stat(waiting.length, "Still waiting")}
      {stat(dropped.length, "Rejected or cancelled")}
    </div>
    {printed.length > 0 && <p className="muted">Copies printed: {bw} black and white, {colour} colour.</p>}
    {rows.length === 0
      ? <p className="muted">No requests on this day.</p>
      : rows.map((j) => (<div className="panel" key={j.id}>
        <b>Code {j.pickup_code} · {LABEL[j.status] ?? j.status}</b>
        <span className="muted">{new Date(j.created_at).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" })} · {j.settings?.customer_name || "No name"}</span>
        <span>{copies(j)} {copies(j) === 1 ? "copy" : "copies"} · {j.settings?.color === "color" ? "Colour" : "B&W"} · {j.settings?.sides === "double" ? "Both sides" : "Single side"} · {j.settings?.paper}{j.settings?.id_mode ? " · ID card" : ""}</span>
      </div>))}
    <p className="muted">Counted by the day the request came in (India time). Open Requests to print or manage a job.</p>
  </>);
}
