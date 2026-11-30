import { redirect } from "next/navigation";
import { getOrCreateBusiness } from "@/lib/business";
import { setJobStatus, deleteJob } from "./actions";
const LABEL: Record<string,string> = { submitted:"New", pending_approval:"New", approved:"Approved", rejected:"Rejected", queued:"Waiting to print", printing:"Printing", printed:"Printed", ready_for_pickup:"Ready for pickup", failed:"Failed", printer_offline:"Printer offline", cancelled:"Cancelled" };
const NEXT: Record<string,[string,string][]> = { submitted:[["approved","Approve"],["rejected","Reject"]], pending_approval:[["approved","Approve"],["rejected","Reject"]], approved:[["queued","Send to print queue"],["rejected","Reject"]], queued:[["printed","Mark printed"],["cancelled","Cancel"]], printing:[["printed","Mark printed"]], printed:[["ready_for_pickup","Ready for pickup"]], failed:[["queued","Retry"],["cancelled","Cancel"]], printer_offline:[["queued","Retry"],["cancelled","Cancel"]] };
export default async function Jobs() {
  const { user, business, supabase } = await getOrCreateBusiness();
  if (!user || !business) redirect("/login");
  const { data: jobs } = await supabase.from("print_jobs")
    .select("id,pickup_code,status,owner_note,settings,created_at,uploaded_files(id,original_name,file_versions(storage_path,byte_size))")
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
      <b>Code {j.pickup_code} · {LABEL[j.status] ?? j.status}</b>
      <span className="muted">{new Date(j.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} · {j.settings.customer_name || "No name"}</span>
      <span>{j.settings.copies} copies · {j.settings.color === "color" ? "Colour" : "B&W"} · {j.settings.sides === "double" ? "Both sides" : "Single side"} · {j.settings.paper}{j.settings.pages ? ` · pages ${j.settings.pages}` : ""}</span>
      {j.settings.id_mode && <span><b>ID card:</b> {j.settings.id_mode === "duplex" ? "front and back on the two sides of one A4 sheet (print double-sided)" : "front and back on the same side of one A4 page"}</span>}
      {j.settings.note && <span className="muted">Note: {j.settings.note}</span>}
      {j.files.map((f: any, i: number) => <a key={i} href={f.url} target="_blank" rel="noreferrer">{f.name}</a>)}
    <form action={setJobStatus} className="row">
        <input type="hidden" name="id" value={j.id} />
        <input name="note" placeholder="Note to customer (optional)" maxLength={500} />
        {(NEXT[j.status] ?? []).map(([v, t]) => <button key={v} name="status" value={v} className="pill">{t}</button>)}
      </form>
      <form action={deleteJob}><input type="hidden" name="id" value={j.id} /><button className="ghost">Delete request and files</button></form>
      {j.owner_note && <span className="muted">Your note: {j.owner_note}</span>}
    </div>))}
  </>);
}
