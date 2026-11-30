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
