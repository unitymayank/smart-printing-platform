import { redirect } from "next/navigation";
import { getOrCreateBusiness } from "@/lib/business";
import { makeCode } from "./actions";
export default async function Printer({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams;
  const { user, business, supabase } = await getOrCreateBusiness();
  if (!user || !business) redirect("/login");
  const { data: devices } = await supabase.from("bridge_devices").select("id,name,last_seen").eq("business_id", business.id);
  const online = (t: string | null) => !!t && Date.now() - new Date(t).getTime() < 30000;
  return (<>
    <h1 className="h2">Connect my printer</h1>
    <div className="panel">
      <b>1. Install Python (free, one time)</b>
      <span className="muted">Get it from python.org/downloads on the computer that is connected to your printer. Any printer that already prints from that computer will work.</span>
      <b>2. Download the helper</b>
      <a className="pill" href="/api/bridge-download">Download printdesk_bridge.py</a>
      <b>3. Get a pairing code</b>
      <form action={makeCode}><button className="pill">Show pairing code</button></form>
      {code && <p className="mono" style={{ fontSize: 32 }}>{code}<span className="muted" style={{ fontSize: 14 }}> &nbsp;valid for 10 minutes</span></p>}
      <b>4. Run it</b>
      <span className="muted">Double-click the file (or run: python printdesk_bridge.py). Type the code, pick your printer, and say y to print a test page. Keep that window open while you work.</span>
    </div>
    <div className="panel"><b>Connected computers</b>
      {(devices ?? []).length === 0 && <span className="muted">None yet.</span>}
      {(devices ?? []).map((d: any) => <span key={d.id}>{d.name} · {online(d.last_seen) ? "Online" : "Offline"}</span>)}
    </div></>);
}
