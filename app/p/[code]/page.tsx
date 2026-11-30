import { notFound } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
export const dynamic = "force-dynamic";
export default async function PublicShop({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (!/^[a-z0-9]{4,16}$/i.test(code)) notFound();
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  const { data } = await supabase.rpc("get_public_business", { p_code: code });
  const b = data?.[0];
  if (!b) notFound();
  return (<main className="authwrap"><div className="authcard">
    <span className="brand">{b.name}</span>
    {b.category && <p className="muted">{b.category}{b.location ? ` · ${b.location}` : ""}</p>}
    <h2>{b.welcome_message || "Send your files for printing"}</h2>
    {b.description && <p>{b.description}</p>}
    {b.service_instructions && <p className="muted">{b.service_instructions}</p>}
    {b.paused
      ? <p className="err">This shop is not taking requests right now.</p>
      : <p className="info">Uploading files opens in the next update. This page is live; nothing is uploaded or printed from it yet.</p>}
  </div></main>);
}
