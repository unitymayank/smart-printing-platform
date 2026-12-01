import { redirect } from "next/navigation";
import { getOrCreateBusiness } from "@/lib/business";
import PrintView from "./PrintView";
export default async function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user, business, supabase } = await getOrCreateBusiness();
  if (!user || !business) redirect("/login");
  if (!/^[0-9a-f-]{36}$/.test(id)) redirect("/dashboard/jobs");
  const { data: job } = await supabase.from("print_jobs")
    .select("id,status,pickup_code,uploaded_files(original_name,file_versions(storage_path))")
    .eq("id", id).eq("business_id", business.id).maybeSingle();
  if (!job) redirect("/dashboard/jobs");
  const files = await Promise.all((job.uploaded_files ?? []).map(async (f: any) => {
    const path = f.file_versions?.[0]?.storage_path;
    const { data } = path ? await supabase.storage.from("print-files").createSignedUrl(path, 600) : { data: null };
    const ext = (f.original_name.split(".").pop() ?? "").toLowerCase();
    return { name: f.original_name, url: data?.signedUrl ?? "", kind: ["jpg", "jpeg", "png"].includes(ext) ? "image" : ext };
  }));
  return <PrintView id={job.id} code={job.pickup_code} files={files} />;
}
