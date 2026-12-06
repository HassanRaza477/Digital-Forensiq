import { ADVICE, buildResult, type CheckResult, type Signal } from "./types";

export interface MetaInfo {
  make?: string;
  model?: string;
  software?: string;
  creatorTool?: string;
  modifyDate?: Date | null;
  originalDate?: Date | null;
}

export interface FileInfo {
  type: string; // MIME type
  size: number; // bytes
  width: number;
  height: number;
}

const EDITORS =
  /(adobe|photoshop|canva|picsart|snapseed|gimp|lightroom|pixlr|photopea|inshot|facetune|remini|paint\.net|microsoft paint|ms paint|\bpaint\b|affinity|figma|illustrator)/i;

const DAY_MS = 86_400_000;

/** Pure checks on metadata and basic image properties. No browser APIs, so it is easy to test. */
export function analyzeScreenshotInfo(meta: MetaInfo | null, file: FileInfo) {
  const signals: Signal[] = [];
  const notes: string[] = [];

  const hasMeta = !!meta && Object.values(meta).some((v) => v !== undefined && v !== null);
  if (!hasMeta) {
    notes.push(
      "Image mein metadata nahi mila. WhatsApp aur Facebook jaise apps ise hata dete hain, is liye iska koi matlab nahi nikalta.",
    );
  } else if (meta) {
    const tool = [meta.software, meta.creatorTool].find((v) => v && EDITORS.test(v));
    if (tool) {
      signals.push({
        id: "editor",
        label: `Metadata mein edit karne wali app ka naam hai: ${tool}.`,
        points: 35,
      });
    } else if (meta.software) {
      notes.push(`Metadata mein software: ${meta.software}.`);
    }

    const { modifyDate, originalDate } = meta;
    if (modifyDate && originalDate && Math.abs(modifyDate.getTime() - originalDate.getTime()) > DAY_MS) {
      signals.push({
        id: "date_mismatch",
        label: "Image ki edit hone ki date, original date se 1 din se zyada alag hai.",
        points: 15,
      });
    }

    if (meta.make || meta.model) {
      notes.push(
        "Camera ki maloomat maujood hain. Ye screenshot nahi, kisi camera se li gayi tasveer ho sakti hai (maslan kisi screen ki photo).",
      );
    }
  }

  if (Math.min(file.width, file.height) < 300) {
    signals.push({
      id: "tiny",
      label: "Image bohat chhoti hai, tafseel parhna aur parakhna mushkil hai.",
      points: 5,
    });
  }

  if (file.type === "image/jpeg") {
    notes.push(
      "JPEG format hai. Screenshots aam tor par PNG hote hain, lekin kai apps unhein JPEG bana deti hain. Neeche ELA heatmap sirf dekhne ke liye hai, score mein shamil nahi.",
    );
  } else {
    notes.push("PNG/WebP format hai. ELA is par bharosemand nahi, is liye heatmap nahi banaya gaya.");
  }

  return { signals, notes };
}

export function buildScreenshotResult(
  meta: MetaInfo | null,
  file: FileInfo,
): { result: CheckResult; notes: string[] } {
  const { signals, notes } = analyzeScreenshotInfo(meta, file);
  const keys = signals.some((s) => s.id === "editor") ? ["edited"] : [];
  const base = buildResult(signals, keys);
  // Always remind the user that a screenshot is not proof of payment.
  const advice = [ADVICE.screenshot_verify, ...base.advice];
  return { result: { ...base, advice }, notes };
}