"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseServer } from "@/lib/supabase/server";
export type PState = { ok?: boolean; msg?: string } | null;
export async function markQueuedIfNew(_p: PState, formData: FormData): Promise<PState> {
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return { msg: "Unknown request." };
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("owner_set_job_status", { p_job: id, p_status: "queued", p_note: null, p_customer_note: null });
  // Already in the queue (e.g. page reloaded, or it was queued before) is fine: keep printing.
  if (error && !/invalid change/.test(error.message)) return { msg: "Could not queue: " + error.message };
  revalidatePath("/dashboard/jobs");
  return { ok: true, msg: "Approved and sent to the print queue." };
}
export async function markPrinted(_p: PState, formData: FormData): Promise<PState> {
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return { msg: "Unknown request." };
  const supabase = await supabaseServer();
  const { error } = await supabase.rpc("owner_set_job_status", { p_job: id, p_status: "printed", p_note: null, p_customer_note: null });
  if (error) return { msg: "Could not mark printed: " + error.message };
  revalidatePath("/dashboard/jobs");
  redirect("/dashboard/jobs");
}
