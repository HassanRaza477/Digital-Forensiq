import Link from "next/link";
import { ChatWindow } from "@/components/studymate/ChatWindow";

export default function StudyMateChatPage() {
  return (
    <main className="relative min-h-[calc(100vh-74px)] bg-black text-white">
      {/* Subtle background grid */}
      <div className="pointer-events-none absolute inset-0 opacity-[0.035] [background-image:linear-gradient(rgba(255,255,255,.8)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.8)_1px,transparent_1px)] [background-size:48px_48px]" />

      {/* Ambient glow */}
      <div className="pointer-events-none absolute left-1/2 top-0 h-80 w-[650px] -translate-x-1/2 rounded-full bg-white/[0.035] blur-3xl" />

      <div className="relative mx-auto flex h-[calc(100vh-74px)] max-w-6xl flex-col px-4 py-4 sm:px-6 sm:py-5">
        {/* Top Header */}
        <header className="mb-3 flex shrink-0 items-center justify-between border-b border-white/[0.1] pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Link
                href="/tools/studymate"
                className="inline-flex items-center gap-1.5 text-xs text-white/45 transition-colors hover:text-white"
              >
                ← StudyMate Home
              </Link>
              <span className="text-white/20">/</span>
              <span className="text-xs text-white/75">Chat</span>
            </div>
            <h1 className="mt-1 font-display text-xl font-semibold tracking-[-0.02em] text-white sm:text-2xl">
              AI StudyMate
            </h1>
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.05] px-3 py-1.5">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <span className="text-xs font-medium text-white/70">
              Gemma 3 Active
            </span>
          </div>
        </header>

        {/* Chat area container */}
        <section className="relative min-h-0 flex-1 flex flex-col overflow-hidden">
          <ChatWindow />
        </section>
      </div>
    </main>
  );
}
