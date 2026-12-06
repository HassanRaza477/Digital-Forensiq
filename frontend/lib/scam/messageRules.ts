import type { Signal } from "./types";
import { analyzeUrl, parseUserUrl } from "./linkRules";
import { ADVICE, buildResult, levelFromScore, type CheckResult, type RiskLevel } from "./types";

interface Rule {
  id: string;
  label: string;
  points: number;
  pattern: RegExp;
  advice?: string;
}

// Keywords cover English, Roman Urdu and Urdu script.
const RULES: Rule[] = [
  {
    id: "urgency",
    label: "Jaldi ka dabao hai (abhi, fori, 24 ghante mein).",
    points: 15,
    pattern: /\b(urgent|immediately|last chance|act now|within \d+\s*(hours?|hrs?)|abhi|fori|jaldi|24 ghante)\b|فوری|جلدی|فوراً/i,
  },
  {
    id: "prize",
    label: "Inaam, lottery ya bonus ka lalach diya ja raha hai.",
    points: 25,
    pattern: /\b(congratulations|winner|you (have )?won|lottery|prize|inaam|inam|jeet(a|e|i)?|lucky draw)\b|انعام|مبارک ہو|لاٹری/i,
  },
  {
    id: "sensitive",
    label: "OTP, PIN, password, CNIC ya card ki maloomat maangi ja rahi hain.",
    points: 40,
    pattern: /\b(otp|pin\s*code|(?:atm|card|bank|wallet|apna|your|secret|enter|4[- ]?digit)\s+pin|pin\s+(?:bhej\w*|bata\w*|share|send|daal\w*|likh\w*|number)|mpin|tpin|cvv|password|cnic|card number|account number|verification code)\b|شناختی کارڈ|پاس ورڈ|او ٹی پی/i,
    advice: "sensitive",
  },
  {
    id: "fee",
    label: "Pehle paise ya fee bhejne ko kaha ja raha hai.",
    points: 30,
    pattern: /\b(processing fee|registration fee|advance\s+(?:fee|payment|deposit|paise|paisay|money|rakam|raqam)|security deposit|send (rs\.?|money)|paisay bhej|paise bhej|(?:processing|registration|verification|activation|transfer|tax|extra)\s+charges)\b|فیس|رقم بھیجیں/i,
    advice: "fee",
  },
  {
    id: "threat",
    label: "Account band hone ya qanooni karwai ki dhamki hai.",
    points: 25,
    pattern: /\b(account (will be |has been )?(blocked|suspended|closed|deactivated)|sim (will be )?(blocked|block)|legal action|arrest|band ho (jaye|jayega|jaega)|block ho)\b|بند ہو|گرفتار/i,
    advice: "threat",
  },
  {
    id: "job",
    label: "Ghar baithay asaan kamaai ya online job ka daawa hai.",
    points: 20,
    pattern: /\b(work from home|online job|daily income|earn (rs\.?|money) daily|part[- ]time job|like and subscribe|ghar baithay)\b|گھر بیٹھے/i,
  },
];

const SCHEMES = /\b(bisp|ehsaas|benazir|kafaalat|nadra)\b/i;
const URL_RE = /(?:https?:\/\/|www\.)[^\s<>"')]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|net|org|xyz|top|click|icu|buzz|cfd|sbs|pk|co|me|link)\b(?:\/[^\s<>"')]*)?/gi;

export interface LinkSummary {
  url: string;
  risk: RiskLevel;
  signals: Signal[];
}

export interface MessageResult extends CheckResult {
  links: LinkSummary[];
}

export function analyzeMessage(text: string): MessageResult {
  const signals: Signal[] = [];
  const adviceKeys: string[] = [];

  for (const rule of RULES) {
    if (rule.pattern.test(text)) {
      signals.push({ id: rule.id, label: rule.label, points: rule.points });
      if (rule.advice) adviceKeys.push(rule.advice);
    }
  }

  const found = [...new Set(text.match(URL_RE) ?? [])].slice(0, 5);
  const links: LinkSummary[] = [];
  for (const raw of found) {
    const parsed = parseUserUrl(raw.replace(/[.,;!?]+$/, ""));
    if (!parsed) continue;
    const s = analyzeUrl(parsed.url, parsed.schemeGiven);
    const score = Math.min(100, s.reduce((n, x) => n + x.points, 0));
    links.push({ url: parsed.url.href, risk: levelFromScore(score), signals: s });
  }

  if (links.length > 0) {
    signals.push({ id: "has_link", label: "Message mein link maujood hai.", points: 10 });
    adviceKeys.push("link");
    if (links.some((l) => l.risk === "high")) {
      signals.push({ id: "bad_link", label: "Message ka kam az kam ek link bohat shak wala hai.", points: 30 });
      adviceKeys.push("impersonation");
    } else if (links.some((l) => l.risk === "medium")) {
      signals.push({ id: "odd_link", label: "Message ka ek link shak wala lagta hai.", points: 15 });
    }
  }

  if (SCHEMES.test(text) && signals.some((s) => ["has_link", "fee", "sensitive"].includes(s.id))) {
    signals.push({
      id: "scheme_pattern",
      label: "Kisi sarkari scheme ka naam hai aur saath link, fee ya OTP maanga ja raha hai.",
      points: 20,
    });
  }

  return { ...buildResult(signals, adviceKeys), links };
}

const SB_LABEL = "Google Safe Browsing ne message ke ek link ko khatarnak sites ki list mein paaya hai.";

/** Adds a Safe Browsing hit to an existing message result and recomputes the risk. */
export function withSafeBrowsing(r: MessageResult, listedUrls: string[]): MessageResult {
  const signals: Signal[] = [...r.signals, { id: "safe_browsing", label: SB_LABEL, points: 60 }];
  const score = Math.min(100, signals.reduce((n, s) => n + s.points, 0));
  const links = r.links.map((l) =>
    listedUrls.includes(l.url)
      ? { ...l, risk: "high" as RiskLevel, signals: [...l.signals, { id: "safe_browsing", label: SB_LABEL, points: 60 }] }
      : l,
  );
  const advice = [...new Set([...r.advice, ADVICE.link])];
  return { ...r, signals, score, risk: levelFromScore(score), links, advice };
}