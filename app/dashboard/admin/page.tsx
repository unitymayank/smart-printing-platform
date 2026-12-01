import { redirect } from "next/navigation";
import CreateOwner from "./create-owner";
import { supabaseServer } from "@/lib/supabase/server";
type Row = { name: string; code: string; email: string | null; joined: string; jobs: number; new_jobs: number; printers: number; printer_last_seen: string | null };
export default async function Admin() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data, error } = await supabase.rpc("admin_overview");
  if (error) return (<><h1 className="h2">Admin</h1><p className="err">This page is only for the platform admin.</p></>);
  const rows = (data ?? []) as Row[];
  return (<>
    <h1 className="h2">Admin: all shops</h1>
    <p className="muted">Only the platform admin can open this page (checked in the database). Customer files and ID documents are never shown here.</p>
    <CreateOwner />
    {rows.map((r) => (<div className="panel" key={r.code}>
      <b>{r.name}</b>
      <span>Owner: {r.email ?? "unknown"}</span>
      <span className="muted">Shop code {r.code} · joined {new Date(r.joined).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</span>
      <span>{r.jobs} requests{r.new_jobs ? ` (${r.new_jobs} new)` : ""} · {r.printers ? `${r.printers} printer${r.printers > 1 ? "s" : ""} linked, last seen ${r.printer_last_seen ? new Date(r.printer_last_seen).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "never"}` : "no printer linked"}</span>
    </div>))}
  </>);
}
