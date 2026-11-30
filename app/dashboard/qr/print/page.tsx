import { redirect } from "next/navigation";
import { getOrCreateBusiness, siteUrl } from "@/lib/business";
export default async function PrintQr() {
  const { user, business } = await getOrCreateBusiness();
  if (!user || !business) redirect("/login");
  return (<main className="printsheet">
    <h1>{business.name}</h1><p>Scan to send your files for printing</p>
    <img src="/api/qr?format=png&size=1400" alt="QR code" />
    <p className="mono">{siteUrl()}/p/{business.code}</p>
    <p className="noprint muted">Use your browser's Print option (A4, no margins needed).</p>
  </main>);
}
