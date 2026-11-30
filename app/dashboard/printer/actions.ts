"use server";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
export async function makeCode() {
  const supabase = await supabaseServer();
  const { data } = await supabase.rpc("owner_create_pairing_code");
  redirect(data ? `/dashboard/printer?code=${encodeURIComponent(String(data))}` : "/dashboard/printer");
}
