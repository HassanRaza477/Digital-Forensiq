export type RiskLevel = "low" | "medium" | "high";

export interface Signal {
  id: string;
  label: string; // Roman Urdu text shown to the user
  points: number;
}

export interface CheckResult {
  risk: RiskLevel;
  score: number; // 0-100, a heuristic score, not a probability
  signals: Signal[];
  advice: string[];
  disclaimer: string;
}

export const DISCLAIMER =
  "Ye ek andaza hai, pakka saboot nahi. Shak ho to official helpline ya bank se khud confirm karein.";

export function levelFromScore(score: number): RiskLevel {
  if (score >= 50) return "high";
  if (score >= 20) return "medium";
  return "low";
}

export const ADVICE: Record<string, string> = {
  sensitive:
    "OTP, PIN, password ya CNIC kisi ko na den. Bank ya wallet company kabhi ye message ya call par nahi maangti.",
  link: "Link na kholein. Official app ya website khud type karke kholein.",
  fee: "Kisi bhi inaam, scheme ya job ke liye advance fee ya processing fee na bhejein.",
  threat:
    "Dhamki wale message par ghabrayein nahi. Bank ya idare ki official helpline par khud call karke poochein. Cyber crime ki shikayat ke liye FIA helpline 1991.",
  impersonation:
    "Ye link kisi mashhoor naam ki nakal lagta hai. Asli website ka address khud type karein.",
  edited:
    "Is image ke metadata mein editing software ka nishan mila hai. Asli transaction bank ya wallet app ke andar khud check karein.",
  screenshot_verify:
    "Screenshot aasani se edit ho sakta hai — ise kabhi payment ka pakka saboot na maanein. Hamesha apni official app ya bank statement check karein.",
  default: "Agar pakka yaqeen na ho to message ya link ko ignore karein aur kisi samajhdar shakhs se poochein.",
};

export function buildResult(signals: Signal[], extraAdviceKeys: string[] = []): CheckResult {
  const seen = new Set<string>();
  const unique = signals.filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true)));
  const score = Math.min(100, unique.reduce((sum, s) => sum + s.points, 0));
  const risk = levelFromScore(score);
  const keys = new Set(risk === "low" ? [] : extraAdviceKeys);
  if (risk !== "low" && keys.size === 0) keys.add("default");
  const advice = [...keys].map((k) => ADVICE[k]).filter(Boolean);
  return { risk, score, signals: unique, advice, disclaimer: DISCLAIMER };
}