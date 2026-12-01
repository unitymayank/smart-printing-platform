"use server";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { createHash, randomBytes } from "crypto";
import { ALLOWED, MAX_BYTES, MAX_FILES, sniffOk } from "@/lib/upload";

export type SubmitState = { error?: string } | null;
const MSG: Record<string,string> = { name:"Please enter your name so the shop can call you.", nofile:"Please choose at least one file.", toomany:"Please send 5 files or fewer.", type:"One file is not a supported type. Use PDF, JPG, PNG or DOCX.", size:"One file is too big. The limit is 20 MB per file.", shop:"This shop is not accepting requests right now.", upload:"Your file could not be uploaded. Please try again." };
export async function submitJob(code: string, _prev: SubmitState, formData: FormData): Promise<SubmitState> {
  if (!/^[a-z0-9]{4,16}$/i.test(code)) redirect("/");
  const back = (e: string) => ({ error: MSG[e] ?? "Something went wrong. Please try again." });
  const files = formData.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (String(formData.get("name") ?? "").trim().length < 1) return back("name");
  if (files.length < 1) return back("nofile");
  if (files.length > MAX_FILES) return back("toomany");
  const meta: { name: string; ext: string; mime: string; size: number }[] = [];
  const bufs: Uint8Array[] = [];
  for (const f of files) {
    const ext = (f.name.split(".").pop() ?? "").toLowerCase();
    const rule = ALLOWED[ext];
    if (!rule) return back("type");
    if (f.size > MAX_BYTES) return back("size");
    const buf = new Uint8Array(await f.arrayBuffer());
    if (!sniffOk(rule.ext, buf)) return back("type");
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
    id_mode: pick("idmode", ["same", "duplex"], ""),
    note: String(formData.get("note") ?? "").trim().slice(0, 300),
  };
  const token = randomBytes(24).toString("hex");
  const hash = createHash("sha256").update(token).digest("hex");
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  const { data, error } = await supabase.rpc("create_print_job", { p_code: code, p_token_hash: hash, p_settings: settings, p_files: meta });
  if (error || !data) return back("shop");
  const paths: string[] = data.paths;
  for (let i = 0; i < paths.length; i++) {
    const up = await supabase.storage.from("print-files").upload(paths[i], bufs[i], { contentType: meta[i].mime, upsert: false });
    if (up.error) return back("upload");
  }
  redirect(`/p/${code}/done?pc=${data.pickup_code}`);
}
