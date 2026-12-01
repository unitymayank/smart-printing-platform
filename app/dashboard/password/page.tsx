import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
async function change(formData: FormData) {
  "use server";
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const a = String(formData.get("password") ?? ""), b = String(formData.get("again") ?? "");
  if (a.length < 8) redirect("/dashboard/password?e=short");
  if (a !== b) redirect("/dashboard/password?e=match");
  const { error } = await supabase.auth.updateUser({ password: a });
  if (error) redirect("/dashboard/password?e=fail");
  redirect("/dashboard?pw=1");
}
export default async function Password({ searchParams }: { searchParams: Promise<{ e?: string; first?: string }> }) {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const sp = await searchParams;
  const must = sp.first === "1";
  const err = sp.e === "short" ? "Password must be at least 8 characters." : sp.e === "match" ? "The two passwords are not the same." : sp.e ? "Could not change the password. Please try again." : "";
  return (<>
    <h1 className="h2">{must ? "Set your password" : "Change password"}</h1>
    {must && <p className="info">Your email is verified. Choose a password to use for login.</p>}
    {err && <p className="err" role="alert">{err}</p>}
    <form action={change} className="panel form">
      <label>New password<input type="password" name="password" autoComplete="new-password" required minLength={8} /></label>
      <label>New password again<input type="password" name="again" autoComplete="new-password" required minLength={8} /></label>
      <button className="pill">Save password</button>
    </form></>);
}
