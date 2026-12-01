"use client";
// On-device document scanner: finds a document in a photo and straightens it.
// Everything runs in the customer's browser with OpenCV.js - no photo leaves the
// phone for scanning, and no AI service is involved.

export type Pt = { x: number; y: number }; // normalized 0..1 of the image it came from
type Img = HTMLImageElement | ImageBitmap;

let cvReady: Promise<any> | null = null;
export function loadCv(): Promise<any> {
  if (!cvReady)
    cvReady = new Promise((res, rej) => {
      const w0 = window as any;
      if (w0.cv) { res(w0.cv && typeof w0.cv.then === "function" ? w0.cv.then((v: any) => v) : w0.cv); return; }
      const s = document.createElement("script");
      s.src = "/vendor/opencv.js";
      s.async = true;
      s.onload = async () => {
        try {
          const w = window as any;
          res(w.cv && typeof w.cv.then === "function" ? await w.cv : w.cv);
        } catch (e) { cvReady = null; rej(e); }
      };
      s.onerror = () => { cvReady = null; rej(new Error("opencv-load")); };
      document.head.appendChild(s);
    });
  return cvReady;
}

function toCanvas(img: Img, maxEdge: number): HTMLCanvasElement {
  const s = Math.min(1, maxEdge / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * s));
  c.height = Math.max(1, Math.round(img.height * s));
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

// Find the biggest 4-sided bright-ish region that looks like a document.
// Returns normalized corners (any order) or null when nothing convincing is found.
export function findDocument(cv: any, img: Img): Pt[] | null {
  const c = toCanvas(img, 900);
  const w = c.width, h = c.height;
  const src = cv.imread(c);
  const gray = new cv.Mat();
  const edges = new cv.Mat();
  const contours = new cv.MatVector();
  const hier = new cv.Mat();
  let best: Pt[] | null = null;
  try {
    cv.cvtColor(src, gray, cv.COLOR_RGBA2GRAY);
    cv.GaussianBlur(gray, gray, new cv.Size(5, 5), 0);
    cv.Canny(gray, edges, 40, 120);
    const kernel = cv.Mat.ones(3, 3, cv.CV_8U);
    cv.dilate(edges, edges, kernel);
    kernel.delete();
    cv.findContours(edges, contours, hier, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
    let bestArea = 0;
    for (let i = 0; i < contours.size(); i++) {
      const cnt = contours.get(i);
      const area = cv.contourArea(cnt);
      if (area > w * h * 0.15) {
        const peri = cv.arcLength(cnt, true);
        for (const eps of [0.02, 0.04, 0.06]) {
          const approx = new cv.Mat();
          cv.approxPolyDP(cnt, approx, eps * peri, true);
          if (approx.rows === 4 && cv.isContourConvex(approx) && area > bestArea) {
            bestArea = area;
            best = [];
            for (let j = 0; j < 4; j++) {
              const p = approx.intPtr(j, 0);
              best.push({ x: p[0] / w, y: p[1] / h });
            }
          }
          approx.delete();
          if (best && bestArea === area) break;
        }
      }
      cnt.delete();
    }
  } finally {
    src.delete(); gray.delete(); edges.delete(); contours.delete(); hier.delete();
  }
  return best;
}

// Order corners as top-left, top-right, bottom-right, bottom-left.
export function orderPts(pts: Pt[]): Pt[] {
  const bySum = [...pts].sort((a, b) => a.x + a.y - (b.x + b.y));
  const tl = bySum[0], br = bySum[3];
  const rest = bySum.slice(1, 3).sort((a, b) => a.x - a.y - (b.x - b.y));
  const tr = rest[1], bl = rest[0];
  return [tl, tr, br, bl];
}

// Perspective-crop the document out of img at print resolution. Returns a canvas.
export function warpDocument(cv: any, img: Img, pts: Pt[]): HTMLCanvasElement {
  const c = toCanvas(img, 2600);
  const w = c.width, h = c.height;
  const [tl, tr, br, bl] = orderPts(pts).map((p) => ({ x: p.x * w, y: p.y * h }));
  const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
  const W = Math.max(2, Math.round(Math.max(dist(br, bl), dist(tr, tl))));
  const H = Math.max(2, Math.round(Math.max(dist(tr, br), dist(tl, bl))));
  const src = cv.imread(c);
  const dst = new cv.Mat();
  const srcTri = cv.matFromArray(4, 1, cv.CV_32FC2, [tl.x, tl.y, tr.x, tr.y, br.x, br.y, bl.x, bl.y]);
  const dstTri = cv.matFromArray(4, 1, cv.CV_32FC2, [0, 0, W - 1, 0, W - 1, H - 1, 0, H - 1]);
  const M = cv.getPerspectiveTransform(srcTri, dstTri);
  try {
    cv.warpPerspective(src, dst, M, new cv.Size(W, H), cv.INTER_LINEAR, cv.BORDER_CONSTANT, new cv.Scalar(255, 255, 255, 255));
    const out = document.createElement("canvas");
    out.width = W; out.height = H;
    cv.imshow(out, dst);
    return out;
  } finally {
    src.delete(); dst.delete(); srcTri.delete(); dstTri.delete(); M.delete();
  }
}

export async function canvasToJpegFile(c: HTMLCanvasElement, name: string): Promise<File> {
  const blob: Blob = await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("encode-fail"))), "image/jpeg", 0.92));
  return new File([blob], name, { type: "image/jpeg" });
}
