import type { Signal } from "./types";

const SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "cutt.ly", "rb.gy",
  "shorturl.at", "ow.ly", "tiny.cc", "rebrand.ly",
]);

const SUSPICIOUS_TLDS = [".xyz", ".top", ".click", ".icu", ".buzz", ".cfd", ".sbs", ".rest"];

const TWO_LEVEL_SUFFIXES = new Set([
  "com.pk", "gov.pk", "org.pk", "net.pk", "edu.pk", "co.uk", "com.au",
]);

// brand token -> official registrable domains
const BRANDS: Record<string, string[]> = {
  jazzcash: ["jazzcash.com.pk"],
  easypaisa: ["easypaisa.com.pk"],
  bisp: ["bisp.gov.pk", "8171.pk"],
  nadra: ["nadra.gov.pk"],
  hbl: ["hbl.com"],
  ubl: ["ubl.com.pk"],
  meezan: ["meezanbank.com"],
  sadapay: ["sadapay.pk"],
  nayapay: ["nayapay.com"],
  daraz: ["daraz.pk"],
  fbr: ["fbr.gov.pk"],
  sbp: ["sbp.org.pk"],
};

const BAIT_WORDS = ["login", "verify", "bonus", "claim", "reward", "update", "secure", "kyc", "prize", "gift"];

export function registrableDomain(host: string): string {
  const labels = host.split(".");
  if (labels.length <= 2) return host;
  const last2 = labels.slice(-2).join(".");
  return TWO_LEVEL_SUFFIXES.has(last2) ? labels.slice(-3).join(".") : last2;
}

/** Parses user input into an http(s) URL, or returns null. */
export function parseUserUrl(raw: string): { url: URL; schemeGiven: boolean } | null {
  const s = raw.trim();
  if (!s || s.length > 2048 || /\s/.test(s)) return null;
  const schemeGiven = /^[a-z][a-z0-9+.-]*:\/\//i.test(s);
  try {
    const url = new URL(schemeGiven ? s : `https://${s}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".") && !url.hostname.startsWith("[")) return null;
    return { url, schemeGiven };
  } catch {
    return null;
  }
}

/** Pure, offline checks on one URL. No network access. */
export function analyzeUrl(url: URL, schemeGiven = true): Signal[] {
  const out: Signal[] = [];
  const host = url.hostname.toLowerCase();
  const reg = registrableDomain(host);
  const add = (id: string, label: string, points: number) => out.push({ id, label, points });

  if (schemeGiven && url.protocol === "http:") {
    add("no_https", "Link https (mehfooz connection) nahi, sirf http hai.", 10);
  }
  if (SHORTENERS.has(host)) {
    add("shortener", "Chhota (shortened) link hai, asli jagah chhupi hui hai.", 20);
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[")) {
    add("ip_host", "Website ka naam nahi, seedha IP address hai.", 35);
  }
  if (url.username || url.password) {
    add("userinfo", "Link mein '@' ya login ka hissa hai jo asli jagah chhupane ke liye use hota hai.", 30);
  }
  if (SUSPICIOUS_TLDS.some((t) => host.endsWith(t))) {
    add("tld", "Aisa domain ending jo aksar scam sites par milta hai.", 15);
  }
  if ((host.match(/-/g) ?? []).length >= 3) {
    add("hyphens", "Domain mein bohat zyada hyphens (-) hain.", 10);
  }
  if (host.length > 40) {
    add("long_host", "Domain ka naam ghair mamooli tor par lamba hai.", 10);
  }
  if (host.split(".").length - reg.split(".").length >= 3) {
    add("subdomains", "Bohat zyada subdomains hain.", 10);
  }
  if (host.includes("xn--")) {
    add("punycode", "Domain mein ajeeb (nakli lagne wale) huroof ho sakte hain.", 20);
  }
  if (url.port && url.port !== "80" && url.port !== "443") {
    add("port", "Link ghair mamooli port istemal kar raha hai.", 10);
  }

  const tokens = host.split(/[^a-z0-9]+/).filter(Boolean);
  for (const [brand, official] of Object.entries(BRANDS)) {
    const hit = tokens.some((t) => t === brand || (brand.length >= 5 && t.includes(brand)));
    if (hit && !official.includes(reg)) {
      add("brand", `Ye "${brand}" ka naam istemal karta hai lekin uski official website nahi lagti (${official[0]}).`, 40);
      break;
    }
  }

  const haystack = `${host}${url.pathname}`.toLowerCase();
  if (BAIT_WORDS.some((w) => haystack.includes(w))) {
    add("bait", "Link mein login, verify, bonus ya claim jaise lalach/dabao wale alfaaz hain.", 10);
  }
  return out;
}