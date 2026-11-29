import Link from 'next/link';

export default function StudyMateLanding() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="mb-8">
        <span className="rounded-full border border-white/20 bg-white/[0.04] px-3 py-1 text-xs font-medium uppercase tracking-widest text-white/60">
          AI Tutor
        </span>
        <h1 className="mt-4 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
          AI StudyMate
        </h1>
        <p className="mt-2 text-base text-white/60">
          Your notes. Your subjects. Your personal AI tutor.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.02] p-6 hover:border-white/25 transition-all">
          <div>
            <Link href="/tools/studymate/chat" className="group block">
              <div className="flex items-center justify-between">
                <span className="text-2xl">💬</span>
                <span className="text-xs text-white/40 group-hover:text-white transition-colors">
                  Open chat →
                </span>
              </div>
              <h2 className="mt-3 text-lg font-semibold text-white">Chat with AI</h2>
              <p className="mt-1 text-sm text-white/60">
                Kisi bhi concept ka step-by-step explanation lein.
              </p>
            </Link>
          </div>
          <p className="mt-4 pt-3 border-t border-white/5 text-xs text-white/40">
            Koi confidential information paste na karein — ye free model provider ke logs mein jaati hai.
          </p>
        </div>

        <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.01] p-6 text-white/40 flex flex-col justify-between">
          <div>
            <span className="text-2xl">📄</span>
            <h2 className="mt-3 text-lg font-semibold text-white/60">PDF Upload</h2>
            <p className="mt-1 text-sm text-white/40">
              Apni course books aur lecture notes upload karein.
            </p>
          </div>
          <span className="mt-4 inline-block text-xs font-mono text-white/30">
            Coming soon
          </span>
        </div>
      </div>
    </main>
  );
}
