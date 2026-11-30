import { redirect } from "next/navigation";
import { getOrCreateBusiness } from "@/lib/business";
export default async function Jobs() {
  const { user, business, supabase } = await getOrCreateBusiness();
  if (!user || !business) redirect("/login");
  const { data: jobs } = await supabase.from("print_jobs")
    .select("id,pickup_code,status,settings,created_at,uploaded_files(id,original_name,file_versions(storage_path,byte_size))")
    .eq("business_id", business.id).order("created_at", { ascending: false }).limit(50);
  const rows = await Promise.all((jobs ?? []).map(async (j: any) => {
    const files = await Promise.all((j.uploaded_files ?? []).map(async (f: any) => {
      const path = f.file_versions?.[0]?.storage_path;
      const { data } = path ? await supabase.storage.from("print-files").createSignedUrl(path, 300) : { data: null };
      return { name: f.original_name, url: data?.signedUrl };
    }));
    return { ...j, files };
  }));
  return (<>
    <h1 className="h2">Requests</h1>
    {rows.length === 0 && <p className="muted">No requests yet. Share your QR code.</p>}
    {rows.map((j: any) => (<div className="panel" key={j.id}>
      <b>Code {j.pickup_code} · {j.status}</b>
      <span className="muted">{new Date(j.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} · {j.settings.customer_name || "No name"}</span>
      <span>{j.settings.copies} copies · {j.settings.color === "color" ? "Colour" : "B&W"} · {j.settings.sides === "double" ? "Both sides" : "Single side"} · {j.settings.paper}{j.settings.pages ? ` · pages ${j.settings.pages}` : ""}</span>
      {j.settings.note && <span className="muted">Note: {j.settings.note}</span>}
      {j.files.map((f: any, i: number) => <a key={i} href={f.url} target="_blank" rel="noreferrer">{f.name}</a>)}
    </div>))}
  </>);
}
