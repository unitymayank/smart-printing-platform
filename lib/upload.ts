export const MAX_FILES = 5;
export const MAX_BYTES = 20 * 1024 * 1024;
export const ALLOWED: Record<string, { ext: string; mime: string }> = {
  pdf: { ext: "pdf", mime: "application/pdf" },
  png: { ext: "png", mime: "image/png" },
  jpg: { ext: "jpg", mime: "image/jpeg" },
  jpeg: { ext: "jpg", mime: "image/jpeg" },
  docx: { ext: "docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
};
// Checks the real first bytes, not just the file name.
export function sniffOk(ext: string, b: Uint8Array): boolean {
  const s = (...x: number[]) => x.every((v, i) => b[i] === v);
  if (ext === "pdf") return s(0x25, 0x50, 0x44, 0x46);
  if (ext === "png") return s(0x89, 0x50, 0x4e, 0x47);
  if (ext === "jpg") return s(0xff, 0xd8, 0xff);
  if (ext === "docx") return s(0x50, 0x4b);
  return false;
}
