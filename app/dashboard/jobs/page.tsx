import { redirect } from "next/navigation";
import { getOrCreateBusiness, siteUrl } from "@/lib/business";
import JobControls from "./JobControls";
import ShopToggle from "./ShopToggle";
const LABEL: Record<string,string> = { submitted:"New", pending_approval:"New", approved:"Approved", rejected:"Rejected", queued:"Waiting to print", printing:"Printing", printed:"Printed", ready_for_pickup:"Ready for pickup", failed:"Failed", printer_offline:"Printer offline", cancelled:"Cancelled" };
const NEXT: Record<string,[string,string][]> = { submitted:[["rejected","Reject"]], pending_approval:[["rejected","Reject"]], approved:[["rejected","Reject"]], queued:[["printed","Mark printed"],["cancelled","Cancel"]], printing:[["printed","Mark printed"]], printed:[["ready_for_pickup","Ready for pickup"]], failed:[["cancelled","Cancel"]], printer_offline:[["cancelled","Cancel"]] };
const CAN_PRINT = new Set(["submitted","pending_approval","approved","queued","printing","printed","failed","printer_offline"]);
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
    <ShopToggle online={!business.paused} />
    <div className="panel"><b>Your customer link</b><p className="mono">{siteUrl()}/p/{business.code}</p>
      <div className="row"><a className="pill" href="/dashboard/qr">Get your QR code</a><a className="ghost" href="/dashboard/reports">Daily report</a></div></div>
    {rows.length === 0 && <p className="muted">No requests yet. Share your QR code.</p>}
    {rows.map((j: any) => (<div className="panel" key={j.id}>
      <b>Code {j.pickup_code} · {LABEL[j.status] ?? j.status}</b>
      <span className="muted">{new Date(j.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} · {j.settings.customer_name || "No name"}</span>
      <span>{j.settings.copies} {Number(j.settings.copies) === 1 ? "copy" : "copies"} · {j.settings.color === "color" ? "Colour" : "B&W"} · {j.settings.sides === "double" ? "Both sides" : "Single side"} · {j.settings.paper}{j.settings.pages ? ` · pages ${j.settings.pages}` : ""}</span>
      {j.settings.id_mode && <span><b>ID card:</b> {j.settings.id_mode === "duplex" ? "front and back on the two sides of one A4 sheet (print double-sided)" : "front and back on the same side of one A4 page"}</span>}
      {j.settings.note && <span className="muted">Note: {j.settings.note}</span>}
      {j.files.map((f: any, i: number) => <a key={i} href={f.url} target="_blank" rel="noreferrer">{f.name}</a>)}
    <JobControls id={j.id} options={NEXT[j.status] ?? []} printHref={CAN_PRINT.has(j.status) ? `/dashboard/print/${j.id}` : undefined} />
      {j.owner_note && <span className="muted">Your note: {j.owner_note}</span>}
    </div>))}
  </>);
}
