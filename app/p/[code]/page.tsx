import { notFound } from "next/navigation";
import UploadForm from "./UploadForm";
import { createClient } from "@supabase/supabase-js";
export const dynamic = "force-dynamic";
export default async function PublicShop({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ e?: string }> }) {
  const { code } = await params;
  const { e } = await searchParams;
  const msgs: Record<string,string> = { nofile:"Please choose at least one file.", toomany:"Maximum 5 files.", type:"Only PDF, JPG, PNG or DOCX files are accepted.", size:"A file is larger than 20 MB.", shop:"This shop cannot take requests right now.", upload:"Upload failed. Please try again." };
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
      : <>{e && <p className="err">{msgs[e] ?? "Something went wrong."}</p>}<UploadForm code={code} /></>}
  </div></main>);
}
