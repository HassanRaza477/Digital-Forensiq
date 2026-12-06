import { NextResponse } from "next/server";
import { analyzeUrl, parseUserUrl, registrableDomain } from "@/lib/scam/linkRules";
import { traceRedirects } from "@/lib/scam/safeFetch";
import { fetchDomainAge, domainAgeSignals } from "@/lib/scam/domainAge";
import { checkSafeBrowsing } from "@/lib/scam/safeBrowsing";
import { clientIp, rateLimited } from "@/lib/scam/rateLimit";
import { buildResult, type Signal } from "@/lib/scam/types";

export const runtime = "nodejs";

export async function POST(req: Request) {
  if (rateLimited(clientIp(req))) {
    return NextResponse.json({ error: "Bohat zyada requests. Thori der baad dobara koshish karein." }, { status: 429 });
  }

  let body: { url?: unknown } | null = null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Request ka format ghalat hai." }, { status: 400 });
  }
  if (typeof body?.url !== "string" || !body.url.trim()) {
    return NextResponse.json({ error: "Pehle koi link daalein." }, { status: 400 });
  }
  const parsed = parseUserUrl(body.url);
  if (!parsed) {
    return NextResponse.json(
      { error: "Ye link sahi nahi lagta. Poora link (maslan https://example.com) daalein." },
      { status: 400 },
    );
  }

  const signals: Signal[] = analyzeUrl(parsed.url, parsed.schemeGiven);
  const trace = await traceRedirects(parsed.url);

  const startReg = registrableDomain(parsed.url.hostname);
  const finalReg = registrableDomain(trace.final.hostname);
  if (trace.hops.length > 1 && finalReg !== startReg) {
    signals.push({
      id: "redirect_cross",
      label: `Link aage ${trace.final.hostname} par le jata hai, jo shuru wale domain se alag hai.`,
      points: 10,
    });
    signals.push(...analyzeUrl(trace.final, true).filter((s) => s.id !== "no_https"));
  }

  // Level 2: external checks, run in parallel. Failures never break the main result.
  const isDomain = (d: string) => /^(?=.{4,253}$)([a-z0-9-]+\.)+[a-z][a-z0-9-]{1,}$/.test(d);
  const domains = [...new Set([startReg, finalReg])].filter(isDomain);
  const urls = [...new Set([parsed.url.href, trace.final.href])];
  const [ages, sb] = await Promise.all([
    Promise.all(domains.map((d) => fetchDomainAge(d))),
    checkSafeBrowsing(urls),
  ]);

  const domainAges = ages.filter((a): a is NonNullable<typeof a> => a !== null);
  for (const a of domainAges) signals.push(...domainAgeSignals(a));
  if (sb.status === "listed") {
    signals.push({
      id: "safe_browsing",
      label: "Google Safe Browsing ne is link ko khatarnak sites ki list mein paaya hai.",
      points: 60,
    });
  }

  const keys = signals.some((s) => s.id === "brand") ? ["impersonation", "link"] : ["link"];
  const result = buildResult(signals, keys);
  return NextResponse.json({
    ...result,
    finalUrl: trace.final.href,
    hops: trace.hops,
    note: trace.note ?? null,
    domainAges,
    domainAgeMissing: domains.filter((d) => !domainAges.some((a) => a.domain === d)),
    safeBrowsing: sb.status,
  });
}