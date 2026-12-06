import type { Signal } from "./types";

export interface DomainAge {
  domain: string;
  registeredAt: string; // ISO date
  ageDays: number;
}

/** Pure parser for an RDAP response. Returns null if no registration date is present. */
export function parseRdapRegistration(data: unknown, domain = "", now = Date.now()): DomainAge | null {
  const events = (data as { events?: unknown } | null)?.events;
  if (!Array.isArray(events)) return null;
  for (const e of events) {
    const ev = e as { eventAction?: unknown; eventDate?: unknown };
    if (ev.eventAction === "registration" && typeof ev.eventDate === "string") {
      const t = Date.parse(ev.eventDate);
      if (Number.isNaN(t)) return null;
      return {
        domain,
        registeredAt: new Date(t).toISOString(),
        ageDays: Math.max(0, Math.floor((now - t) / 86_400_000)),
      };
    }
  }
  return null;
}

const UA = "Mozilla/5.0 (compatible; ScamCheckerBot/1.0)";

/** Pure parser for IANA's RDAP bootstrap file (data.iana.org/rdap/dns.json): TLD -> RDAP base URL. */
export function parseBootstrap(data: unknown): Map<string, string> {
  const map = new Map<string, string>();
  const services = (data as { services?: unknown } | null)?.services;
  if (!Array.isArray(services)) return map;
  for (const svc of services) {
    if (!Array.isArray(svc) || !Array.isArray(svc[0]) || !Array.isArray(svc[1])) continue;
    const urls = svc[1].filter((u): u is string => typeof u === "string");
    const base = urls.find((u) => u.startsWith("https://"));
    if (!base) continue;
    for (const tld of svc[0]) {
      if (typeof tld === "string") map.set(tld.toLowerCase(), base.endsWith("/") ? base : `${base}/`);
    }
  }
  return map;
}

let bootstrapCache: Map<string, string> | null = null;

async function getBootstrap(): Promise<Map<string, string>> {
  if (bootstrapCache) return bootstrapCache;
  const res = await fetch("https://data.iana.org/rdap/dns.json", {
    headers: { "user-agent": UA },
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw new Error(`IANA bootstrap HTTP ${res.status}`);
  const map = parseBootstrap(await res.json());
  if (map.size > 0) bootstrapCache = map;
  return map;
}

async function tryRdap(url: string, domain: string): Promise<DomainAge | null> {
  try {
    const res = await fetch(url, {
      headers: { accept: "application/rdap+json", "user-agent": UA },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      console.warn(`[domainAge] ${domain}: ${new URL(url).host} returned HTTP ${res.status}`);
      return null;
    }
    const age = parseRdapRegistration(await res.json(), domain);
    if (!age) console.warn(`[domainAge] ${domain}: ${new URL(url).host} response had no registration date`);
    return age;
  } catch (e) {
    const why = e instanceof Error ? `${e.name}: ${e.message}` : "unknown error";
    console.warn(`[domainAge] ${domain}: ${new URL(url).host} request failed (${why})`);
    return null;
  }
}

/**
 * Looks up the registration date. First asks the registry's own RDAP server (found through
 * IANA's official bootstrap list), then falls back to the rdap.org redirector.
 * Returns null when no source has data (some country domains, e.g. .pk, may not).
 */
export async function fetchDomainAge(domain: string): Promise<DomainAge | null> {
  if (!/^(?=.{4,253}$)([a-z0-9-]+\.)+[a-z][a-z0-9-]{1,}$/.test(domain)) return null; // also blocks IPs (numeric TLDs)
  try {
    const tld = domain.split(".").pop() ?? "";
    const base = (await getBootstrap()).get(tld);
    if (base) {
      const age = await tryRdap(`${base}domain/${domain}`, domain);
      if (age) return age;
    }
  } catch (e) {
    const why = e instanceof Error ? e.message : "unknown error";
    console.warn(`[domainAge] ${domain}: bootstrap lookup failed (${why})`);
  }
  return tryRdap(`https://rdap.org/domain/${domain}`, domain);
}

export function domainAgeSignals(age: DomainAge): Signal[] {
  if (age.ageDays < 30) {
    return [{ id: `age_${age.domain}`, label: `${age.domain} sirf ${age.ageDays} din pehle bana hai (bohat naya domain).`, points: 30 }];
  }
  if (age.ageDays < 90) {
    return [{ id: `age_${age.domain}`, label: `${age.domain} 3 mahine se kam purana hai (${age.ageDays} din).`, points: 15 }];
  }
  return [];
}