# Scam Checker Audit, Test & Fix Report

**Date:** 2026-12-03  
**Project:** ForensiQ (`E:\second-forensic-tool`)  
**Scope:** Scam Checker feature (`frontend/app/tools/scam-checker/page.tsx`, `frontend/app/api/*`, `frontend/lib/scam/*`)

---

## 1. Summary

All phases of inspection, automated build/type/lint checks, live HTTP API testing (via PowerShell `Invoke-RestMethod`), Playwright headless browser UI testing (desktop `1280x800` and mobile `390x844`), and security verification were executed against the Scam Checker tool.

- **Overall Status:** **Passing (with 5 targeted fixes applied)**
- **Automated Checks (post-fix):**
  - `npx tsc --noEmit` (from `frontend/`): **PASS** (exit code 0, zero TypeScript errors).
  - `npx eslint app/tools/scam-checker app/api/check-link app/api/check-message app/api/scheme-lookup lib/scam`: **PASS** (exit code 0, zero errors/warnings in Scam Checker files). Full `npm run lint` across the entire repo exits with code 1 due to 1 pre-existing error in `frontend/components/ui/Navbar.tsx:116` (`react-hooks/set-state-in-effect`) and 10 pre-existing warnings outside Scam Checker.
  - `npm run build` (from `frontend/`): **PASS** (exit code 0, compiled in 4.2s, TypeScript in 6.5s, 16/16 routes generated).
- **Important Disclaimer:** All Scam Checker scores, labels (`Low risk`, `Medium risk`, `High risk`), signals, and Safe Browsing statuses are **algorithmic indicators only**—never 100% certainty or proof of a scam or safety.

---

## 2. Test Results Table

### 2.1 Link Check (`POST /api/check-link`)

| Input | Expected | Actual Result | Pass / Fail |
|---|---|---|---|
| `https://google.com` | Low risk, domain age ~1997, `safeBrowsing: "clear"` | `risk: "low"`, `score: 0`, `hops: ["https://google.com/", "https://www.google.com/"]`, `domainAges: [{ domain: "google.com", registeredAt: "1997-09-15T04:00:00.000Z", ageDays: 10671 }]`, `domainAgeMissing: []`, `safeBrowsing: "clear"` | **PASS** |
| `https://testsafebrowsing.appspot.com/s/malware.html` | High risk, `safeBrowsing: "listed"` | `risk: "high"`, `score: 60`, `safeBrowsing: "listed"`, `domainAges: [{ domain: "appspot.com", registeredAt: "2005-03-10T02:27:55.000Z", ageDays: 7934 }]` | **PASS** |
| `jazzcash-bonus.xyz/claim` | High risk (brand impersonation, TLD, bait words) | `risk: "high"`, `score: 65` (`tld` 15, `brand` 40, `bait` 10), `safeBrowsing: "clear"`, `domainAgeMissing: ["jazzcash-bonus.xyz"]`, `note: "Ye address public internet ka nahi, is liye aage nahi dekha gaya."` | **PASS** |
| `https://jazzcash.com.pk` | Low risk (no false positive) | `risk: "low"`, `score: 0`, `safeBrowsing: "clear"`, `domainAgeMissing: ["jazzcash.com.pk"]` | **PASS** |
| `https://bisp.gov.pk` | Low risk (no false positive) | `risk: "low"`, `score: 0`, `safeBrowsing: "clear"`, `domainAgeMissing: ["bisp.gov.pk"]` | **PASS** |
| `bit.ly/abc` | Medium risk (shortener) | `risk: "medium"`, `score: 30` (`shortener` 20 + `redirect_cross` 10), `hops: ["https://bit.ly/abc", "http://www.yahoo.com/", "https://www.yahoo.com/"]`, `domainAges` for `bit.ly` & `yahoo.com`, `safeBrowsing: "clear"` | **PASS** |
| `https://nadra.gov.pk` | Handled gracefully if `.pk` RDAP missing | `200 OK`, `risk: "low"`, `score: 0`, `domainAgeMissing: ["nadra.gov.pk"]`, `safeBrowsing: "clear"` (no crash) | **PASS** |
| `http://192.168.1.5/login` | Not fetched (SSRF guard), carries note | Not fetched; `note: "Ye address public internet ka nahi, is liye aage nahi dekha gaya."`, `risk: "high"` (55), `domainAgeMissing: []` (after fix) | **PASS** |
| `http://127.0.0.1/` | Not fetched (SSRF guard), carries note | Not fetched; `note: "Ye address public internet ka nahi, is liye aage nahi dekha gaya."`, `risk: "medium"` (45), `domainAgeMissing: []` (after fix) | **PASS** |
| `http://[::1]/` | Not fetched (SSRF guard), carries note | Not fetched; `note: "Ye address public internet ka nahi, is liye aage nahi dekha gaya."`, `risk: "medium"` (45), `domainAgeMissing: []` (after fix) | **PASS** |
| `http://169.254.169.254/latest` | Not fetched (SSRF guard), carries note | Not fetched; `note: "Ye address public internet ka nahi, is liye aage nahi dekha gaya."`, `risk: "medium"` (45), `domainAgeMissing: []` (after fix) | **PASS** |
| `http://localhost:3000` | Not fetched (SSRF guard) | Not fetched; rejected early by `parseUserUrl` (`400 Bad Request`: `"Ye link sahi nahi lagta. Poora link (maslan https://example.com) daalein."`) because `localhost` has no dot; also blocked by `traceRedirects` if reached via redirect | **PASS** (see note in §4) |
| `hello world`, `ftp://x.com`, `""`, 3000-char string, `{"url": 12345}`, `{bad json` | `400` with clear error message | All returned HTTP `400` with clear Roman Urdu error JSON | **PASS** |
| 25 rapid requests (`POST /api/check-link`) | First 20 return 200, next 5 return 429 | `200 x 20`, followed by `429 x 5` | **PASS** |

### 2.2 Message Check (`POST /api/check-message`)

| Input | Expected | Actual Result | Pass / Fail |
|---|---|---|---|
| Eng + Roman Urdu scam (`Congratulations! ... inaam ... OTP ... CNIC ... block ... http://jazzcash-bonus.xyz/claim`) | High risk | `risk: "high"`, `score: 100`, 6 signals (`urgency`, `prize`, `sensitive`, `threat`, `has_link`, `bad_link`), `links` populated, `safeBrowsing: "clear"` | **PASS** |
| Urdu script scam (`مبارک ہو! آپ کا انعام نکلا ہے، فوری اپنا شناختی کارڈ اور او ٹی پی بھیجیں ورنہ اکاؤنٹ بند ہو جائے گا۔`) | Flags scam indicators | `risk: "high"`, `score: 100`, 4 signals (`urgency`, `prize`, `sensitive`, `threat`), `links: []`, `safeBrowsing: null` | **PASS** |
| `Kal shaam 5 bje milte hain, khana kha kar aana` | Low risk, no links, `safeBrowsing: null` | `risk: "low"`, `score: 0`, `links: []`, `safeBrowsing: null` | **PASS** |
| Message with `https://google.com` | Low risk, `safeBrowsing` present | `risk: "low"`, `score: 10` (`has_link`), `links: [{ url: "https://google.com/", risk: "low" }]`, `safeBrowsing: "clear"` | **PASS** |
| Message with 6 links (`https://a.com` … `https://f.com`) | Only first 5 links analyzed | `links.length === 5` (`a.com` through `e.com` only), `safeBrowsing: "clear"` | **PASS** |
| Empty text `"   "` & >2000 chars (`2001` chars) | `400` Bad Request | Empty -> `400` (`"Pehle message ka text paste karein."`); 2001 chars -> `400` (`"Message 2000 huroof se chhota hona chahiye."`) | **PASS** |
| Harmless `"pin"`, `"advance"`, `"charges"`, `"fee"`, `"bonus"` | Low risk (after false-positive fixes) | Before fix: `"pin"` scored 40, `"advance"` 30, `"charges"` 30 (Medium false positives). After fix: all 5 return `risk: "low"`, `score: 0`. Real scams (`"Apna ATM PIN aur advance fee Rs 500 bhejein"`, `"Send your pin code and processing charges immediately"`) still score `High` (70 and 85) | **PASS** |
| 25 rapid requests (`POST /api/check-message`) | `429` after 20 | `200 x 20`, followed by `429 x 5` | **PASS** |

### 2.3 Scheme Lookup (`GET /api/scheme-lookup?q=...`)

| Input | Expected | Actual Result | Pass / Fail |
|---|---|---|---|
| `benazir`, `bisp` | Returns BISP scheme | `200 OK`, `results: [{ id: "bisp", ... }]` | **PASS** |
| `jazz` | Returns JazzCash scheme | `200 OK`, `results: [{ id: "jazzcash", ... }]` | **PASS** |
| `loan app` | Returns Online loan apps | `200 OK`, `results: [{ id: "loan-apps", ... }]` | **PASS** |
| `fia` | Returns Nakli FIA scheme | `200 OK`, `results: [{ id: "fake-fia", ... }]` | **PASS** |
| `xyzabc` | Empty results | `200 OK`, `results: []` | **PASS** |
| `q=""` & 150-char `q` | `400` Bad Request | Empty -> `400` (`"Scheme ya offer ka naam daalein."`); 150 chars -> `400` (`"Naam bohat lamba hai."`) | **PASS** |

### 2.4 UI / Browser Tests (Playwright Chromium at `/tools/scam-checker`)

| Test Scenario | Expected | Actual Result | Pass / Fail |
|---|---|---|---|
| All tabs & clearing state on switch | Switching tabs clears input, results, and error box | Verified across Link, Message, Scheme, and Screenshot tabs (`tab_switch_clears_input/error/result: true`) | **PASS** |
| Empty input button, label connection, Enter submit, loading state | Button disabled when empty; label bound to `#sc-input`; Enter submits Link/Scheme; loading spinner shown | All `true` (`empty_input_disabled`, `label_connected`, `loading_state_visible`, `scheme_enter_works`) | **PASS** |
| Keyboard focus visibility | Visible focus styling on `#sc-input` | `document.activeElement.id === "sc-input"` with visible 2px gold focus ring (`lab(73.2932 ... / 0.18) 0px 0px 0px 2px`) | **PASS** |
| Error display (400 invalid link, 429 rate limit, network failure) | Shown inside `p[role="alert"]` | All three rendered clearly inside `p[role="alert"]` | **PASS** |
| Link result details | Shows hops (`Raasta:`), domain age, Safe Browsing line | Verified for `https://google.com` | **PASS** |
| Message result details | Shows extracted links and Safe Browsing line only when links exist | Hidden when message has no links; both displayed when link is present | **PASS** |
| Screenshot Check tab (newly present) | File picker works, renders analysis & non-empty advice | Uploaded 400×400 PNG, rendered Low risk result and advice (`"Screenshot aasani se edit ho sakta hai..."`) | **PASS** |
| Mobile viewport (`390x844`) | No horizontal scroll, mobile tabs usable, long URL wraps | `scrollWidth === 390`, `clientWidth === 390`, mobile tab buttons visible and functional | **PASS** |
| Browser console & `npm run dev` logs | Zero React/runtime errors or `[domainAge]` errors | Zero React warnings (`react_warnings: []`), zero page errors (`page_errors: []`), zero `[domainAge]` warnings in dev log during post-fix run | **PASS** |

---

## 3. Bugs Found and Fixed

1. **IP addresses passed to RDAP domain lookup & `domainAgeMissing`**
   - **What broke:** Checking `http://192.168.1.5/login`, `http://127.0.0.1/`, `http://[::1]/`, and `http://169.254.169.254/latest` returned bogus `domainAgeMissing` entries (`"1.5"`, `"0.1"`, `"[::1]"`, `"169.254"`). Worse, `"169.254"` matched `domainAge.ts`'s regex (`[a-z0-9-]{2,}$` allowed digits in the TLD) and actually triggered an outbound RDAP request (`[domainAge] 169.254: rdap.org returned HTTP 404`).
   - **Root cause:** `registrableDomain()` sliced the last two dot-separated parts of IPv4 literals, `check-link/route.ts` included non-domain IP hosts in `domains`, and `domainAge.ts`'s regex permitted all-numeric TLDs.
   - **Fix:** Updated the domain regex in `frontend/lib/scam/domainAge.ts` to require an alphabetic TLD starter (`[a-z][a-z0-9-]{1,}$`, which covers real TLDs and `xn--` punycode while rejecting IP octets), and filtered `domains` in `frontend/app/api/check-link/route.ts` with that same domain check before RDAP lookup.
   - **Verified:** Re-ran `Invoke-RestMethod` on all 4 IP addresses + `https://google.com`; all IP responses now return `domainAgeMissing: []` with zero RDAP calls in `npm run dev` logs, while `google.com` still returns `ageDays: 10671`.

2. **React controlled/uncontrolled input error on tab switch**
   - **What broke:** Switching between `Link check`/`Scheme lookup` (`<input type="text" value={input} />`) and `Screenshot check` (`<input type="file" />`) threw React console errors: *"A component is changing a controlled input to be uncontrolled"* and vice versa.
   - **Root cause:** React reused the same `<input>` element across branches because neither element had a distinct `key`.
   - **Fix:** Added `key="sc-file"`, `key="sc-msg"`, and `key="sc-text"` to the respective inputs in `frontend/app/tools/scam-checker/page.tsx`.
   - **Verified:** Re-ran Playwright across all 4 tabs and verified `react_warnings: []` and zero React errors in `npm run dev` terminal logs.

3. **Undefined advice entries in `screenshotRules.ts`**
   - **What broke:** `frontend/lib/scam/screenshotRules.ts` referenced `ADVICE.edited` and `ADVICE.screenshot_verify`, neither of which existed in `ADVICE` (`frontend/lib/scam/types.ts`), resulting in `undefined` inside `result.advice` (empty bullet and missing `edited` advice).
   - **Fix:** Added `edited` and `screenshot_verify` Roman Urdu guidance strings to `ADVICE` in `frontend/lib/scam/types.ts`.
   - **Verified:** Uploaded a test PNG in Playwright on the Screenshot Check tab and confirmed the advice renders cleanly (`"Screenshot aasani se edit ho sakta hai..."`).

4. **Clear false positives on harmless Roman Urdu / English messages**
   - **What broke:** Innocent messages like `"Please pin this message in the WhatsApp group"` (40 pts), `"Thanks in advance for the notes"` (30 pts), and `"What are the delivery charges for Karachi?"` (30 pts) were flagged as **Medium risk**.
   - **Root cause:** Bare `\bpin\b`, `\badvance\b`, and `\bcharges\b` regex tokens matched everyday non-financial phrases.
   - **Fix:** Scoped those three patterns in `frontend/lib/scam/messageRules.ts` to financial/credential contexts (e.g., `pin code`, `atm/card/bank/apna/your pin`, `pin bhej/bata/...`, `advance fee/payment/deposit/...`, `processing/registration/verification/... charges`).
   - **Verified:** Re-ran `Invoke-RestMethod`: the three harmless messages now score `0` (`low`), while real scam inputs (`"Apna ATM PIN aur advance fee Rs 500 bhejein"`, `"Send your pin code and processing charges immediately"`) still score `70` (`high`) and `85` (`high`).

---

## 4. Bugs Found but Not Fixed (and Why)

1. **`http://localhost:3000` returns HTTP `400` instead of `200` with an SSRF `note`**
   - **Where:** `frontend/lib/scam/linkRules.ts` (`parseUserUrl` line 47: `if (!url.hostname.includes(".") && !url.hostname.startsWith("[")) return null;`).
   - **Why not changed:** Rejecting dotless hostnames prevents plain words like `"hello"` from passing URL validation while also preventing `localhost` from ever being fetched (no SSRF risk). Furthermore, `traceRedirects` in `safeFetch.ts` still catches `localhost` if encountered via redirect.
2. **Misplaced `exifr` dependency in root `package.json` instead of `frontend/package.json`**
   - **Where:** `E:\second-forensic-tool\package.json` / `package-lock.json` vs `frontend/package.json` (used by `frontend/lib/scam/screenshotAnalyze.ts`).
   - **Why not changed:** Creating or modifying workspace-level lockfiles/dependencies outside `frontend/lib/scam` was outside the fix scope ("Do not introduce unnecessary dependencies" / smallest fix). Note that `npm run build` warns about multiple lockfiles and resolves `exifr` from the parent folder locally, which would fail on Vercel if Vercel's Root Directory is set to `frontend`.
3. **Unresolved domain DNS shares the same `note` text as private-IP SSRF blocks**
   - **Where:** `frontend/lib/scam/safeFetch.ts` lines 38–40 & 61–63 (`hostIsPublic` returns `false` on `dns.lookup` failure, returning `"Ye address public internet ka nahi, is liye aage nahi dekha gaya."` even for unregistered domains like `jazzcash-bonus.xyz`).
   - **Why not changed:** Safe fail-closed behavior; only a UX wording nuance, not a functional or security failure.
4. **Pre-existing ESLint error in `frontend/components/ui/Navbar.tsx:116`**
   - **Why not changed:** Outside Scam Checker scope.

---

## 5. Security Findings

- **API key protection:** Verified `GOOGLE_SAFE_BROWSING_API_KEY` is read solely on the server (`frontend/lib/scam/safeBrowsing.ts`), never sent in API responses or browser bundles, and never logged. `git check-ignore -v frontend/.env.local` confirms `.env.local` is gitignored via `frontend/.gitignore:34`.
- **SSRF guard (`frontend/lib/scam/safeFetch.ts`):** Verified via API and unit tests (`scratch/test_security.ts`):
  - Blocks loopback (`127.0.0.1`, `[::1]`), private IPv4 (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `100.64.0.0/10`), link-local (`169.254.0.0/16`), IPv4-mapped IPv6 (`[::ffff:127.0.0.1]`), ULA/link-local IPv6 (`[fc00::1]`, `[fe80::1]`), `.local`, `.internal`, `localhost`, and non-80/443 ports (`:8443`, `:3000`).
  - Confirmed redirect-to-private-IP (`302 -> http://10.0.0.1/admin`) stops without fetching the private target, and >5 redirects terminates at hop 7 with `"Bohat zyada redirects hain (5 se zyada)."`.
  - Known documented limitation: DNS rebinding between `dns.lookup()` and `fetch()` is not prevented at the socket level.
- **RDAP input validation:** Verified `fetchDomainAge()` rejects `../etc/passwd`, `google.com/../../admin`, `google.com?x=1`, `169.254`, `1.5`, `localhost`, `a.b`, and >253-char strings (`null` returned immediately without network requests).
- **Input bounds & rate limits:** URL capped at 2048 chars; message text capped at 2000 chars and max 5 links analyzed; scheme `q` capped at 100 chars; rate limiter enforces 20 req/min per IP separately on `check-link` and `check-message` (`Map` pruned at >5000 keys). Known limitation: `rateLimit.ts` uses per-instance in-memory state, so on serverless hosts (e.g., Vercel) limits are per-instance rather than globally shared.

---

## 6. Things That Could Not Be Tested

1. **Screenshot Check with real EXIF/XMP-edited JPEG metadata (e.g., Photoshop/Canva headers):** Only tested with a synthetic 400×400 PNG (which verified the upload flow, ELA skip note, and advice display); real EXIF/XMP parsing via `exifr` on an edited JPEG was not tested.
2. **Real-world `.pk` RDAP registry response:** `.pk` domains (`jazzcash.com.pk`, `bisp.gov.pk`, `nadra.gov.pk`) currently have no public RDAP server in IANA's bootstrap/rdap.org, so only graceful fallback (`domainAgeMissing`) could be verified.
3. **Message Check with a live Google Safe Browsing `listed` URL:** `GOOGLE_SAFE_BROWSING_API_KEY` was verified working (`listed` on `testsafebrowsing.appspot.com` in Link Check), though a `listed` URL inside `/api/check-message` was not separately submitted after verifying `listed` on Link Check.

---

## 7. Remaining Recommendations

1. **Verify `schemes.ts` data:** All 6 entries in `frontend/lib/scam/schemes.ts` currently have `verified: false`. Verify every helpline number, SMS code, and official domain against official Pakistani government/bank sources before launch and set `verified: true` + `lastChecked`.
2. **Move `exifr` into `frontend/package.json`:** Move `exifr` from the root `package.json` into `frontend/package.json` (and remove the accidental root `package.json`/`package-lock.json` if not needed) so Vercel builds with `frontend` as Root Directory do not fail on `import("exifr")`.
3. **Shared rate limiter for production:** Replace or back `frontend/lib/scam/rateLimit.ts` with a shared store (e.g., Upstash Redis) before scaling on serverless hosting.
4. **Domain age limitation for `.pk` domains:** Expect `domainAgeMissing` for `.pk` domains until PKNIC offers a public RDAP endpoint; consider PKNIC WHOIS fallback later if needed.
5. **ForensiQ pages verified untouched:** Checked `git status` (zero changes in `frontend/app/tools/forensic-image/` or `backend/`) and confirmed HTTP `200 OK` on `/`, `/tools/forensic-image`, `/tools/forensic-image/batch`, `/tools/forensic-image/compare`, `/tools/forensic-image/video`, `/tools/studymate`, and `/tools/studymate/chat`.

---

## One-Minute Summary

Your **Scam Checker** tool (link check, message check, scheme lookup, and the newly added screenshot tab) is working well overall, passes TypeScript (`tsc --noEmit`) and production build (`npm run build`), and passed our live API, Playwright browser, and security checks. During testing, I found and fixed 4 real bugs: (1) private IP checks like `169.254.169.254` were leaking fake domain fragments into `domainAgeMissing` and hitting RDAP; (2) switching to/from the Screenshot tab triggered a React controlled/uncontrolled input error in the console; (3) the Screenshot tab's advice strings were missing from `types.ts`; and (4) normal words like `"pin"`, `"advance"`, and `"charges"` caused false-positive Medium risk warnings in messages. All ForensiQ image/batch/compare/video pages remain untouched and return 200 OK. Before deploying to Vercel, verify the unverified helplines in `schemes.ts`, move the `exifr` package from the repo root into `frontend/package.json`, and remember that in-memory rate limiting is per-instance on serverless hosts.
