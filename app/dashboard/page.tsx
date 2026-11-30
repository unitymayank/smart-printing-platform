import { redirect } from "next/navigation";
import { getOrCreateBusiness, siteUrl } from "@/lib/business";
export default async function Dashboard() {
  const { user, business } = await getOrCreateBusiness();
  if (!user) redirect("/login");
  return (<>
    <h1 className="h2">{business?.name}</h1>
    <p className="muted">Signed in as {user.email}</p>
    <div className="panel"><b>Your customer link</b><p className="mono">{siteUrl()}/p/{business?.code}</p>
      <a className="pill" href="/dashboard/qr">Get your QR code</a></div>
    <p className="muted">Print requests will appear here once customers can upload files (a later phase). No stats are shown until there is real data.</p>
  </>);
}
