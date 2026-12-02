import NewRequestAlerts from "./NewRequestAlerts";
import { supabaseServer } from "@/lib/supabase/server";
export const metadata = { robots: { index: false, follow: false } };
export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  let admin = false; let trialEnds: string | null = null;
  if (user) { const { data } = await supabase.from("profiles").select("is_admin,trial_ends_at").eq("id", user.id).maybeSingle(); admin = !!data?.is_admin; trialEnds = (data as any)?.trial_ends_at ?? null; }
  return (<div className="dash">
    <header className="dashbar"><a className="brand" href="/dashboard/jobs">Mchhapo</a>
      <nav><a href="/dashboard/jobs">Requests</a><a href="/dashboard/qr">QR code</a><a href="/dashboard/profile">Account</a>{admin && <a href="/dashboard/admin">Admin</a>}
      <form action="/auth/signout" method="post"><button className="ghost">Log out</button></form></nav></header>
    {user && <NewRequestAlerts />}
    {trialEnds && (() => { const d = Math.max(1, Math.ceil((new Date(trialEnds).getTime() - Date.now()) / 86400000)); return (<div className="panel" role="status" style={{ margin: "12px 24px", flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap", borderColor: "#f59e0b" }}>
      <b>Trial: {d} day{d === 1 ? "" : "s"} left</b><span className="muted">Ends on {new Date(trialEnds).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "long" })}. Like it? Email leafindia018@gmail.com before it ends to keep your shop.</span></div>); })()}
    <div className="dashbody">{children}</div></div>);
}
