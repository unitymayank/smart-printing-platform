"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
export default function CreateOwner() {
  const router = useRouter();
  const [email, setEmail] = useState(""); const [shop, setShop] = useState("");
  const [trial, setTrial] = useState(false); const [days, setDays] = useState("7");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const [made, setMade] = useState<{ email: string; link: string } | null>(null);
  const link = (t: string) => `${location.origin}/set-password?t=${t}`;
  async function go(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(""); setMade(null);
    const { data, error } = await supabaseBrowser().rpc("admin_create_owner", { p_email: email, p_business: shop, p_trial_days: trial ? Number(days) : null });
    setBusy(false);
    if (error) { setErr(error.message.includes("exists") ? "An account with this email already exists." : error.message.includes("bad email") ? "That email does not look right." : error.message.includes("bad days") ? "Trial days must be between 1 and 365." : error.message.includes("bad business") ? "Please enter the shop name." : "Could not create the account."); return; }
    const d = data as { email: string; token: string };
    setMade({ email: d.email, link: link(d.token) }); setEmail(""); setShop(""); router.refresh();
  }
  const text = made ? `Your Mchhapo account is ready. Open this link to verify your email and set your own password (valid for 7 days):\n${made.link}\nThen log in at ${location.origin}/login with ${made.email}.` : "";
  return (<div className="panel">
    <b>Create new account or trial account</b>
    <form onSubmit={go} className="form">
      <label>Shop owner email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label>Shop name<input required minLength={2} value={shop} onChange={(e) => setShop(e.target.value)} /></label>
      <label style={{ flexDirection: "row", gap: 8, alignItems: "center", display: "flex" }}><input type="checkbox" checked={trial} onChange={(e) => setTrial(e.target.checked)} style={{ width: "auto" }} /> Trial account (ends automatically)</label>
      {trial && <label>Trial days<input type="number" min={1} max={365} required value={days} onChange={(e) => setDays(e.target.value)} /></label>}
      <button className="pill" disabled={busy}>{busy ? "Creating..." : trial ? "Create trial account" : "Create account"}</button>
    </form>
    {err && <p className="err" role="alert">{err}</p>}
    {made && <div role="status">
      <p className="info">Account created for {made.email}. No password is created or sent: the owner sets their own from this one-time link.</p>
      <pre style={{ whiteSpace: "pre-wrap" }}>{text}</pre>
      <a className="pill" href={`mailto:${made.email}?subject=${encodeURIComponent("Your Mchhapo account")}&body=${encodeURIComponent(text)}`}>Send by email</a>{" "}
      <a className="pill" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text)}`}>Send on WhatsApp</a>{" "}
      <button type="button" className="pill" onClick={() => navigator.clipboard?.writeText(text)}>Copy</button>
    </div>}
  </div>);
}
