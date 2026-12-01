import NewRequestAlerts from "./NewRequestAlerts";
import { supabaseServer } from "@/lib/supabase/server";
export const metadata = { robots: { index: false, follow: false } };
export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  let admin = false;
  if (user) { const { data } = await supabase.from("profiles").select("is_admin").eq("id", user.id).maybeSingle(); admin = !!data?.is_admin; }
  return (<div className="dash">
    <header className="dashbar"><a className="brand" href="/dashboard">Mchhapo</a>
      <nav><a href="/dashboard">Overview</a><a href="/dashboard/profile">Profile</a><a href="/dashboard/jobs">Requests</a><a href="/dashboard/qr">QR code</a><a href="/dashboard/password">Password</a>{admin && <a href="/dashboard/admin">Admin</a>}
      <form action="/auth/signout" method="post"><button className="ghost">Log out</button></form></nav></header>
    {user && <NewRequestAlerts />}
    <div className="dashbody">{children}</div></div>);
}
