import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
export default async function Dashboard() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  return (
    <main className="authwrap"><div className="authcard">
      <a href="/" className="brand">PrintDesk</a>
      <h2>Signed in</h2>
      <p>{user.email}</p>
      <p className="info">Dashboard comes in a later phase. Nothing here is a real stat yet.</p>
      <form action="/auth/signout" method="post"><button className="pill">Log out</button></form>
    </div></main>
  );
}
