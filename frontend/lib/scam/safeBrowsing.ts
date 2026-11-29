export type SafeBrowsingStatus = "listed" | "clear" | "unavailable" | "not_configured";

export interface SafeBrowsingResult {
  status: SafeBrowsingStatus;
  threats: string[];
  listedUrls: string[]; // the submitted URLs that matched
}

export function buildRequestBody(urls: string[]) {
  return {
    client: { clientId: "scam-checker", clientVersion: "1.0.0" },
    threatInfo: {
      threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"],
      platformTypes: ["ANY_PLATFORM"],
      threatEntryTypes: ["URL"],
      threatEntries: urls.map((url) => ({ url })),
    },
  };
}

/** Pure parser. An empty object ({}) means no match. */
export function parseResponse(data: unknown): SafeBrowsingResult {
  const matches = (data as { matches?: unknown } | null)?.matches;
  if (!Array.isArray(matches) || matches.length === 0) return { status: "clear", threats: [], listedUrls: [] };
  const threats = [...new Set(matches.map((m) => String((m as { threatType?: unknown }).threatType ?? "UNKNOWN")))];
  const listedUrls = [
    ...new Set(
      matches
        .map((m) => (m as { threat?: { url?: unknown } }).threat?.url)
        .filter((u): u is string => typeof u === "string"),
    ),
  ];
  return { status: "listed", threats, listedUrls };
}

/** The API key stays server-side (env var) and is never sent to the browser or logged. */
export async function checkSafeBrowsing(urls: string[]): Promise<SafeBrowsingResult> {
  const key = process.env.GOOGLE_SAFE_BROWSING_API_KEY;
  if (!key) return { status: "not_configured", threats: [], listedUrls: [] };
  try {
    const res = await fetch(
      `https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(buildRequestBody(urls)),
        signal: AbortSignal.timeout(4000),
      },
    );
    if (!res.ok) return { status: "unavailable", threats: [], listedUrls: [] };
    return parseResponse(await res.json());
  } catch {
    return { status: "unavailable", threats: [], listedUrls: [] };
  }
}