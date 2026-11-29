"use client";

import { useEffect, useRef, useState } from "react";
import { streamChat, type ChatMsg } from "@/lib/api/studymate";
import { MessageBubble } from "./MessageBubble";
import { ChatInput } from "./ChatInput";

function MessageIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 22 22"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M5 5.5C5 4.67 5.67 4 6.5 4H15.5C16.33 4 17 4.67 17 5.5V12.5C17 13.33 16.33 14 15.5 14H10L6.5 17V14H6.5C5.67 14 5 13.33 5 12.5V5.5Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path
        d="M8 7.5H14M8 10.5H12"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 15 15"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M7.5 1.5L8.5 6.5L13.5 7.5L8.5 8.5L7.5 13.5L6.5 8.5L1.5 7.5L6.5 6.5L7.5 1.5Z"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ChatWindow() {
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [loading, setLoading] = useState(false);
  const [showScrollToBottom, setShowScrollToBottom] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);
  const scrollRafRef = useRef<number | null>(null);

  // Clean up RAF on unmount
  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceToBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceToBottom <= 100;
    isNearBottomRef.current = nearBottom;
    setShowScrollToBottom(!nearBottom && messages.length > 0);
  };

  const scrollToBottom = (smooth = true) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    isNearBottomRef.current = true;
    setShowScrollToBottom(false);
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? "smooth" : "auto",
    });
  };

  const autoScrollIfNearBottom = () => {
    if (!isNearBottomRef.current) return;
    if (scrollRafRef.current !== null) return;

    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const el = scrollContainerRef.current;
      if (el && isNearBottomRef.current) {
        el.scrollTop = el.scrollHeight;
      }
    });
  };

  async function send(text: string) {
    const updated: ChatMsg[] = [
      ...messages,
      { role: "user", content: text },
    ];

    setMessages([
      ...updated,
      { role: "assistant", content: "" },
    ]);

    setLoading(true);

    // Immediately re-engage auto-scroll when user sends a new message
    isNearBottomRef.current = true;
    setShowScrollToBottom(false);
    requestAnimationFrame(() => {
      scrollToBottom(true);
    });

    let acc = "";

    await streamChat(
      updated,
      (token: string) => {
        acc += token;

        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = {
            role: "assistant",
            content: acc,
          };
          return copy;
        });

        // Frame-throttled scroll only if user is already near bottom
        autoScrollIfNearBottom();
      },
      () => {
        setLoading(false);
        autoScrollIfNearBottom();
      },
      (err: string) => {
        setMessages((prev) => {
          const copy = [...prev];
          copy[copy.length - 1] = {
            role: "assistant",
            content: `Error: ${err}`,
          };
          return copy;
        });
        setLoading(false);
        autoScrollIfNearBottom();
      },
    );
  }

  return (
    <div className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-white/[0.14] bg-[#0a0a0c] shadow-[0_24px_80px_rgba(0,0,0,0.45)]">
      {/* Chat toolbar */}
      <div className="flex shrink-0 items-center justify-between border-b border-white/[0.1] bg-white/[0.025] px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.12] bg-white/[0.05] text-white/70">
            <MessageIcon />
          </div>

          <div>
            <p className="text-xs font-medium text-white/85">
              Study session
            </p>
            <p className="mt-0.5 text-[10px] text-white/35">
              Ask anything about your coursework or concepts
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-full border border-white/[0.12] bg-white/[0.04] px-2.5 py-1">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              loading
                ? "animate-pulse bg-emerald-400"
                : "bg-white/45"
            }`}
          />

          <span className="text-[10px] uppercase tracking-[0.12em] text-white/45">
            {loading ? "Thinking..." : "Ready"}
          </span>
        </div>
      </div>

      {/* Messages scroll container: min-h-0 and flex-1 so it naturally flexes */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5"
      >
        {messages.length === 0 && (
          <div className="flex h-full flex-col items-center justify-center px-4 py-8 text-center">
            <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.14] bg-white/[0.05] text-white/65">
              <div className="absolute inset-2 rounded-xl border border-dashed border-white/[0.16]" />
              <MessageIcon />
            </div>

            <p className="mt-4 text-sm font-medium text-white/75">
              Start a study session
            </p>

            <p className="mt-1.5 max-w-sm text-xs leading-5 text-white/40">
              Koi bhi sawal poocho — jaise &quot;Explain recursion with
              example&quot;
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.03] px-3 py-1 text-[10px] text-white/40">
                <SparkIcon />
                Explain concepts
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.03] px-3 py-1 text-[10px] text-white/40">
                <SparkIcon />
                Practice questions
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.03] px-3 py-1 text-[10px] text-white/40">
                <SparkIcon />
                Summarize notes
              </span>
            </div>
          </div>
        )}

        <div className="space-y-4">
          {messages.map((message, index) => (
            <MessageBubble
              key={index}
              role={message.role}
              content={message.content}
            />
          ))}
        </div>
      </div>

      {/* Floating Scroll to Latest button */}
      {showScrollToBottom && (
        <div className="pointer-events-none absolute bottom-24 right-5 z-10 sm:right-6">
          <button
            type="button"
            onClick={() => scrollToBottom(true)}
            className="pointer-events-auto flex items-center gap-2 rounded-full border border-white/[0.16] bg-[#0c0c0e]/95 px-3.5 py-1.5 text-xs font-medium text-white shadow-xl backdrop-blur-md transition-all hover:border-white/30 hover:bg-white/[0.08]"
            aria-label="Scroll to latest message"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M6 2.5V9.5M6 9.5L2.5 6M6 9.5L9.5 6"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Scroll to latest
          </button>
        </div>
      )}

      {/* Input area: shrink-0 so it ALWAYS stays visible at the bottom of the card! */}
      <div className="shrink-0 border-t border-white/[0.1] bg-black/60 p-3 sm:p-4">
        <div className="rounded-xl border border-white/[0.1] bg-white/[0.025] p-2 transition-colors focus-within:border-white/25">
          <ChatInput onSend={send} disabled={loading} />
        </div>

        <div className="mt-2.5 flex items-center justify-center gap-2 text-center">
          <svg
            width="12"
            height="12"
            viewBox="0 0 13 13"
            fill="none"
            aria-hidden="true"
            className="shrink-0 text-white/30"
          >
            <path
              d="M6.5 1.5L11 3.2V6.1C11 8.8 9.1 10.8 6.5 11.5C3.9 10.8 2 8.8 2 6.1V3.2L6.5 1.5Z"
              stroke="currentColor"
              strokeWidth="1"
              strokeLinejoin="round"
            />
            <path
              d="M4.5 6.5L5.8 7.7L8.5 5"
              stroke="currentColor"
              strokeWidth="1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          <p className="text-[10px] leading-4 text-white/35">
            Koi confidential information paste na karein — ye free model provider ke logs mein jaati hai.
          </p>
        </div>
      </div>
    </div>
  );
}
