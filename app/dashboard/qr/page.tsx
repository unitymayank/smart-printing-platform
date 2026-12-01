import { redirect } from "next/navigation";
import { getOrCreateBusiness, siteUrl } from "@/lib/business";
export default async function QrPage() {
  const { user, business } = await getOrCreateBusiness();
  if (!user || !business) redirect("/login");
  const link = `${siteUrl()}/p/${business.code}`;
  return (<>
    <h1 className="h2 noprint">Your QR code</h1>
    <div className="panel center qrsheet">
      <div className="printonly">
        <h1 className="h2">{business.name}</h1>
        <p>Scan to send your files for printing</p>
      </div>
      <img src="/api/qr?format=png&size=600" alt="QR code for your print shop" width={260} height={260} />
      <p className="mono">{link}</p>
      <div className="row noprint">
        <a className="pill" href="/api/qr?format=png&size=2000&download=1">Download PNG</a>
        <a className="pill" href="/api/qr?format=svg&download=1">Download SVG</a>
        <a className="pill" href="/dashboard/qr/print" target="_blank">Print-ready page</a>
      </div>
      <p className="muted noprint">This QR never changes when you edit your profile. The link stays the same.</p>
    </div></>);
}
