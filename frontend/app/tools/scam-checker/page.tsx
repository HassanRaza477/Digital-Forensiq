'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { CheckResult, RiskLevel, Signal } from '@/lib/scam/types';
import type { Scheme } from '@/lib/scam/schemes';
import { buildScreenshotResult } from '@/lib/scam/screenshotRules';
import { computeElaHeatmap, loadImageSize, readMetadata } from '@/lib/scam/screenshotAnalyze';

type Tab = 'link' | 'message' | 'scheme' | 'screenshot';
type LinkResult = CheckResult & {
  finalUrl: string;
  hops: string[];
  note: string | null;
  domainAges?: { domain: string; registeredAt: string; ageDays: number }[];
  domainAgeMissing?: string[];
  safeBrowsing?: 'listed' | 'clear' | 'unavailable' | 'not_configured';
};
type MessageResult = CheckResult & {
  links: { url: string; risk: RiskLevel; signals: Signal[] }[];
  safeBrowsing?: LinkResult['safeBrowsing'] | null;
};

const SB_TEXT: Record<NonNullable<LinkResult['safeBrowsing']>, string> = {
  listed: 'Google Safe Browsing: khatarnak list mein paya gaya.',
  clear: 'Google Safe Browsing: list mein nahi mila (iska matlab ye nahi ke link mehfooz hai).',
  unavailable: 'Google Safe Browsing: is waqt check nahi ho saka.',
  not_configured: 'Google Safe Browsing: abhi on nahi hai.',
};

const TABS: { id: Tab; label: string; description: string; number: string }[] = [
  { id: 'link', label: 'Link check', description: 'Inspect suspicious URLs', number: '01' },
  { id: 'message', label: 'Message check', description: 'Review SMS and chat text', number: '02' },
  { id: 'scheme', label: 'Scheme lookup', description: 'Search offers and programs', number: '03' },
  { id: 'screenshot', label: 'Screenshot check', description: 'Inspect receipts and chats', number: '04' },
];

const RISK_STYLE: Record<RiskLevel, { text: string; dot: string; label: string }> = {
  low: { text: 'text-white/75', dot: 'bg-white', label: 'Low risk' },
  medium: { text: 'text-white/75', dot: 'bg-white/55', label: 'Medium risk' },
  high: { text: 'text-white', dot: 'bg-white/85', label: 'High risk' },
};

async function callApi<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, init);
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? 'Kuch ghalat ho gaya. Dobara koshish karein.');
  return data as T;
}

function ArrowUpRight() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
      <path d="M3 11L11 3M4 3H11V10" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ResultCard({ r }: { r: CheckResult }) {
  const s = RISK_STYLE[r.risk];

  return (
    <section className="mt-8 rounded-2xl border border-white/[0.14] bg-[#0a0a0c] p-5 shadow-[0_20px_60px_rgba(0,0,0,0.28)] sm:p-7" aria-live="polite">
      <div className="flex flex-col justify-between gap-4 border-b border-white/[0.1] pb-5 sm:flex-row sm:items-start">
        <div>
          <p className="text-[10px] uppercase tracking-[0.18em] text-white/35">Analysis result</p>
          <div className="mt-2 flex items-center gap-3">
            <span className={`h-2.5 w-2.5 rounded-full ${s.dot} shadow-[0_0_12px_rgba(255,255,255,0.35)]`} />
            <h2 className={`font-serif text-3xl ${s.text}`}>{s.label}</h2>
          </div>
        </div>

        <div className="rounded-full border border-white/[0.13] bg-white/[0.04] px-3 py-1.5 text-xs text-white/55">
          Score <span className="font-mono text-white/80">{r.score}/100</span>
        </div>
      </div>

      {r.signals.length === 0 ? (
        <div className="mt-5 rounded-xl border border-white/[0.1] bg-white/[0.025] p-4">
          <p className="text-sm text-white/70">Koi shak wala nishan nahi mila.</p>
        </div>
      ) : (
        <div className="mt-5">
          <p className="text-[10px] uppercase tracking-[0.15em] text-white/35">Detected signals</p>
          <ul className="mt-3 space-y-2">
            {r.signals.map((x) => (
              <li key={x.id} className="flex items-start gap-3 rounded-xl border border-white/[0.08] bg-white/[0.025] px-4 py-3 text-sm text-white/70">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-white/65" />
                <span>{x.label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {r.advice.length > 0 && (
        <div className="mt-6 rounded-xl border border-white/[0.1] bg-white/[0.035] p-4">
          <h3 className="text-[10px] uppercase tracking-[0.15em] text-white/40">Ab kya karein</h3>
          <ul className="mt-3 space-y-2 text-sm text-white/70">
            {r.advice.map((a) => <li key={a} className="flex gap-2"><span className="text-white/35">→</span><span>{a}</span></li>)}
          </ul>
        </div>
      )}

      <p className="mt-6 border-t border-white/[0.1] pt-4 text-xs leading-5 text-white/35">{r.disclaimer}</p>
    </section>
  );
}

function ErrorBox({ message }: { message: string }) {
  return (
    <p role="alert" className="mt-6 rounded-xl border border-white/[0.18] bg-white/[0.05] p-4 text-sm text-white/75">
      {message}
    </p>
  );
}

const inputCls = 'w-full rounded-xl border border-white/[0.14] bg-black px-4 py-3.5 text-sm text-white outline-none transition-colors placeholder:text-white/25 focus:border-white/40 focus:ring-2 focus:ring-[#d4af37]/[0.18]';
const btnCls = 'mt-5 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#d4af37] px-6 text-sm font-semibold text-black transition-all hover:-translate-y-0.5 hover:bg-[#e4c35a] hover:shadow-[0_12px_30px_rgba(212,175,55,0.2)] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:translate-y-0 disabled:hover:shadow-none';

export default function ScamCheckerPage() {
  const [tab, setTab] = useState<Tab>('link');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkRes, setLinkRes] = useState<LinkResult | null>(null);
  const [msgRes, setMsgRes] = useState<MessageResult | null>(null);
  const [schemeRes, setSchemeRes] = useState<Scheme[] | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [shotRes, setShotRes] = useState<{ result: CheckResult; notes: string[]; heatmap: string | null; preview: string } | null>(null);

  function switchTab(t: Tab) {
    setTab(t);
    setInput('');
    setError(null);
    setLinkRes(null);
    setMsgRes(null);
    setSchemeRes(null);
    setFile(null);
    setShotRes((prev) => {
      if (prev) URL.revokeObjectURL(prev.preview);
      return null;
    });
  }

  async function analyzeShot() {
    const f = file;
    if (!f) throw new Error('Pehle screenshot chunein.');
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) throw new Error('Sirf PNG, JPEG ya WebP image chunein.');
    if (f.size > 10 * 1024 * 1024) throw new Error('Image 10 MB se chhoti honi chahiye.');
    const [meta, size] = await Promise.all([readMetadata(f), loadImageSize(f)]);
    const heatmap = f.type === 'image/jpeg' ? await computeElaHeatmap(f).catch(() => null) : null;
    const { result, notes } = buildScreenshotResult(meta, { type: f.type, size: f.size, width: size.width, height: size.height });
    const preview = URL.createObjectURL(f);
    setShotRes((prev) => {
      if (prev) URL.revokeObjectURL(prev.preview);
      return { result, notes, heatmap, preview };
    });
  }

  async function run() {
    setLoading(true);
    setError(null);
    try {
      if (tab === 'link') {
        setLinkRes(await callApi<LinkResult>('/api/check-link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: input }) }));
      } else if (tab === 'message') {
        setMsgRes(await callApi<MessageResult>('/api/check-message', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: input }) }));
      } else if (tab === 'screenshot') {
        await analyzeShot();
      } else {
        const d = await callApi<{ results: Scheme[] }>(`/api/scheme-lookup?q=${encodeURIComponent(input)}`);
        setSchemeRes(d.results);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kuch ghalat ho gaya.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen overflow-hidden bg-black text-white">
      <div className="pointer-events-none fixed inset-0 opacity-[0.035] [background-image:linear-gradient(rgba(255,255,255,.8)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.8)_1px,transparent_1px)] [background-size:48px_48px]" />

      <div className="relative mx-auto flex min-h-screen max-w-[1500px]">
        {/* Scam checker sidebar */}
        <aside className="hidden w-[250px] shrink-0 border-r border-white/[0.1] px-4 py-8 lg:block">
          <Link href="/tools/scam-checker" className="mb-10 flex items-center gap-3 px-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-sm font-bold text-black">SC</span>
            <span className="font-display text-lg font-semibold tracking-tight text-white">Scam Checker</span>
          </Link>

          <div className="mb-5 px-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#b89a38]">Checker tools</p>
            <p className="mt-2 text-xs leading-5 text-white/30">Choose what you want to inspect.</p>
          </div>

          <nav className="space-y-1.5" aria-label="Scam checker tools">
            {TABS.map((tool) => {
              const active = tab === tool.id;
              return (
                <button key={tool.id} type="button" onClick={() => switchTab(tool.id)} aria-current={active ? 'page' : undefined} className={`group relative flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition-all ${active ? 'border-[#d4af37]/40 bg-[#d4af37]/[0.12] text-[#f0d675]' : 'border-transparent text-white/50 hover:border-white/[0.1] hover:bg-white/[0.045] hover:text-white'}`}>
                  <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border font-mono text-xs ${active ? 'border-[#d4af37] bg-[#d4af37] text-black' : 'border-white/[0.12] bg-white/[0.04] text-white/55 group-hover:text-white'}`}>{tool.number}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-medium">{tool.label}</span><span className="mt-1 block truncate text-[10px] text-white/30">{tool.description}</span></span>
                  {active && <span className="absolute bottom-3 left-0 top-3 w-[2px] rounded-r-full bg-[#d4af37]" />}
                </button>
              );
            })}
          </nav>

          <div className="mt-10 rounded-2xl border border-white/[0.1] bg-white/[0.035] p-4">
            <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-[#d4af37] shadow-[0_0_14px_rgba(212,175,55,0.6)]" /><span className="text-[10px] font-medium uppercase tracking-[0.14em] text-white/55">System ready</span></div>
            <p className="mt-3 text-xs leading-5 text-white/30">Signals guidance provide karte hain. Official sources se verify karein.</p>
          </div>
        </aside>

        <div className="min-w-0 flex-1 px-5 py-8 sm:px-8 lg:px-12 lg:py-12">
          {/* Mobile checker tools */}
          <div className="mb-7 lg:hidden">
            <div className="mb-3 flex items-center justify-between"><span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/35">Checker tools</span><span className="text-[10px] text-white/25">Scam Checker</span></div>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {TABS.map((tool) => {
                const active = tab === tool.id;
                return <button key={tool.id} type="button" onClick={() => switchTab(tool.id)} className={`shrink-0 rounded-xl border px-3 py-2 text-xs transition-colors ${active ? 'border-white/25 bg-[#d4af37] text-black' : 'border-white/[0.12] bg-white/[0.04] text-white/55 hover:text-white'}`}>{tool.label}</button>;
              })}
            </div>
          </div>

          {/* Header */}
          <header className="border-b border-white/[0.1] pb-9">
            <div className="flex flex-col justify-between gap-8 xl:flex-row xl:items-end">
              <div>
                <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.045] px-3.5 py-2"><span className="h-2 w-2 rounded-full bg-[#d4af37] shadow-[0_0_16px_rgba(212,175,55,0.55)]" /><span className="text-[10px] font-medium uppercase tracking-[0.18em] text-[#e4c35a]">Safety tool</span></div>
                <h1 className="font-serif text-5xl leading-[0.92] tracking-[-0.06em] text-white sm:text-7xl">Check before<br /><span className="text-white/40">you trust.</span></h1>
                <p className="mt-7 max-w-xl text-base leading-7 text-white/50">Koi link, message ya scheme shak wala lage to yahan check karein. Ye signals batate hain, final faisla nahi.</p>
              </div>
              <div className="max-w-xs"><p className="text-[10px] uppercase tracking-[0.18em] text-white/35">Available checks</p><p className="mt-3 text-sm leading-6 text-white/55">Suspicious links, messages aur offers ko ek hi workspace mein review karein.</p></div>
            </div>
          </header>

          {/* Main checker */}
          <div className="mx-auto max-w-4xl pt-10">
            <div className="rounded-3xl border border-white/[0.14] bg-[#0a0a0c] p-5 shadow-[0_25px_80px_rgba(0,0,0,0.35)] sm:p-8">
              <div className="mb-7"><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#b89a38]">New check</p><h2 className="mt-2 text-xl font-medium text-white">Choose what you want to inspect</h2></div>

              <div className="rounded-2xl border border-white/[0.1] bg-white/[0.025] p-4 sm:p-6" role="tabpanel">
                <div className="mb-6 flex items-start justify-between gap-4">
                  <div><p className="text-[10px] uppercase tracking-[0.16em] text-white/35">Active check</p><h3 className="mt-2 text-lg font-medium text-white">{tab === 'link' && 'Inspect a suspicious link'}{tab === 'message' && 'Review a suspicious message'}{tab === 'scheme' && 'Search a scheme or offer'}{tab === 'screenshot' && 'Inspect a screenshot'}</h3></div>
                  <span className="rounded-full border border-white/[0.12] bg-white/[0.04] px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-white/40">{tab === 'link' && 'URL'}{tab === 'message' && 'Text'}{tab === 'scheme' && 'Search'}{tab === 'screenshot' && 'Image'}</span>
                </div>

                {tab === 'screenshot' ? (
                  <><label htmlFor="sc-file" className="mb-2 block text-xs font-medium uppercase tracking-[0.14em] text-white/40">Screenshot (PNG, JPEG ya WebP, max 10 MB)</label><input key="sc-file" id="sc-file" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className={`${inputCls} file:mr-4 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-1.5 file:text-xs file:text-white/70`} /></>
                ) : tab === 'message' ? (
                  <><label htmlFor="sc-input" className="mb-2 block text-xs font-medium uppercase tracking-[0.14em] text-white/40">SMS ya WhatsApp ka text</label><textarea key="sc-msg" id="sc-input" rows={7} maxLength={2000} value={input} onChange={(e) => setInput(e.target.value)} placeholder="Message yahan paste karein" className={inputCls} /><p className="mt-2 text-right text-[10px] text-white/25">{input.length}/2000</p></>
                ) : (
                  <><label htmlFor="sc-input" className="mb-2 block text-xs font-medium uppercase tracking-[0.14em] text-white/40">{tab === 'link' ? 'Link' : 'Scheme ya offer ka naam'}</label><input key="sc-text" id="sc-input" type="text" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && input.trim() && !loading) void run(); }} placeholder={tab === 'link' ? 'https://example.com' : 'BISP, JazzCash, loan app...'} className={inputCls} /></>
                )}

                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs leading-5 text-white/30">{tab === 'link' && 'URL redirects, domain signals aur suspicious patterns inspect honge.'}{tab === 'message' && 'Message language, links aur scam indicators review honge.'}{tab === 'scheme' && 'Available scheme information aur red flags search honge.'}{tab === 'screenshot' && 'Image browser mein hi check hoti hai, kisi server par upload nahi hoti.'}</p>
                  <button onClick={() => void run()} disabled={loading || (tab === 'screenshot' ? !file : !input.trim())} className={btnCls}>{loading ? <><span className="h-4 w-4 animate-spin rounded-full border-2 border-black/25 border-t-black" /> Check ho raha hai...</> : <>Check karein <ArrowUpRight /></>}</button>
                </div>
              </div>
            </div>

            {error && <ErrorBox message={error} />}

            {tab === 'link' && linkRes && (
              <>
                <ResultCard r={linkRes} />
                <div className="mt-4 rounded-xl border border-white/[0.1] bg-white/[0.025] p-4 text-xs leading-5 text-white/40">
                  {linkRes.hops.length > 1 && <p className="break-all">Raasta: {linkRes.hops.join(' → ')}</p>}
                  {linkRes.note && <p className="mt-1">{linkRes.note}</p>}
                  {(linkRes.domainAges ?? []).map((a) => (
                    <p key={a.domain} className="mt-1">{a.domain}: {a.ageDays} din purana (register hua {a.registeredAt.slice(0, 10)}).</p>
                  ))}
                  {(linkRes.domainAgeMissing ?? []).length > 0 && (
                    <p className="mt-1">Domain ki umar nahi mil saki: {(linkRes.domainAgeMissing ?? []).join(', ')}.</p>
                  )}
                  {linkRes.safeBrowsing && <p className="mt-1">{SB_TEXT[linkRes.safeBrowsing]}</p>}
                </div>
              </>
            )}

            {tab === 'message' && msgRes && <><ResultCard r={msgRes} />{msgRes.links.length > 0 && <section className="mt-4 rounded-2xl border border-white/[0.14] bg-[#0a0a0c] p-5 sm:p-7"><p className="text-[10px] uppercase tracking-[0.18em] text-white/35">Extracted links</p><h3 className="mt-2 text-lg font-medium text-white">Message ke links</h3><ul className="mt-4 space-y-2">{msgRes.links.map((l) => <li key={l.url} className="flex flex-col justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] p-3 text-sm sm:flex-row sm:items-center"><span className="break-all text-white/60">{l.url}</span><span className={`shrink-0 text-xs ${RISK_STYLE[l.risk].text}`}>{RISK_STYLE[l.risk].label}</span></li>)}</ul>{msgRes.safeBrowsing && <p className="mt-4 text-xs leading-5 text-white/40">{SB_TEXT[msgRes.safeBrowsing]}</p>}</section>}</>}

            {tab === 'scheme' && schemeRes && (schemeRes.length === 0 ? <p className="mt-8 rounded-2xl border border-white/[0.14] bg-[#0a0a0c] p-6 text-sm leading-6 text-white/60">Ye naam hamare database mein nahi hai. Official website ya helpline se confirm karein.</p> : <div className="mt-8 space-y-5">{schemeRes.map((s) => <article key={s.id} className="rounded-2xl border border-white/[0.14] bg-[#0a0a0c] p-5 shadow-[0_20px_60px_rgba(0,0,0,0.25)] sm:p-7"><p className="text-[10px] uppercase tracking-[0.18em] text-white/35">Scheme result</p><h2 className="mt-2 font-serif text-2xl text-white">{s.name}</h2><p className="mt-1 text-sm text-white/35">{s.operator}</p><p className="mt-5 leading-7 text-white/65">{s.summary}</p>{(s.officialSites.length > 0 || s.contacts.length > 0) && <p className="mt-5 break-words rounded-xl border border-white/[0.1] bg-white/[0.025] p-3 text-sm text-white/45">{[...s.officialSites, ...s.contacts].join(' | ')}</p>}<h3 className="mt-6 text-[10px] uppercase tracking-[0.15em] text-white/40">Fake kaise pehchanein</h3><ul className="mt-3 space-y-2">{s.redFlags.map((f) => <li key={f} className="flex gap-3 border-t border-white/[0.1] pt-3 text-sm text-white/65"><span className="text-white/35">→</span><span>{f}</span></li>)}</ul>{!s.verified && <p className="mt-5 text-xs text-white/30">Is maloomat ko official source se zaroor confirm karein.</p>}</article>)}</div>)}

            {tab === 'screenshot' && shotRes && (
              <>
                <ResultCard r={shotRes.result} />
                <section className="mt-4 rounded-2xl border border-white/[0.14] bg-[#0a0a0c] p-5 sm:p-7">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-white/35">Image details</p>
                  {shotRes.notes.length > 0 && (
                    <ul className="mt-3 space-y-2 text-sm text-white/55">
                      {shotRes.notes.map((n) => <li key={n} className="flex gap-3"><span className="text-white/35">→</span><span>{n}</span></li>)}
                    </ul>
                  )}
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <figure>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={shotRes.preview} alt="Aap ki chuni hui image" className="w-full rounded-xl border border-white/[0.1]" />
                      <figcaption className="mt-2 text-xs text-white/35">Original</figcaption>
                    </figure>
                    {shotRes.heatmap && (
                      <figure>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={shotRes.heatmap} alt="ELA heatmap" className="w-full rounded-xl border border-white/[0.1]" />
                        <figcaption className="mt-2 text-xs leading-5 text-white/35">ELA heatmap, sirf dekhne ke liye. Text wale hissay aam tor par roshan hi dikhte hain. Dekhein ke kya koi ek number ya naam apne aas-paas ke text se bohat alag roshan hai.</figcaption>
                      </figure>
                    )}
                  </div>
                </section>
              </>
            )}

            <p className="mt-12 border-t border-white/[0.1] pt-5 text-center text-xs leading-5 text-white/30">ForensiQ signals provide guidance only. Sensitive information share na karein aur important decisions ke liye official sources verify karein.</p>
          </div>
        </div>
      </div>
    </main>
  );
}