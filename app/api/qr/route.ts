import QRCode from "qrcode";
import { getOrCreateBusiness, siteUrl } from "@/lib/business";
// Owner-only QR download. ?format=png|svg&size=px. The QR encodes only the public business link.
export async function GET(req: Request) {
  const { user, business } = await getOrCreateBusiness();
  if (!user || !business) return new Response("Unauthorized", { status: 401 });
  const u = new URL(req.url);
  const format = u.searchParams.get("format") === "svg" ? "svg" : "png";
  const size = Math.min(2000, Math.max(200, Number(u.searchParams.get("size") ?? 1000)));
  const link = `${siteUrl()}/p/${business.code}`;
  const dl: Record<string,string> = u.searchParams.get("download") ? { "Content-Disposition": `attachment; filename="qr-${business.code}.${format}"` } : {};
  if (format === "svg") {
    const svg = await QRCode.toString(link, { type: "svg", errorCorrectionLevel: "H", margin: 2 });
    return new Response(svg, { headers: { "Content-Type": "image/svg+xml", ...dl } });
  }
  const buf = await QRCode.toBuffer(link, { errorCorrectionLevel: "H", margin: 2, width: size });
  return new Response(new Uint8Array(buf), { headers: { "Content-Type": "image/png", ...dl } });
}
