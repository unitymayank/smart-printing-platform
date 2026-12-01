import { redirect } from "next/navigation";
import { getOrCreateBusiness } from "@/lib/business";
async function save(formData: FormData) {
  "use server";
  const { user, business, supabase } = await getOrCreateBusiness();
  if (!user || !business) redirect("/login");
  const f = (k: string, max: number) => String(formData.get(k) ?? "").trim().slice(0, max);
  const name = f("name", 120);
  if (name.length < 2) redirect("/dashboard/profile?e=name");
  await supabase.from("businesses").update({
    name, owner_name: f("owner_name", 120), category: f("category", 80), location: f("location", 200),
    description: f("description", 600), welcome_message: f("welcome_message", 300),
    service_instructions: f("service_instructions", 600), paused: formData.get("paused") === "on",
  }).eq("id", business.id);
  redirect("/dashboard/profile?saved=1");
}
export default async function Profile({ searchParams }: { searchParams: Promise<{ saved?: string; e?: string }> }) {
  const sp = await searchParams;
  const { user, business } = await getOrCreateBusiness();
  if (!user || !business) redirect("/login");
  return (<>
    <h1 className="h2">Account</h1>
    <p><a className="pill" href="/dashboard/password">Change password</a></p>
    {sp.saved && <p className="info">Saved.</p>}{sp.e && <p className="err">Business name must be at least 2 characters.</p>}
    <form action={save} className="panel form">
      <label>Business name<input name="name" defaultValue={business.name} required /></label>
      <label>Owner name (optional)<input name="owner_name" defaultValue={business.owner_name ?? ""} /></label>
      <label>Category<input name="category" defaultValue={business.category ?? ""} placeholder="e.g. Xerox and printing" /></label>
      <label>Location<input name="location" defaultValue={business.location ?? ""} /></label>
      <label>Description<textarea name="description" defaultValue={business.description ?? ""} rows={3} /></label>
      <label>Welcome message for customers<textarea name="welcome_message" defaultValue={business.welcome_message ?? ""} rows={2} /></label>
      <label>Service instructions<textarea name="service_instructions" defaultValue={business.service_instructions ?? ""} rows={3} /></label>
      <label className="check"><input type="checkbox" name="paused" defaultChecked={business.paused} /> Pause service (customers see that you are not taking requests)</label>
      <button className="pill">Save</button>
    </form></>);
}
