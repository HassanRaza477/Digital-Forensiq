import type { MetaInfo } from "./screenshotRules";

// Browser-only helpers (they use createImageBitmap and canvas). Never import these in an API route.
const MAX_PIXELS = 40_000_000;

export async function loadImageSize(file: File): Promise<{ width: number; height: number }> {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file);
  } catch {
    throw new Error("Ye image khul nahi saki. Koi aur image try karein.");
  }
  const { width, height } = bmp;
  bmp.close();
  if (width * height > MAX_PIXELS) throw new Error("Image bohat bari hai (40 megapixel se zyada).");
  return { width, height };
}

const asDate = (v: unknown): Date | null => (v instanceof Date && !Number.isNaN(v.getTime()) ? v : null);
const asStr = (v: unknown): string | undefined => (typeof v === "string" && v.trim() ? v.trim() : undefined);

export async function readMetadata(file: File): Promise<MetaInfo | null> {
  try {
    const { parse } = await import("exifr"); // loaded only when needed
    const d = (await parse(file, { xmp: true, mergeOutput: true })) as
      | Record<string, unknown>
      | undefined;
    if (!d) return null;
    return {
      make: asStr(d.Make),
      model: asStr(d.Model),
      software: asStr(d.Software),
      creatorTool: asStr(d.CreatorTool),
      modifyDate: asDate(d.ModifyDate),
      originalDate: asDate(d.DateTimeOriginal),
    };
  } catch {
    return null; // unsupported format or no metadata
  }
}

/**
 * Error Level Analysis for visual inspection only: re-saves the image as JPEG (quality 0.9) and
 * returns a grayscale PNG data URL of the amplified difference. Not used for scoring, because
 * text and sharp edges in screenshots look "hot" even in untouched images.
 */
export async function computeElaHeatmap(file: File, maxSide = 2000): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const h = Math.max(1, Math.round(bmp.height * scale));

  const c1 = document.createElement("canvas");
  c1.width = w;
  c1.height = h;
  const x1 = c1.getContext("2d");
  if (!x1) throw new Error("Canvas available nahi hai.");
  x1.drawImage(bmp, 0, 0, w, h);
  bmp.close();

  const blob = await new Promise<Blob | null>((res) => c1.toBlob(res, "image/jpeg", 0.9));
  if (!blob) throw new Error("ELA ke liye image dobara save nahi ho saki.");
  const resaved = await createImageBitmap(blob);

  const c2 = document.createElement("canvas");
  c2.width = w;
  c2.height = h;
  const x2 = c2.getContext("2d");
  if (!x2) throw new Error("Canvas available nahi hai.");
  x2.drawImage(resaved, 0, 0, w, h);
  resaved.close();

  const a = x1.getImageData(0, 0, w, h).data;
  const b = x2.getImageData(0, 0, w, h).data;
  const out = x1.createImageData(w, h);
  const AMPLIFY = 20;
  for (let i = 0; i < a.length; i += 4) {
    const d = (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])) / 3;
    const v = Math.min(255, d * AMPLIFY);
    out.data[i] = out.data[i + 1] = out.data[i + 2] = v;
    out.data[i + 3] = 255;
  }
  x1.putImageData(out, 0, 0);
  return c1.toDataURL("image/png");
}