export function MessageBubble({
  role,
  content,
}: {
  role: "user" | "assistant";
  content: string;
}) {
  const isUser = role === "user";

  return (
    <div
      className={`flex w-full gap-3 ${
        isUser ? "justify-end" : "justify-start"
      }`}
    >
      {/* Assistant avatar */}
      {!isUser && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.14] bg-white/[0.06] text-white/70">
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M8 1.5L9 6.5L14 7.5L9 8.5L8 13.5L7 8.5L2 7.5L7 6.5L8 1.5Z"
              stroke="currentColor"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}

      <div
        className={`max-w-[88%] sm:max-w-[76%] ${
          isUser ? "items-end" : "items-start"
        }`}
      >
        {/* Message label */}
        <div
          className={`mb-1.5 flex items-center gap-2 text-[10px] uppercase tracking-[0.13em] ${
            isUser ? "justify-end text-white/30" : "text-white/35"
          }`}
        >
          <span>{isUser ? "You" : "StudyMate"}</span>

          <span className="h-1 w-1 rounded-full bg-white/20" />

          <span>{isUser ? "Question" : "Assistant"}</span>
        </div>

        {/* Message bubble */}
        <div
          className={`relative whitespace-pre-wrap rounded-2xl px-4 py-3.5 text-sm leading-7 transition-all ${
            isUser
              ? "rounded-br-md border border-white/[0.18] bg-white/[0.1] text-white shadow-[0_8px_24px_rgba(0,0,0,0.16)]"
              : "rounded-bl-md border border-white/[0.1] bg-white/[0.045] text-white/85 shadow-[0_8px_24px_rgba(0,0,0,0.12)]"
          }`}
        >
          {content ? (
            content
          ) : (
            <span className="inline-flex items-center gap-1.5 py-1">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white/45" />
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white/45 [animation-delay:150ms]" />
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white/45 [animation-delay:300ms]" />
            </span>
          )}
        </div>
      </div>

      {/* User avatar */}
      {isUser && (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.16] bg-white text-xs font-semibold text-black">
          You
        </div>
      )}
    </div>
  );
}
