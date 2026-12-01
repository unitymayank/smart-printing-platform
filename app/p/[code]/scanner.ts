"use client";
// On-device document scanner: finds a document in a photo and straightens it.
// Pure JavaScript (no downloads, no AI, no server) so it works fast on cheap
// phones. Photos never leave the customer's device for scanning.

export type Pt = { x: number; y: number }; // normalized 0..1 of the image it came from
type Img = HTMLImageElement | ImageBitmap | HTMLCanvasElement;

function toCanvas(img: Img, maxEdge: number): HTMLCanvasElement {
  const s = Math.min(1, maxEdge / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * s));
  c.height = Math.max(1, Math.round(img.height * s));
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

// Find the largest bright region (the paper) and return its 4 corner extremes,
// normalized. Returns null when nothing document-like is found.
export function findDocument(img: Img, idMode = false): Pt[] | null {
  const c = toCanvas(img, 320);
  const w = c.width, h = c.height, n = w * h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const d = ctx.getImageData(0, 0, w, h).data;
  const g = new Uint8Array(n);
  const hist = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const v = (d[i * 4] * 77 + d[i * 4 + 1] * 150 + d[i * 4 + 2] * 29) >> 8;
    g[i] = v; hist[v]++;
  }
  // Otsu threshold: split dark background from bright paper.
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sumB = 0, wB = 0, maxVar = 0, thr = 140;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]; if (wB === 0) continue;
    const wF = n - wB; if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const v = wB * wF * (mB - mF) * (mB - mF);
    if (v > maxVar) { maxVar = v; thr = t; }
  }
  const attempt = (inv: boolean, minF: number, maxF: number): Pt[] | null => {
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) mask[i] = (g[i] > thr) !== inv ? 1 : 0;
  // Largest bright connected component (4-neighbour flood fill).
  const lab = new Int32Array(n).fill(-1);
  const stack = new Int32Array(n);
  let best = -1, bestSize = 0, label = 0;
  for (let s = 0; s < n; s++) {
    if (!mask[s] || lab[s] >= 0) continue;
    let size = 0, sp = 0;
    stack[sp++] = s; lab[s] = label;
    while (sp > 0) {
      const p = stack[--sp]; size++;
      const x = p % w, y = (p / w) | 0;
      if (x > 0 && mask[p - 1] && lab[p - 1] < 0) { lab[p - 1] = label; stack[sp++] = p - 1; }
      if (x < w - 1 && mask[p + 1] && lab[p + 1] < 0) { lab[p + 1] = label; stack[sp++] = p + 1; }
      if (y > 0 && mask[p - w] && lab[p - w] < 0) { lab[p - w] = label; stack[sp++] = p - w; }
      if (y < h - 1 && mask[p + w] && lab[p + w] < 0) { lab[p + w] = label; stack[sp++] = p + w; }
    }
    if (size > bestSize) { bestSize = size; best = label; }
    label++;
  }
  if (best < 0) return null;
  const frac = bestSize / n;
  if (frac < minF || frac > maxF) return null;
  // Corner extremes of the region.
  let tl = Infinity, tr = -Infinity, br = -Infinity, bl = Infinity;
  let pTl = 0, pTr = 0, pBr = 0, pBl = 0;
  for (let p = 0; p < n; p++) {
    if (lab[p] !== best) continue;
    const x = p % w, y = (p / w) | 0;
    const s2 = x + y, df = x - y;
    if (s2 < tl) { tl = s2; pTl = p; }
    if (s2 > br) { br = s2; pBr = p; }
    if (df > tr) { tr = df; pTr = p; }
    if (df < bl) { bl = df; pBl = p; }
  }
  const toPt = (p: number): Pt => ({ x: (p % w) / w, y: ((p / w) | 0) / h });
  return [toPt(pTl), toPt(pTr), toPt(pBr), toPt(pBl)];
  };
  if (!idMode) return attempt(false, 0.15, 0.95);
  // ID cards: smaller in frame and may be darker or lighter than the surface under them.
  return attempt(false, 0.04, 0.6) ?? attempt(true, 0.04, 0.6);
}

// Order corners as top-left, top-right, bottom-right, bottom-left.
export function orderPts(pts: Pt[]): Pt[] {
  const bySum = [...pts].sort((a, b) => a.x + a.y - (b.x + b.y));
  const tl = bySum[0], br = bySum[3];
  const rest = bySum.slice(1, 3).sort((a, b) => a.x - a.y - (b.x - b.y));
  return [tl, rest[1], br, rest[0]];
}

// Solve the 8-parameter homography mapping src -> dst points (4 pairs).
function homography(src: number[][], dst: number[][]): number[] {
  const A: number[][] = [], B: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
  }
  for (let col = 0; col < 8; col++) {
    let piv = col;
    for (let r = col + 1; r < 8; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
    [A[col], A[piv]] = [A[piv], A[col]]; [B[col], B[piv]] = [B[piv], B[col]];
    const d = A[col][col] || 1e-12;
    for (let r = 0; r < 8; r++) {
      if (r === col) continue;
      const f = A[r][col] / d;
      if (!f) continue;
      for (let k = col; k < 8; k++) A[r][k] -= f * A[col][k];
      B[r] -= f * B[col];
    }
  }
  return B.map((b, i) => b / (A[i][i] || 1e-12));
}

// Perspective-crop the document out of img at print resolution. Returns a canvas.
export function warpDocument(img: Img, pts: Pt[]): HTMLCanvasElement {
  const maxEdge = 2600;
  const c = toCanvas(img, maxEdge);
  const cw = c.width, ch = c.height;
  const [tl, tr, br, bl] = orderPts(pts).map((p) => ({ x: p.x * cw, y: p.y * ch }));
  const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
  const W = Math.max(2, Math.round(Math.max(dist(br, bl), dist(tr, tl))));
  const H = Math.max(2, Math.round(Math.max(dist(tr, br), dist(tl, bl))));
  const M = homography([[0, 0], [W, 0], [W, H], [0, H]], [[tl.x, tl.y], [tr.x, tr.y], [br.x, br.y], [bl.x, bl.y]]);
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  const sd = ctx.getImageData(0, 0, cw, ch).data;
  const out = document.createElement("canvas");
  out.width = W; out.height = H;
  const octx = out.getContext("2d")!;
  const od = octx.createImageData(W, H);
  const o = od.data;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const di = (y * W + x) * 4;
      const den = M[6] * x + M[7] * y + 1;
      const sx = (M[0] * x + M[1] * y + M[2]) / den;
      const sy = (M[3] * x + M[4] * y + M[5]) / den;
      if (sx < 0 || sy < 0 || sx >= cw - 1 || sy >= ch - 1) { o[di] = o[di + 1] = o[di + 2] = o[di + 3] = 255; continue; }
      const x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0;
      const i00 = (y0 * cw + x0) * 4, i10 = i00 + 4, i01 = i00 + cw * 4, i11 = i01 + 4;
      for (let k = 0; k < 3; k++) {
        const top = sd[i00 + k] + (sd[i10 + k] - sd[i00 + k]) * fx;
        const bot = sd[i01 + k] + (sd[i11 + k] - sd[i01 + k]) * fx;
        o[di + k] = top + (bot - top) * fy;
      }
      o[di + 3] = 255;
    }
  }
  octx.putImageData(od, 0, 0);
  return out;
}

export async function canvasToJpegFile(c: HTMLCanvasElement, name: string): Promise<File> {
  const blob: Blob = await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("encode-fail"))), "image/jpeg", 0.92));
  return new File([blob], name, { type: "image/jpeg" });
}

// Scanner-style "enhance": removes shadows/uneven light by dividing by an estimated
// paper background, then boosts contrast so text is darker and paper whiter. Colour kept.
export function enhanceCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const w = src.width, h = src.height;
  const sw = Math.max(8, Math.round(w / 12)), sh = Math.max(8, Math.round(h / 12));
  const small = document.createElement("canvas"); small.width = sw; small.height = sh;
  const sctx = small.getContext("2d"); if (!sctx) return src;
  sctx.drawImage(src, 0, 0, sw, sh);
  const sd = sctx.getImageData(0, 0, sw, sh).data;
  // local max of luminance over a window ~ paper brightness per channel
  const r = 4;
  const bg = new Float32Array(sw * sh * 3);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    let mr = 0, mg = 0, mb = 0;
    for (let dy = -r; dy <= r; dy++) { const yy = Math.min(sh - 1, Math.max(0, y + dy));
      for (let dx = -r; dx <= r; dx++) { const xx = Math.min(sw - 1, Math.max(0, x + dx)); const i = (yy * sw + xx) * 4;
        if (sd[i] > mr) mr = sd[i]; if (sd[i + 1] > mg) mg = sd[i + 1]; if (sd[i + 2] > mb) mb = sd[i + 2]; } }
    const o = (y * sw + x) * 3; bg[o] = Math.max(60, mr); bg[o + 1] = Math.max(60, mg); bg[o + 2] = Math.max(60, mb);
  }
  const out = document.createElement("canvas"); out.width = w; out.height = h;
  const ctx = out.getContext("2d"); if (!ctx) return src;
  ctx.drawImage(src, 0, 0);
  const im = ctx.getImageData(0, 0, w, h), d = im.data;
  for (let y = 0; y < h; y++) {
    const fy = Math.min(sh - 1.001, (y / h) * sh); const y0 = Math.floor(fy), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(sw - 1.001, (x / w) * sw); const x0 = Math.floor(fx), tx = fx - x0;
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        const a = bg[(y0 * sw + x0) * 3 + c], b = bg[(y0 * sw + x0 + 1) * 3 + c], e = bg[((y0 + 1) * sw + x0) * 3 + c], f = bg[((y0 + 1) * sw + x0 + 1) * 3 + c];
        const B = (a * (1 - tx) + b * tx) * (1 - ty) + (e * (1 - tx) + f * tx) * ty;
        let v = (d[i + c] / B) * 255;
        v = (v - 70) * (255 / (235 - 70)); // black point 70, white point 235
        d[i + c] = v < 0 ? 0 : v > 255 ? 255 : v;
      }
    }
  }
  ctx.putImageData(im, 0, 0);
  return out;
}
