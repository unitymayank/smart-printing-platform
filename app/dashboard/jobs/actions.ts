"use server";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
const ALLOWED = ["approved", "rejected", "queued", "printed", "ready_for_pickup", "cancelled"];
export type JobState = { ok?: boolean; msg?: string } | null;
export async function setJobStatus(_p: JobState, formData: FormData): Promise<JobState> {
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  const note = String(formData.get("note") ?? "").slice(0, 500) || null;
  const cnote = String(formData.get("cnote") ?? "").slice(0, 500) || null;
  if (!/^[0-9a-f-]{36}$/.test(id) || !ALLOWED.includes(status)) return { msg: "Unknown action." };
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("owner_set_job_status", { p_job: id, p_status: status, p_note: note, p_customer_note: cnote });
  if (error) return { msg: "Could not update: " + error.message };
  revalidatePath("/dashboard/jobs");
  const NICE: Record<string, string> = { approved: "approved", queued: "sent to the print queue", printed: "marked printed", ready_for_pickup: "marked ready for pickup", rejected: "rejected", cancelled: "cancelled" };
  return { ok: true, msg: "Done: " + (NICE[status] ?? status) + "." };
}

export async function deleteJob(_p: JobState, formData: FormData): Promise<JobState> {
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return { msg: "Unknown request." };
  const supabase = await supabaseServer();
  const { data: files } = await supabase.from("uploaded_files").select("file_versions(storage_path)").eq("job_id", id);
  const paths = (files ?? []).flatMap((f: any) => (f.file_versions ?? []).map((v: any) => v.storage_path as string));
  if (paths.length) {
    const { data: removed, error } = await supabase.storage.from("print-files").remove(paths);
    if (error || (removed?.length ?? 0) < paths.length) return { msg: "Could not remove the files, so the request was kept. " + (error?.message ?? "") };
  }
  const del = await supabase.rpc("owner_delete_job", { p_job: id });
  if (del.error) return { msg: "Could not delete: " + del.error.message };
  revalidatePath("/dashboard/jobs");
  return { ok: true, msg: "Deleted." };
}

export async function setShopOnline(_p: JobState, formData: FormData): Promise<JobState> {
  const online = String(formData.get("online")) === "1";
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { msg: "Please log in again." };
  const { data, error } = await supabase.from("businesses").update({ paused: !online }).eq("owner_id", user.id).select("id");
  if (error || !data?.length) return { msg: "Could not change the shop status. Please try again." };
  revalidatePath("/dashboard/jobs");
  return { ok: true, msg: online ? "Shop is online. Customers can send requests." : "Shop is offline. Customers see that you are not taking requests." };
}
