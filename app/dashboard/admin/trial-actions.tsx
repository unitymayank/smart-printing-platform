"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
export default function TrialActions({ email, ended }: { email: string; ended: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  async function run(d: number | null) {
    setBusy(true); setMsg("");
    const { error } = await supabaseBrowser().rpc("admin_set_trial", { p_email: email, p_days: d });
    setBusy(false);
    if (error) { setMsg("Could not update: " + error.message); return; }
    setMsg("Now a permanent account."); router.refresh();
  }
  return (<div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
    <button type="button" className="pill" disabled={busy} onClick={() => run(null)}>Make permanent</button>
    {msg && <span className="muted" role="status">{msg}</span>}
  </div>);
}
