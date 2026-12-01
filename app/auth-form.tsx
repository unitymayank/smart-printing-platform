"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [business, setBusiness] = useState("");
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "info"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (new URLSearchParams(location.search).get("e") === "trial") setMsg({ kind: "error", text: "Your trial has ended. Please contact the admin to make it a permanent account." }); }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg({ kind: "error", text: "Enter a valid email address." });
    if (password.length < 8) return setMsg({ kind: "error", text: "Password must be at least 8 characters." });
    if (mode === "signup" && business.trim().length < 2) return setMsg({ kind: "error", text: "Enter your business name." });
    setBusy(true);
    const supabase = supabaseBrowser();
    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email, password,
        options: { data: { business_name: business.trim() }, emailRedirectTo: `${location.origin}/dashboard` },
      });
      setBusy(false);
      if (error) return setMsg({ kind: "error", text: error.message });
      if (data.session) return router.push("/dashboard");
      setMsg({ kind: "info", text: "Check your email and click the link to confirm your account, then log in." });
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return setMsg({ kind: "error", text: /banned/i.test(error.message) ? "Your trial has ended. Please contact the admin to make it a permanent account." : error.message });
      router.push("/dashboard"); router.refresh();
    }
  }

  return (
    <main className="authwrap">
      <form className="authcard" onSubmit={submit} noValidate>
        <a href="/" className="brand">Mchhapo</a>
        <h2>{mode === "login" ? "Log in" : "Start your print shop"}</h2>
        {mode === "signup" && (<label>Business name<input value={business} onChange={(e) => setBusiness(e.target.value)} autoComplete="organization" /></label>)}
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        <label>Password
          <span className="pw"><input type={show ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} />
          <button type="button" className="ghost" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button></span>
        </label>
        {msg && <p role="alert" className={msg.kind === "error" ? "err" : "info"}>{msg.text}</p>}
        <button className="pill lg" disabled={busy}>{busy ? "Please wait..." : mode === "login" ? "Log in" : "Create account"}</button>
        <p className="alt">{mode === "login" ? <>No account?<a className="pill" href="mailto:leafindia018@gmail.com?subject=Mchhapo%20account%20request&body=Hi%2C%20I%20want%20a%20Mchhapo%20account%20for%20my%20print%20shop.%0A%0AShop%20name%3A%20%0AMy%20email%3A%20%0AI%20want%20a%20trial%20account%3A%20yes%20%2F%20no">Create new account</a><br />No email app? Write to leafindia018@gmail.com.<details className="more" style={{ textAlign: "left", marginTop: 12 }}><summary>How do I get an account?</summary><ol style={{ paddingLeft: 20, margin: 0 }}><li>Tap <b>Create new account</b>. An email opens. Add your shop name and send it.</li><li>The admin makes your account and sends you a link.</li><li>Open the link and choose your own password.</li><li>Log in here with your email and password.</li></ol></details></> : <>Already have an account? <a href="/login">Log in</a></>}</p>
      </form>
    </main>
  );
}
