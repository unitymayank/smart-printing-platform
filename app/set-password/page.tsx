"use client";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
function Form() {
  const router = useRouter(); const token = useSearchParams().get("t") ?? "";
  const [pw, setPw] = useState(""); const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  async function go(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (pw.length < 8) return setErr("Password must be at least 8 characters.");
    if (pw !== again) return setErr("The two passwords are not the same.");
    setBusy(true);
    const supabase = supabaseBrowser();
    const { data: email, error } = await supabase.rpc("redeem_invite", { p_token: token, p_password: pw });
    if (error || !email) { setBusy(false); return setErr(error?.message.includes("invalid") ? "This link has expired or was already used. Ask the admin for a new one." : "Could not set the password. Please try again. (" + (error?.message ?? "no result") + ")"); }
    const r = await supabase.auth.signInWithPassword({ email: email as string, password: pw });
    if (r.error) { setBusy(false); return router.push("/login"); }
    router.push("/dashboard");
  }
  return (
    <main className="authwrap">
      <form className="authcard" onSubmit={go} noValidate>
        <h1 className="h2">Set your password</h1>
        <p className="muted">Your email is verified when you save. Choose a password to use for login.</p>
        {!token && <p className="err" role="alert">This link is not complete. Open the full link you received.</p>}
        <label>New password<input type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        <label>New password again<input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="pill" disabled={busy || !token}>{busy ? "Saving..." : "Save password and log in"}</button>
      </form>
    </main>);
}
export default function Page() { return <Suspense><Form /></Suspense>; }
