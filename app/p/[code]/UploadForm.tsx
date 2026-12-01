"use client";
import { startTransition, useActionState, useEffect, useMemo, useRef, useState } from "react";
import { submitJob, type SubmitState } from "./actions";
import { enhanceCanvas, findDocument, warpDocument, canvasToJpegFile, type Pt } from "./scanner";

type Edit = { cx: number; cy: number; zoom: number; rot: number };
type Img = HTMLImageElement | ImageBitmap | HTMLCanvasElement;
const FRESH: Edit = { cx: 0.5, cy: 0.5, zoom: 1, rot: 0 };
const isImg = (f: File) => /\.(png|jpe?g)$/i.test(f.name);
const A4 = { w: 2480, h: 3508 }; // 300 dpi, used for the file sent to the shop

function draw(ctx: CanvasRenderingContext2D, W: number, H: number, img: Img, e: Edit) {
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
  const sideways = e.rot % 180 !== 0;
  const iw = sideways ? img.height : img.width, ih = sideways ? img.width : img.height;
  const base = Math.min((W * 0.92) / iw, (H * 0.92) / ih);
  ctx.save(); ctx.translate(e.cx * W, e.cy * H); ctx.rotate((e.rot * Math.PI) / 180); ctx.scale(base * e.zoom, base * e.zoom);
  ctx.drawImage(img, -img.width / 2, -img.height / 2); ctx.restore();
}

function PageEditor({ file, edit, onEdit }: { file: File; edit: Edit; onEdit: (e: Edit) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<Img | null>(null);
  const [blurry, setBlurry] = useState(false);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  useEffect(() => { let live = true; loadScaled(file, 1600).then((i) => { if (live) { setImg(i); setBlurry(blurScore(i) < BLUR_MIN); } }).catch(() => {}); return () => { live = false; }; }, [file]);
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
    {blurry && <span style={warn} role="alert">This photo looks blurry. You can still send it, but check that the text is easy to read.</span>}
    <span className="muted">A4 page. Drag the picture to move it. Anything outside the page is cut off (that is your crop).</span>
    <label>Size<input type="range" min={0.2} max={3} step={0.02} value={edit.zoom} onChange={(e) => onEdit({ ...edit, zoom: +e.target.value })} /></label>
    <div className="row">
      <button type="button" className="pill" onClick={() => onEdit({ ...edit, rot: (edit.rot + 90) % 360 })}>Rotate</button>
      <button type="button" className="pill" onClick={() => onEdit({ ...FRESH })}>Reset</button>
    </div></div>);
}

// Manual crop: original photo with four draggable corners, then Apply crop.
function rectPts(x0: number, y0: number, x1: number, y1: number): Pt[] {
  const a = Math.min(x0, x1), b = Math.min(y0, y1), c = Math.max(x0, x1), d = Math.max(y0, y1);
  return [{ x: a, y: b }, { x: c, y: b }, { x: c, y: d }, { x: a, y: d }];
}
// Turn an image by any angle on a canvas big enough to hold it; the corners fill white.
function rotateImg(src: Img, deg: number): HTMLCanvasElement {
  const r = (deg * Math.PI) / 180, cs = Math.abs(Math.cos(r)), sn = Math.abs(Math.sin(r));
  const w = Math.round(src.width * cs + src.height * sn), h = Math.round(src.width * sn + src.height * cs);
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d"); if (!x) throw new Error("canvas-memory");
  x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.translate(w / 2, h / 2); x.rotate(r); x.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}
function ScanEditor({ file, base, corners, onApply, onCancel }: { file: File; base: File; corners: Pt[] | null; onApply: (f: File) => void; onCancel: () => void }) {
  // Default: a straight rectangle on the already straightened image. "Free corners" works on the original photo.
  const ref = useRef<HTMLCanvasElement>(null);
  const [free, setFree] = useState(false);
  const showFile = free ? file : base;
  const [raw, setRaw] = useState<Img | null>(null);
  const [quarter, setQuarter] = useState(0);
  const [fine, setFine] = useState(0);
  const angle = free ? 0 : quarter * 90 + fine;
  const img = useMemo<Img | null>(() => (raw ? (angle === 0 ? raw : rotateImg(raw, angle)) : null), [raw, angle]);
  const [freeP, setFreeP] = useState<Pt[]>(corners ?? rectPts(0.08, 0.08, 0.92, 0.92));
  const [rectP, setRectP] = useState<Pt[]>(rectPts(0.03, 0.03, 0.97, 0.97));
  const pts = free ? freeP : rectP;
  const setPts = free ? setFreeP : setRectP;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const drag = useRef<{ kind: "corner" | "edge" | "all"; i: number; last: Pt; opp: Pt } | null>(null);
  useEffect(() => { let live = true; setRaw(null); loadScaled(showFile, 1400).then((i) => { if (live) setRaw(i); }).catch(() => {}); return () => { live = false; }; }, [showFile]);
  useEffect(() => {
    const c = ref.current; if (!c || !img) return;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const P = pts.map((p) => ({ x: p.x * c.width, y: p.y * c.height }));
    const u = Math.max(1, c.width / 400);
    // Dim everything outside the selection so the chosen area stands out as one shape.
    ctx.save(); ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.beginPath(); ctx.rect(0, 0, c.width, c.height);
    P.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath(); ctx.fill("evenodd"); ctx.restore();
    ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.closePath();
    ctx.lineJoin = "round"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 6 * u; ctx.stroke(); ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 3 * u; ctx.stroke();
    // Edge handles (drag a side), then corner handles (drag a corner).
    P.forEach((p, i) => { const q = P[(i + 1) % 4], mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2, r = 8 * u;
      ctx.fillStyle = "#fff"; ctx.strokeStyle = "#2563eb"; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.rect(mx - r, my - r, 2 * r, 2 * r); ctx.fill(); ctx.stroke(); });
    P.forEach((p) => { ctx.beginPath(); ctx.arc(p.x, p.y, 13 * u, 0, Math.PI * 2); ctx.fillStyle = "#2563eb"; ctx.fill(); ctx.strokeStyle = "#fff"; ctx.lineWidth = 3 * u; ctx.stroke(); });
  }, [img, pts]);
  const loc = (ev: React.PointerEvent<HTMLCanvasElement>) => { const r = ev.currentTarget.getBoundingClientRect(); return { x: (ev.clientX - r.left) / r.width, y: (ev.clientY - r.top) / r.height }; };
  const inside = (p: Pt) => { let c = false; for (let i = 0, j = 3; i < 4; j = i++) { const a = pts[i], b = pts[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c; } return c; };
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const down = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    ev.currentTarget.setPointerCapture(ev.pointerId); const p = loc(ev);
    let ci = 0, cd = Infinity; pts.forEach((q, i) => { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < cd) { cd = d; ci = i; } });
    let ei = 0, ed = Infinity; pts.forEach((q, i) => { const n = pts[(i + 1) % 4], d = Math.hypot((q.x + n.x) / 2 - p.x, (q.y + n.y) / 2 - p.y); if (d < ed) { ed = d; ei = i; } });
    const opp = (i: number) => pts[(i + 2) % 4];
    if (cd < 0.09) drag.current = { kind: "corner", i: ci, last: p, opp: opp(ci) };
    else if (ed < 0.07) drag.current = { kind: "edge", i: ei, last: p, opp: opp(ei) };
    else if (inside(p)) drag.current = { kind: "all", i: 0, last: p, opp: pts[0] };
    else drag.current = { kind: "corner", i: ci, last: p, opp: opp(ci) };
    move(ev);
  };
  const move = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current; if (!d) return; const p = loc(ev); let dx = p.x - d.last.x, dy = p.y - d.last.y;
    if (d.kind === "corner") {
      const px = clamp(p.x), py = clamp(p.y);
      if (free) setPts((old) => old.map((q, i) => (i === d.i ? { x: px, y: py } : q)));
      else setPts(rectPts(px, py, d.opp.x, d.opp.y));
    } else {
      const idx = d.kind === "edge" ? [d.i, (d.i + 1) % 4] : [0, 1, 2, 3];
      if (d.kind === "edge" && !free) { if (d.i % 2 === 0) dx = 0; else dy = 0; }
      setPts((old) => { const xs = idx.map((i) => old[i].x + dx), ys = idx.map((i) => old[i].y + dy);
        const sx = Math.min(...xs) < 0 ? -Math.min(...xs) : Math.max(...xs) > 1 ? 1 - Math.max(...xs) : 0;
        const sy = Math.min(...ys) < 0 ? -Math.min(...ys) : Math.max(...ys) > 1 ? 1 - Math.max(...ys) : 0;
        const next = old.map((q, i) => (idx.includes(i) ? { x: q.x + dx + sx, y: q.y + dy + sy } : q));
        return free ? next : rectPts(Math.min(...next.map((q) => q.x)), Math.min(...next.map((q) => q.y)), Math.max(...next.map((q) => q.x)), Math.max(...next.map((q) => q.y))); });
    }
    d.last = p;
  };
  async function apply() {
    setBusy(true); setErr("");
    try {
      const bmp0 = await loadScaled(showFile, 3300);
      const bmp = angle === 0 ? bmp0 : rotateImg(bmp0, angle);
      let out: HTMLCanvasElement;
      if (free) out = warpDocument(bmp, pts);
      else {
        const x0 = pts[0].x * bmp.width, y0 = pts[0].y * bmp.height, w = Math.max(8, (pts[2].x - pts[0].x) * bmp.width), h = Math.max(8, (pts[2].y - pts[0].y) * bmp.height);
        out = document.createElement("canvas"); out.width = Math.round(w); out.height = Math.round(h);
        const cx = out.getContext("2d"); if (!cx) throw new Error("canvas-memory");
        cx.drawImage(bmp, x0, y0, w, h, 0, 0, out.width, out.height);
      }
      onApply(await canvasToJpegFile(out, file.name.replace(/\.\w+$/, "") + "-scan.jpg"));
    } catch { setErr("Could not crop this photo. Check the corners and try again."); }
    setBusy(false);
  }
  return (<div className="panel" style={{ alignItems: "center" }}>
    <b>{file.name}</b>
    <canvas ref={ref} width={img?.width ?? 640} height={img?.height ?? 480} onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}
      style={{ width: "100%", maxWidth: 360, border: "1px solid #bbb", background: "#fff", touchAction: "none", cursor: "crosshair" }} />
    <span className="muted">{free ? "Free corners: drag each blue corner onto a corner of the page, even if the photo is tilted. " : "Drag a corner or a side square to resize the box, or drag inside to move it. "}Then tap Apply crop.</span>
    {!free && <div className="row" style={{ justifyContent: "center" }}>
      <button type="button" className="pill" disabled={busy} onClick={() => { setQuarter((q) => (q + 3) % 4); setRectP(rectPts(0.03, 0.03, 0.97, 0.97)); }}>Rotate left</button>
      <button type="button" className="pill" disabled={busy} onClick={() => { setQuarter((q) => (q + 1) % 4); setRectP(rectPts(0.03, 0.03, 0.97, 0.97)); }}>Rotate right</button></div>}
    {!free && <label>Fine tilt ({fine > 0 ? "+" : ""}{fine} degrees)<input type="range" min={-15} max={15} step={0.5} value={fine} onChange={(e) => setFine(+e.target.value)} /></label>}
    <button type="button" className="pill" disabled={busy} onClick={() => setFree(!free)}>{free ? "Back to straight box" : "Free corners (for tilted photos)"}</button>
    {err && <span className="err" role="alert">{err}</span>}
    <div className="row">
      <button type="button" className="pill" disabled={busy} onClick={onCancel}>Cancel</button>
      <button type="button" className="pill" disabled={busy || !img} onClick={apply}>{busy ? "Cropping..." : "Apply crop"}</button>
    </div></div>);
}

// ID mode: auto-scan one side (front or back) of a card photo, with manual Adjust crop.
function IdSideScanner({ side, file, onWork }: { side: string; file: File; onWork: (f: File) => void }) {
  const [work, setWorkState] = useState<File>(file);
  const setWork = (f: File) => { setWorkState(f); onWork(f); };
  const [base, setBase] = useState<File | null>(null);
  const [corners, setCorners] = useState<Pt[] | null>(null);
  const [phase, setPhase] = useState<"scanning" | "done" | "failed" | "manual">("scanning");
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const bmp = await loadScaled(file, 1200);
        const pts = findDocument(bmp, true);
        if (!live) return;
        if (!pts) { setPhase("failed"); return; }
        setCorners(pts);
        const big = await loadScaled(file, 2600);
        const out = warpDocument(big, pts);
        const f = await canvasToJpegFile(out, file.name.replace(/\.\w+$/, "") + "-scan.jpg");
        if (!live) return;
        setBase(f); setWork(f); setPhase("done");
      } catch { if (live) setPhase("failed"); }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);
  if (phase === "manual") return <ScanEditor file={file} base={base ?? file} corners={corners} onApply={(f) => { setBase(f); setWork(f); setPhase("done"); }} onCancel={() => setPhase(work === file ? "failed" : "done")} />;
  return (<div className="row" style={{ justifyContent: "center", flexWrap: "wrap" }}>
    <span className="muted">{side}: {phase === "scanning" ? "finding the card..." : phase === "done" && work !== file ? "card found and straightened." : "using the original photo (no card edges found)."}</span>
    {phase !== "scanning" && <button type="button" className="pill" onClick={() => setPhase("manual")}>Adjust crop</button>}
    {phase !== "scanning" && work !== file && <button type="button" className="pill" onClick={() => { setBase(null); setWork(file); setPhase("failed"); }}>Use original photo</button>}
  </div>);
}

// Wraps PageEditor: auto-detects the document in the photo, crops and straightens
// it, and offers a manual Adjust crop toggle. All on-device, nothing sent away.
async function enhanceFile(f: File): Promise<File> {
  const img = await loadScaled(f, 3300);
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  c.getContext("2d")?.drawImage(img, 0, 0);
  return canvasToJpegFile(enhanceCanvas(c), f.name.replace(/\.\w+$/, "") + "-clear.jpg");
}

function ScannedPageEditor({ file, edit, onEdit, onWork }: { file: File; edit: Edit; onEdit: (e: Edit) => void; onWork: (f: File) => void }) {
  const [work, setWorkState] = useState<File>(file);
  const setWork = (f: File) => { setWorkState(f); onWork(f); };
  const [base, setBase] = useState<File | null>(null);
  const [enh, setEnh] = useState(true);
  const [corners, setCorners] = useState<Pt[] | null>(null);
  const [phase, setPhase] = useState<"scanning" | "done" | "failed" | "manual">("scanning");
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const bmp = await loadScaled(file, 1200);
        const pts = findDocument(bmp);
        if (!live) return;
        if (!pts) { setPhase("failed"); return; }
        setCorners(pts);
        const big = await loadScaled(file, 3300);
        const out = warpDocument(big, pts);
        const f = await canvasToJpegFile(out, file.name.replace(/\.\w+$/, "") + "-scan.jpg");
        if (!live) return;
        setBase(f); setWork(await enhanceFile(f)); onEdit({ ...FRESH }); setPhase("done");
      } catch { if (live) setPhase("failed"); }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);
  if (phase === "manual") return <ScanEditor file={file} base={base ?? file} corners={corners} onApply={async (f) => { setBase(f); setEnh(true); setWork(await enhanceFile(f)); onEdit({ ...FRESH }); setPhase("done"); }} onCancel={() => setPhase(work === file ? "failed" : "done")} />;
  return (<div style={{ display: "contents" }}>
    {phase === "scanning" && <div className="panel" style={{ alignItems: "center" }}><b>{file.name}</b><span className="muted" role="status">Finding the document in your photo... the first scan can take a few seconds.</span></div>}
    {phase !== "scanning" && <>
      {phase === "done" && work !== file && <span className="muted" style={{ textAlign: "center" }}>Document found and straightened automatically. Text is made clearer like a scanner app.</span>}
      {phase === "failed" && <span className="muted" style={{ textAlign: "center" }}>Could not find the document edges on its own, so it is using your original photo. Tap Adjust crop to crop it yourself.</span>}
      <PageEditor file={work} edit={edit} onEdit={onEdit} />
      <div className="row" style={{ justifyContent: "center" }}>
        <button type="button" className="pill" onClick={() => setPhase("manual")}>Adjust crop</button>
        {work !== file && <button type="button" className="pill" onClick={() => { setBase(null); setWork(file); onEdit({ ...FRESH }); setPhase("failed"); }}>Use original photo</button>}
        {work !== file && base && <button type="button" className="pill" onClick={async () => { const on = !enh; setEnh(on); setWork(on ? await enhanceFile(base) : base); }}>{enh ? "Clear text: On" : "Clear text: Off"}</button>}
      </div></>}
  </div>);
}

async function render(file: File, e: Edit): Promise<File> {
  const img = await loadScaled(file, 3300);
  const c = document.createElement("canvas"); c.width = A4.w; c.height = A4.h;
  const ctx = c.getContext("2d"); if (!ctx) throw new Error("canvas-memory");
  draw(ctx, A4.w, A4.h, img, e);
  const blob: Blob = await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("encode-fail"))), "image/jpeg", 0.92));
  return new File([blob], file.name.replace(/\.\w+$/, "") + "-a4.jpg", { type: "image/jpeg" });
}


// Guess whether a photo shows an ID-size card (about 1.59 wide to tall) or a page (A4 is 1.41).
async function looksLikeCard(f: File): Promise<boolean> {
  try {
    const bmp = await loadScaled(f, 800);
    const q = findDocument(bmp) ?? findDocument(bmp, true);
    let r = bmp.width / bmp.height;
    if (q) {
      const d = (a: Pt, b: Pt) => Math.hypot((a.x - b.x) * bmp.width, (a.y - b.y) * bmp.height);
      const w = (d(q[0], q[1]) + d(q[3], q[2])) / 2, h = (d(q[0], q[3]) + d(q[1], q[2])) / 2;
      if (w > 0 && h > 0) r = w / h;
    }
    if (r < 1) r = 1 / r;
    return r >= 1.48 && r <= 1.75;
  } catch { return false; }
}

type IdLayout = "same" | "duplex";
const ID_W = 0.408; // real ID card width, 85.6 mm on a 210 mm wide page
function loadImg(f: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(f);
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => { URL.revokeObjectURL(url); ok(i); }; i.onerror = () => { URL.revokeObjectURL(url); no(new Error("decode-fail")); }; i.src = url; });
}
// Big phone photos can exhaust mobile browser memory when drawn at full size.
// Decode once to read the size, then decode again scaled down to what print needs.
async function loadScaled(f: File, maxEdge: number): Promise<Img> {
  if (typeof createImageBitmap === "function") {
    try {
      const probe = await createImageBitmap(f, { imageOrientation: "from-image" });
      const s = Math.min(1, maxEdge / Math.max(probe.width, probe.height));
      if (s >= 1) return probe;
      const w = Math.max(1, Math.round(probe.width * s)), h = Math.max(1, Math.round(probe.height * s));
      probe.close();
      return await createImageBitmap(f, { imageOrientation: "from-image", resizeWidth: w, resizeHeight: h, resizeQuality: "high" });
    } catch { /* fall back to a plain image element below */ }
  }
  return loadImg(f);
}
// Blur check: variance of the Laplacian on a small grayscale copy. Low variance = out of focus.
function blurScore(img: Img): number {
  const w = 192, h = Math.max(1, Math.round((w * img.height) / img.width));
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true }); if (!ctx) return Infinity;
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  let sum = 0, sum2 = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const lap = 4 * g[y * w + x] - g[y * w + x - 1] - g[y * w + x + 1] - g[(y - 1) * w + x] - g[(y + 1) * w + x];
    sum += lap; sum2 += lap * lap; n++;
  }
  const mean = sum / n; return sum2 / n - mean * mean;
}
const BLUR_MIN = 60; // below this, a photo usually looks out of focus
const warn = { color: "#b45309", fontWeight: 600 } as const;
function drawCard(ctx: CanvasRenderingContext2D, W: number, H: number, img: Img, cx: number, cy: number, k: number) {
  // Real size: landscape card is 85.6 mm wide; an upright card is 85.6 mm tall.
  let w: number, h: number;
  if (img.height > img.width) { h = H * (85.6 / 297) * k; w = (h * img.width) / img.height; }
  else { w = W * ID_W * k; h = (w * img.height) / img.width; }
  const x = cx * W - w / 2, y = cy * H - h / 2;
  ctx.drawImage(img, x, y, w, h); ctx.strokeStyle = "#999"; ctx.lineWidth = Math.max(1, W / 1000); ctx.strokeRect(x, y, w, h);
}
type IdCard = { img: Img; cx: number; cy: number };
function drawIdPage(ctx: CanvasRenderingContext2D, W: number, H: number, cards: IdCard[], k: number) {
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H); cards.forEach((c) => drawCard(ctx, W, H, c.img, c.cx, c.cy, k));
}
function idPages(front: Img, back: Img, layout: IdLayout): IdCard[][] {
  const up = (i: Img) => i.height > i.width;
  if (layout === "same") {
    // Upright cards go side by side near the top of the sheet; wide cards stack front over back.
    if (up(front) && up(back)) return [[{ img: front, cx: 0.27, cy: 0.29 }, { img: back, cx: 0.73, cy: 0.29 }]];
    return [[{ img: front, cx: 0.5, cy: 0.27 }, { img: back, cx: 0.5, cy: 0.67 }]];
  }
  return [[{ img: front, cx: 0.5, cy: 0.3 }], [{ img: back, cx: 0.5, cy: 0.3 }]];
}
function IdPreview({ front, back, layout, k }: { front: File; back: File; layout: IdLayout; k: number }) {
  const [imgs, setImgs] = useState<Img[] | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const refs = useRef<(HTMLCanvasElement | null)[]>([]);
  useEffect(() => { let live = true; Promise.all([loadScaled(front, 2000), loadScaled(back, 2000)]).then((ii) => {
    if (!live) return;
    setImgs(ii);
    const out: string[] = [];
    ii.forEach((im, i) => {
      const side = i === 0 ? "Front photo" : "Back photo";
      if (blurScore(im) < BLUR_MIN) out.push(`${side} looks blurry. You can still send it, but check that the text is easy to read.`);
      const r = im.width / im.height; // a real ID card is about 1.6 (or 0.63 upright)
      if (!((r > 1.2 && r < 2.0) || (r > 0.5 && r < 0.85))) out.push(`${side} does not have the usual ID card shape. Check the preview below; you can still send it.`);
    });
    setNotes(out);
  }).catch(() => { if (live) setImgs(null); }); return () => { live = false; }; }, [front, back]);
  const pages = imgs ? idPages(imgs[0], imgs[1], layout) : [];
  useEffect(() => { pages.forEach((cards, i) => { const c = refs.current[i]; if (c) drawIdPage(c.getContext("2d")!, c.width, c.height, cards, k); }); });
  return (<div className="row" style={{ justifyContent: "center", alignItems: "flex-start" }}>
    {pages.map((_, i) => (<div key={i} style={{ textAlign: "center" }}>
      <canvas ref={(el) => { refs.current[i] = el; }} width={595} height={842} style={{ width: "100%", maxWidth: 260, aspectRatio: "210 / 297", border: "1px solid #bbb", background: "#fff" }} />
      <div className="muted">{layout === "same" ? (imgs && imgs[0].height > imgs[0].width && imgs[1].height > imgs[1].width ? "One A4 side: front and back side by side" : "One A4 side: front on top, back below") : i === 0 ? "Sheet, front side: ID front" : "Sheet, back side: ID back"}</div></div>))}
    {notes.map((n, i) => <div key={i} style={{ ...warn, maxWidth: 520, textAlign: "center" }} role="alert">{n}</div>)}
  </div>);
}
async function renderId(front: File, back: File, layout: IdLayout, k: number): Promise<File[]> {
  const [f, b] = await Promise.all([loadScaled(front, 2000), loadScaled(back, 2000)]);
  const out: File[] = [];
  for (const [i, cards] of idPages(f, b, layout).entries()) {
    const c = document.createElement("canvas"); c.width = A4.w; c.height = A4.h;
    const ctx = c.getContext("2d"); if (!ctx) throw new Error("canvas-memory");
    drawIdPage(ctx, A4.w, A4.h, cards, k);
    const blob: Blob = await new Promise((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error("encode-fail"))), "image/jpeg", 0.92));
    out.push(new File([blob], `id-card-${layout}-${i + 1}.jpg`, { type: "image/jpeg" }));
  }
  return out;
}

export default function UploadForm({ code }: { code: string }) {
  const [state, action, pending] = useActionState<SubmitState, FormData>(submitJob.bind(null, code), null);
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState<"form" | "preview">("form");
  const [files, setFiles] = useState<File[]>([]);
  const [works, setWorks] = useState<(File | null)[]>([]);
  const [edits, setEdits] = useState<Edit[]>([]);
  const [clientErr, setClientErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"auto" | "docs" | "id">("auto");
  const [picked, setPicked] = useState(false);
  const [guessNote, setGuessNote] = useState("");
  const [layout, setLayout] = useState<IdLayout>("same");
  const [idScale, setIdScale] = useState(1);
  const [idFiles, setIdFiles] = useState<File[]>([]);
  const [idWorks, setIdWorks] = useState<(File | null)[]>([null, null]);

  function check(e: React.ChangeEvent<HTMLInputElement>) {
    const fs = Array.from(e.target.files ?? []);
    setClientErr(fs.length > 5 ? "Please choose 5 files or fewer." : fs.some((f) => f.size > 20 * 1024 * 1024) ? "One file is bigger than 20 MB." : "");
  }
  async function toPreview(ev: React.FormEvent) {
    ev.preventDefault(); setClientErr(""); setPicked(false); setGuessNote("");
    const el = formRef.current!.elements;
    if (mode === "auto") {
      const fs = Array.from((el.namedItem("files") as HTMLInputElement).files ?? []);
      if (!fs.length) { setClientErr("Please choose at least one file."); return; }
      if (fs.length > 5) { setClientErr("Please choose 5 files or fewer."); return; }
      if (fs.some((f) => f.size > 20 * 1024 * 1024)) { setClientErr("One file is bigger than 20 MB."); return; }
      setBusy(true);
      const imgs = fs.filter(isImg);
      const flags = await Promise.all(imgs.map(looksLikeCard));
      setBusy(false);
      setPicked(true);
      if (fs.length === 2 && imgs.length === 2 && flags[0] && flags[1]) {
        setMode("id"); setIdFiles([fs[0], fs[1]]); setIdWorks([null, null]);
        setGuessNote("These look like the front and back of an ID card, so they are laid out as an ID card.");
      } else {
        setMode("docs"); setFiles(fs); setWorks(fs.map(() => null)); setEdits(fs.map(() => ({ ...FRESH })));
        setGuessNote(fs.length === 1 && flags[0] ? "This looks like an ID card. If so, switch to ID card and add the back photo too." : "These are treated as documents.");
      }
      setStep("preview"); window.scrollTo(0, 0); return;
    }
    if (mode === "id") {
      const a = (el.namedItem("idfront") as HTMLInputElement).files?.[0], b = (el.namedItem("idback") as HTMLInputElement).files?.[0];
      if (!a || !b) { setClientErr("Please choose both the front and the back of the ID card."); return; }
      if (a.size > 20 * 1024 * 1024 || b.size > 20 * 1024 * 1024) { setClientErr("One image is bigger than 20 MB."); return; }
      setIdFiles([a, b]); setIdWorks([null, null]); setStep("preview"); window.scrollTo(0, 0); return;
    }
    const fs = Array.from((el.namedItem("files") as HTMLInputElement).files ?? []);
    if (!fs.length) { setClientErr("Please choose at least one file."); return; }
    if (fs.length > 5) { setClientErr("Please choose 5 files or fewer."); return; }
    if (fs.some((f) => f.size > 20 * 1024 * 1024)) { setClientErr("One file is bigger than 20 MB."); return; }
    setFiles(fs); setWorks(fs.map(() => null)); setEdits(fs.map(() => ({ ...FRESH }))); setStep("preview"); window.scrollTo(0, 0);
  }
  function switchToId() {
    const imgs = files.filter(isImg);
    if (imgs.length >= 2) { setIdFiles([imgs[0], imgs[1]]); setIdWorks([null, null]); setMode("id"); setGuessNote("Switched to ID card: the first two photos are front and back."); }
    else { setMode("id"); setStep("form"); setClientErr("For an ID card, choose the front and the back photo."); }
  }
  function switchToDocs() {
    setFiles(idFiles); setWorks(idFiles.map(() => null)); setEdits(idFiles.map(() => ({ ...FRESH }))); setMode("docs"); setGuessNote("Switched to Documents.");
  }
  async function send() {
    setBusy(true); setClientErr("");
    try {
      const fd = new FormData(formRef.current!); fd.delete("files"); fd.delete("idfront"); fd.delete("idback");
      if (mode === "id") {
        for (const f of await renderId(idWorks[0] ?? idFiles[0], idWorks[1] ?? idFiles[1], layout, idScale)) fd.append("files", f);
        fd.set("idmode", layout); fd.set("paper", "A4"); fd.set("sides", layout === "duplex" ? "double" : "single");
      } else for (let i = 0; i < files.length; i++) fd.append("files", isImg(files[i]) ? await render(works[i] ?? files[i], edits[i]) : files[i]);
      startTransition(() => action(fd));
    } catch (e) {
      const why = e instanceof Error ? e.message : "";
      setClientErr(why === "decode-fail"
        ? "One of the photos would not load. Please try a different photo (JPG works best)."
        : why === "canvas-memory" || why === "encode-fail"
        ? "Your phone ran out of memory while making the page. Please try smaller or fewer photos."
        : "Could not prepare your pages. Please go back and try again.");
    }
    setBusy(false);
  }
  const err = clientErr || state?.error;
  const working = pending || busy;
  return (<>
    <form ref={formRef} onSubmit={toPreview} className="form" style={{ display: step === "form" ? undefined : "none" }}>
      <label>Your name<input name="name" maxLength={80} required autoComplete="name" /></label>
      <div className="modetoggle" role="radiogroup" aria-label="What are you printing?">
        <button type="button" role="radio" aria-checked={mode === "auto"} className={"modecard" + (mode === "auto" ? " sel" : "")} onClick={() => setMode("auto")}>
          <strong>Auto</strong>
          <span className="muted">We work out if it is an ID card or a document</span>
        </button>
        <button type="button" role="radio" aria-checked={mode === "docs"} className={"modecard" + (mode === "docs" ? " sel" : "")} onClick={() => setMode("docs")}>
          <strong>Documents</strong>
          <span className="muted">PDF, photos or Word files, up to 5 at once</span>
        </button>
        <button type="button" role="radio" aria-checked={mode === "id"} className={"modecard" + (mode === "id" ? " sel" : "")} onClick={() => setMode("id")}>
          <strong>ID card</strong>
          <span className="muted">Aadhaar, PAN or any ID, front and back</span>
        </button>
      </div>
      {mode === "auto" || mode === "docs" ? <label>Files (PDF, JPG, PNG or DOCX, up to 5 files, 20 MB each)
        <input type="file" name="files" multiple accept=".pdf,.png,.jpg,.jpeg,.docx" onChange={check} /></label> : <>
        <label>ID front (photo or scan, JPG or PNG)<input type="file" name="idfront" accept=".png,.jpg,.jpeg" /></label>
        <label>ID back (photo or scan, JPG or PNG)<input type="file" name="idback" accept=".png,.jpg,.jpeg" /></label>
        <label>How should it print?<select value={layout} onChange={(e) => setLayout(e.target.value as IdLayout)}>
          <option value="same">Front and back on the same side of one A4 page</option>
          <option value="duplex">Front on one side, back on the other side of the A4 sheet</option></select></label>
        <span className="muted">Your ID images stay private: they go only to this shop, and are not read by any AI.</span></>}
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
      {guessNote && <p className="muted" style={{ textAlign: "center" }} role="status">{guessNote}</p>}
      {mode === "docs" && <div className="row" style={{ justifyContent: "center" }}><button type="button" className="pill" onClick={switchToId}>Not right? Switch to ID card</button></div>}
      {mode === "id" && <div className="row" style={{ justifyContent: "center" }}><button type="button" className="pill" onClick={switchToDocs}>Not right? Switch to Documents</button></div>}
      {mode === "id" && idFiles.length === 2 && <>
        <IdSideScanner side="Front photo" file={idFiles[0]} onWork={(f) => setIdWorks((w) => [f, w[1]])} />
        <IdSideScanner side="Back photo" file={idFiles[1]} onWork={(f) => setIdWorks((w) => [w[0], f])} />
      </>}
      {mode === "id" && idFiles.length === 2 && <div className="panel" style={{ alignItems: "center" }}>
        <IdPreview front={idWorks[0] ?? idFiles[0]} back={idWorks[1] ?? idFiles[1]} layout={layout} k={idScale} />
        <label>Card size (100% = real ID size)<input type="range" min={0.6} max={1.6} step={0.05} value={idScale} onChange={(e) => setIdScale(+e.target.value)} /></label></div>}
      {mode === "docs" && files.map((f, i) => isImg(f)
        ? <ScannedPageEditor key={i} file={f} edit={edits[i]} onEdit={(e) => setEdits((es) => es.map((x, j) => (j === i ? e : x)))} onWork={(wf) => setWorks((ws) => ws.map((x, j) => (j === i ? wf : x)))} />
        : <div className="panel" key={i}><b>{f.name}</b><span className="muted">{/\.pdf$/i.test(f.name) ? "PDF files are printed exactly as they are. Editing is not available for PDFs yet." : "Word files are printed as they are. Preview is not available for Word files yet."}</span></div>)}
      {err && <p className="err" role="alert">{err}</p>}
      {working && <p className="muted" role="status">Sending your files... please wait, do not close this page.</p>}
      <div className="row">
        <button type="button" className="pill" disabled={working} onClick={() => { setClientErr(""); if (picked) setMode("auto"); setStep("form"); }}>Back</button>
        <button type="button" className="pill" disabled={working} onClick={send}>{working ? "Sending..." : "Send to shop"}</button>
      </div>
    </div>)}
  </>);
}
