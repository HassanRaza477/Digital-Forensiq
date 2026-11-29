import { NextResponse } from "next/server";
import { analyzeMessage, withSafeBrowsing } from "@/lib/scam/messageRules";
import { checkSafeBrowsing, type SafeBrowsingStatus } from "@/lib/scam/safeBrowsing";
import { clientIp, rateLimited } from "@/lib/scam/rateLimit";

export const runtime = "nodejs";
const MAX_LEN = 2000;

export async function POST(req: Request) {
  if (rateLimited(`msg:${clientIp(req)}`)) {
    return NextResponse.json({ error: "Bohat zyada requests. Thori der baad dobara koshish karein." }, { status: 429 });
  }

  let body: { text?: unknown } | null = null;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Request ka format ghalat hai." }, { status: 400 });
  }
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) {
    return NextResponse.json({ error: "Pehle message ka text paste karein." }, { status: 400 });
  }
  if (text.length > MAX_LEN) {
    return NextResponse.json({ error: `Message ${MAX_LEN} huroof se chhota hona chahiye.` }, { status: 400 });
  }

  let result = analyzeMessage(text);
  let safeBrowsing: SafeBrowsingStatus | null = null;
  if (result.links.length > 0) {
    // One batched call for all links (max 5). Failure never breaks the main result.
    const sb = await checkSafeBrowsing(result.links.map((l) => l.url));
    safeBrowsing = sb.status;
    if (sb.status === "listed") result = withSafeBrowsing(result, sb.listedUrls);
  }
  return NextResponse.json({ ...result, safeBrowsing });
}