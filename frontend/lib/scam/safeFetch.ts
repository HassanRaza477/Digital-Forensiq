import dns from "node:dns/promises";
import net from "node:net";

function isPrivateIPv4(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  );
}

function isPrivateIPv6(ip: string): boolean {
  const v = ip.toLowerCase();
  if (v === "::1" || v === "::") return true;
  if (/^f[cd]/.test(v) || /^fe[89ab]/.test(v)) return true;
  if (v.startsWith("::ffff:")) {
    const rest = v.slice(7);
    return net.isIPv4(rest) ? isPrivateIPv4(rest) : true;
  }
  return false;
}

async function hostIsPublic(host: string): Promise<boolean> {
  const h = host.replace(/^\[|\]$/g, "");
  if (net.isIPv4(h)) return !isPrivateIPv4(h);
  if (net.isIPv6(h)) return !isPrivateIPv6(h);
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return false;
  try {
    const addrs = await dns.lookup(h, { all: true });
    return (
      addrs.length > 0 &&
      addrs.every((a) => (a.family === 4 ? !isPrivateIPv4(a.address) : !isPrivateIPv6(a.address)))
    );
  } catch {
    return false;
  }
}

export interface TraceResult {
  hops: string[];
  final: URL;
  note?: string;
}

/**
 * Follows redirects manually (max 5 hops) so every hop can be checked first.
 * Blocks private/internal addresses (SSRF guard) and non-standard ports.
 * Known limit: DNS can change between our check and fetch's own lookup (DNS rebinding).
 */
export async function traceRedirects(start: URL, maxHops = 5): Promise<TraceResult> {
  const hops: string[] = [start.href];
  let current = start;
  for (let i = 0; i <= maxHops; i++) {
    if (current.port && current.port !== "80" && current.port !== "443") {
      return { hops, final: current, note: "Ghair mamooli port ki wajah se aage nahi dekha gaya." };
    }
    if (!(await hostIsPublic(current.hostname))) {
      return { hops, final: current, note: "Ye address public internet ka nahi, is liye aage nahi dekha gaya." };
    }
    let res: Response;
    try {
      res = await fetch(current, {
        method: "HEAD",
        redirect: "manual",
        signal: AbortSignal.timeout(4000),
        headers: { "user-agent": "Mozilla/5.0 (compatible; ScamCheckerBot/1.0)" },
      });
    } catch {
      return { hops, final: current, note: "Website se rabta nahi ho saka (band ho sakti hai ya jawab nahi diya)." };
    }
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      let next: URL;
      try {
        next = new URL(loc, current);
      } catch {
        return { hops, final: current, note: "Redirect ka address samajh nahi aaya." };
      }
      if (next.protocol !== "http:" && next.protocol !== "https:") {
        return { hops, final: current, note: "Redirect ghair mamooli protocol par ja raha hai." };
      }
      hops.push(next.href);
      current = next;
      continue;
    }
    return { hops, final: current };
  }
  return { hops, final: current, note: "Bohat zyada redirects hain (5 se zyada)." };
}