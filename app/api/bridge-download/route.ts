import { readFile } from "node:fs/promises";
import path from "node:path";
export const dynamic = "force-dynamic";
export async function GET() {
  const src = await readFile(path.join(process.cwd(), "bridge", "printdesk_bridge.py"), "utf8");
  const body = src.replace("__SUPABASE_URL__", process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace("__SUPABASE_KEY__", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "");
  return new Response(body, { headers: { "content-type": "text/x-python", "content-disposition": 'attachment; filename="printdesk_bridge.py"' } });
}
