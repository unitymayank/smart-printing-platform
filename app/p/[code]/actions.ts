"use server";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "crypto";
import { ALLOWED, MAX_BYTES, MAX_FILES, sniffOk } from "@/lib/upload";

export async function submitJob(code: string, formData: FormData) {
  if (!/^[a-z0-9]{4,16}$/i.test(code)) redirect("/");
  const back = (e: string) => redirect(`/p/${code}?e=${e}`);
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length < 1) back("nofile");
  if (files.length > MAX_FILES) back("toomany");
  const meta: { name: string; ext: string; mime: string; size: number }[] = [];
  const bufs: Uint8Array[] = [];
  for (const f of files) {
    const ext = (f.name.split(".").pop() ?? "").toLowerCase();
    const rule = ALLOWED[ext];
    if (!rule) back("type");
    if (f.size > MAX_BYTES) back("size");
    const buf = new Uint8Array(await f.arrayBuffer());
    if (!sniffOk(rule.ext, buf)) back("type");
    meta.push({ name: f.name.replace(/[^\w.\- ]/g, "_"), ext: rule.ext, mime: rule.mime, size: f.size });
    bufs.push(buf);
  }
  const num = (k: string, d: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, parseInt(String(formData.get(k) ?? d)) || d));
  const pick = (k: string, ok: string[], d: string) => (ok.includes(String(formData.get(k))) ? String(formData.get(k)) : d);
  const settings = {
    customer_name: String(formData.get("name") ?? "").trim().slice(0, 80),
    copies: num("copies", 1, 1, 100),
    color: pick("color", ["bw", "color"], "bw"),
    sides: pick("sides", ["single", "double"], "single"),
    paper: pick("paper", ["A4", "A3", "Letter"], "A4"),
    pages: String(formData.get("pages") ?? "").trim().slice(0, 40),
    note: String(formData.get("note") ?? "").trim().slice(0, 300),
  };
  const token = randomBytes(24).toString("hex");
  const hash = createHash("sha256").update(token).digest("hex");
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  const { data, error } = await supabase.rpc("create_print_job", { p_code: code, p_token_hash: hash, p_settings: settings, p_files: meta });
  if (error || !data) back("shop");
  const paths: string[] = data.paths;
  for (let i = 0; i < paths.length; i++) {
    const up = await supabase.storage.from("print-files").upload(paths[i], bufs[i], { contentType: meta[i].mime, upsert: false });
    if (up.error) back("upload");
  }
  redirect(`/p/${code}/done?pc=${data.pickup_code}`);
}
