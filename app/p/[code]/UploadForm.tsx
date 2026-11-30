"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { submitJob, type SubmitState } from "./actions";

type Edit = { cx: number; cy: number; zoom: number; rot: number };
const FRESH: Edit = { cx: 0.5, cy: 0.5, zoom: 1, rot: 0 };
const isImg = (f: File) => /\.(png|jpe?g)$/i.test(f.name);
const A4 = { w: 2480, h: 3508 }; // 300 dpi, used for the file sent to the shop

function draw(ctx: CanvasRenderingContext2D, W: number, H: number, img: HTMLImageElement, e: Edit) {
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
  const sideways = e.rot % 180 !== 0;
  const iw = sideways ? img.height : img.width, ih = sideways ? img.width : img.height;
  const base = Math.min((W * 0.92) / iw, (H * 0.92) / ih);
  ctx.save(); ctx.translate(e.cx * W, e.cy * H); ctx.rotate((e.rot * Math.PI) / 180); ctx.scale(base * e.zoom, base * e.zoom);
  ctx.drawImage(img, -img.width / 2, -img.height / 2); ctx.restore();
}

function PageEditor({ file, edit, onEdit }: { file: File; edit: Edit; onEdit: (e: Edit) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  useEffect(() => { const u = URL.createObjectURL(file); const i = new Image(); i.onload = () => setImg(i); i.src = u; return () => URL.revokeObjectURL(u); }, [file]);
  useEffect(() => { const c = ref.current; if (c && img) draw(c.getContext("2d")!, c.width, c.height, img, edit); }, [img, edit]);
  const down = (ev: React.PointerEvent<HTMLCanvasElement>) => { ev.currentTarget.setPointerCapture(ev.pointerId); drag.current = { x: ev.clientX, y: ev.clientY, cx: edit.cx, cy: edit.cy }; };
  const move = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drag.current) return; const r = ev.currentTarget.getBoundingClientRect();
    onEdit({ ...edit, cx: drag.current.cx + (ev.clientX - drag.current.x) / r.width, cy: drag.current.cy + (ev.clientY - drag.current.y) / r.height });
  };
  return (<div className="panel" style={{ alignItems: "center" }}>
    <b>{file.name}</b>
    <canvas ref={ref} width={595} height={842} onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)}
      style={{ width: "100%", maxWidth: 360, aspectRatio: "210 / 297", border: "1px solid #bbb", background: "#fff", touchAction: "none", cursor: "grab" }} />
    <span className="muted">A4 page. Drag the picture to move it. Anything outside the page is cut off (that is your crop).</span>
    <label>Size<input type="range" min={0.2} max={3} step={0.02} value={edit.zoom} onChange={(e) => onEdit({ ...edit, zoom: +e.target.value })} /></label>
    <div className="row">
      <button type="button" className="pill" onClick={() => onEdit({ ...edit, rot: (edit.rot + 90) % 360 })}>Rotate</button>
      <button type="button" className="pill" onClick={() => onEdit({ ...FRESH })}>Reset</button>
    </div></div>);
}

async function render(file: File, e: Edit): Promise<File> {
  const url = URL.createObjectURL(file);
  const img = await new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
  const c = document.createElement("canvas"); c.width = A4.w; c.height = A4.h; draw(c.getContext("2d")!, A4.w, A4.h, img, e); URL.revokeObjectURL(url);
  const blob: Blob = await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no()), "image/jpeg", 0.92));
  return new File([blob], file.name.replace(/\.\w+$/, "") + "-a4.jpg", { type: "image/jpeg" });
}

export default function UploadForm({ code }: { code: string }) {
  const [state, action, pending] = useActionState<SubmitState, FormData>(submitJob.bind(null, code), null);
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState<"form" | "preview">("form");
  const [files, setFiles] = useState<File[]>([]);
  const [edits, setEdits] = useState<Edit[]>([]);
  const [clientErr, setClientErr] = useState("");
  const [busy, setBusy] = useState(false);

  function check(e: React.ChangeEvent<HTMLInputElement>) {
    const fs = Array.from(e.target.files ?? []);
    setClientErr(fs.length > 5 ? "Please choose 5 files or fewer." : fs.some((f) => f.size > 20 * 1024 * 1024) ? "One file is bigger than 20 MB." : "");
  }
  function toPreview(ev: React.FormEvent) {
    ev.preventDefault(); if (clientErr) return;
    const fs = Array.from((formRef.current!.elements.namedItem("files") as HTMLInputElement).files ?? []);
    if (!fs.length) { setClientErr("Please choose at least one file."); return; }
    setFiles(fs); setEdits(fs.map(() => ({ ...FRESH }))); setStep("preview"); window.scrollTo(0, 0);
  }
  async function send() {
    setBusy(true); setClientErr("");
    try {
      const fd = new FormData(formRef.current!); fd.delete("files");
      for (let i = 0; i < files.length; i++) fd.append("files", isImg(files[i]) ? await render(files[i], edits[i]) : files[i]);
      startTransition(() => action(fd));
    } catch { setClientErr("Could not prepare your pages. Please go back and try again."); }
    setBusy(false);
  }
  const err = clientErr || state?.error;
  const working = pending || busy;
  return (<>
    <form ref={formRef} onSubmit={toPreview} className="form" style={{ display: step === "form" ? undefined : "none" }}>
      <label>Your name (optional)<input name="name" maxLength={80} /></label>
      <label>Files (PDF, JPG, PNG or DOCX, up to 5 files, 20 MB each)
        <input type="file" name="files" multiple required accept=".pdf,.png,.jpg,.jpeg,.docx" onChange={check} /></label>
      <label>Copies<input type="number" name="copies" min={1} max={100} defaultValue={1} /></label>
      <label>Colour<select name="color"><option value="bw">Black and white</option><option value="color">Colour</option></select></label>
      <label>Sides<select name="sides"><option value="single">Single side</option><option value="double">Both sides</option></select></label>
      <label>Paper<select name="paper"><option>A4</option><option>A3</option><option>Letter</option></select></label>
      <label>Pages (optional, e.g. 1-3, 5)<input name="pages" maxLength={40} /></label>
      <label>Note for the shop (optional)<textarea name="note" rows={2} maxLength={300} /></label>
      {step === "form" && err && <p className="err" role="alert">{err}</p>}
      <button className="pill">Preview on A4</button>
      <p className="muted">Nothing is sent yet. You check how it looks first. The shop owner reviews your request before anything prints.</p>
    </form>
    {step === "preview" && (<div className="form">
      <h2 className="h2">Check your pages</h2>
      {files.map((f, i) => isImg(f)
        ? <PageEditor key={i} file={f} edit={edits[i]} onEdit={(e) => setEdits(edits.map((x, j) => (j === i ? e : x)))} />
        : <div className="panel" key={i}><b>{f.name}</b><span className="muted">{/\.pdf$/i.test(f.name) ? "PDF files are printed exactly as they are. Editing is not available for PDFs yet." : "Word files are printed as they are. Preview is not available for Word files yet."}</span></div>)}
      {err && <p className="err" role="alert">{err}</p>}
      {working && <p className="muted" role="status">Sending your files... please wait, do not close this page.</p>}
      <div className="row">
        <button type="button" className="pill" disabled={working} onClick={() => setStep("form")}>Back</button>
        <button type="button" className="pill" disabled={working} onClick={send}>{working ? "Sending..." : "Send to shop"}</button>
      </div>
    </div>)}
  </>);
}
