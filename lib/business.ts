import { supabaseServer } from "@/lib/supabase/server";
// Gets the signed-in owner's business, creating it on first visit from the sign-up business name.
export async function getOrCreateBusiness() {
  const supabase = await supabaseServer();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { user: null, business: null, supabase };
  let { data: business } = await supabase.from("businesses").select("*").eq("owner_id", user.id).maybeSingle();
  if (!business) {
    const name = String(user.user_metadata?.business_name ?? "My print shop").slice(0, 120);
    const ins = await supabase.from("businesses").insert({ owner_id: user.id, name }).select("*").single();
    business = ins.data;
    if (business) await supabase.from("qr_codes").insert({ business_id: business.id });
  }
  return { user, business, supabase };
}
export const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
