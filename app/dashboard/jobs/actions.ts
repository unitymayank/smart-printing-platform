"use server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
const ALLOWED = ["approved", "rejected", "queued", "printed", "ready_for_pickup", "cancelled"];
export async function setJobStatus(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  const note = String(formData.get("note") ?? "").slice(0, 500) || null;
  if (!/^[0-9a-f-]{36}$/.test(id) || !ALLOWED.includes(status)) return;
  const supabase = await supabaseServer();
  await supabase.rpc("owner_set_job_status", { p_job: id, p_status: status, p_note: note });
  revalidatePath("/dashboard/jobs");
}

export async function deleteJob(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  const supabase = await supabaseServer();
  const { data: files } = await supabase.from("uploaded_files").select("file_versions(storage_path)").eq("job_id", id);
  const paths = (files ?? []).flatMap((f: any) => (f.file_versions ?? []).map((v: any) => v.storage_path as string));
  if (paths.length) {
    const { data: removed, error } = await supabase.storage.from("print-files").remove(paths);
    if (error || (removed?.length ?? 0) < paths.length) return; // keep the rows if any file could not be removed
  }
  await supabase.rpc("owner_delete_job", { p_job: id });
  revalidatePath("/dashboard/jobs");
}
