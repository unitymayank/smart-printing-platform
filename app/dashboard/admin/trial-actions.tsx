"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
export default function TrialActions({ email, ended }: { email: string; ended: boolean }) {
  const router = useRouter();
  const [days, setDays] = useState("7"); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  async function run(d: number | null) {
    setBusy(true); setMsg("");
    const { error } = await supabaseBrowser().rpc("admin_set_trial", { p_email: email, p_days: d });
    setBusy(false);
    if (error) { setMsg("Could not update: " + error.message); return; }
    setMsg(d === null ? "Now a full account." : `Extended by ${d} days.`); router.refresh();
  }
  return (<div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
    <input type="number" min={1} max={365} value={days} onChange={(e) => setDays(e.target.value)} style={{ width: 70 }} aria-label="Days" />
    <button type="button" className="pill" disabled={busy} onClick={() => run(Number(days))}>{ended ? "Reopen for days" : "Extend by days"}</button>
    <button type="button" className="pill" disabled={busy} onClick={() => run(null)}>Make full account</button>
    {msg && <span className="muted" role="status">{msg}</span>}
  </div>);
}
