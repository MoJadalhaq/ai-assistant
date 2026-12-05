import type { ReactNode } from "react";
import type { ChatMessage } from "../store/chat-store.ts";
import { useChatStore } from "../store/chat-store.ts";
import { useStrings } from "../store/ui-store.ts";
import { EventCard } from "./EventCards.tsx";

// Layout uses logical sides (start/end, not left/right): in Arabic the whole page flips,
// so the guest's messages sit on the left and the front desk's on the right, as an Arabic reader expects.

// A new message fades in from 6px below (200ms), instead of popping into place.
// @starting-style (Tailwind's starting: variant) only applies when the element is first added.
const ENTER = "transition-[opacity,translate] duration-200 ease-out starting:translate-y-1.5 starting:opacity-0";

/** The guest's own words: the one place the accent colour fills a large area. */
function GuestMessage({ children }: { children: ReactNode }) {
  return <div className={`max-w-[85%] self-end rounded-2xl rounded-ee-md bg-navy-700 px-3.5 dark:bg-navy-600 py-2.5 text-white ${ENTER}`}>{children}</div>;
}

/**
 * The front desk's replies are plain text under a small name, like a transcript, not a second
 * bubble: the reply is what the guest came for, so it gets the full width and no box around it.
 */
function FrontDeskMessage({ children }: { children: ReactNode }) {
  const t = useStrings();
  return (
    <div className={`max-w-[92%] self-start ${ENTER}`}>
      <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-stone-500">
        <span className="size-1.5 rounded-full bg-seafoam-500 dark:bg-seafoam-300" aria-hidden="true" />
        {t.assistantName}
      </p>
      <div className="text-[15px] text-stone-800">{children}</div>
    </div>
  );
}

/**
 * dir="auto" lets the browser pick the direction from the message's first letter, so an Arabic
 * reply reads right-to-left even in the English UI, and "أبغى room for 2" lays out correctly.
 */
// Booking references (SDH-N24Z) and dates (2026-11-19) are kept in one piece: browsers may otherwise
// wrap at a hyphen, and inside Arabic text the halves then land on different lines in the wrong order.
const UNBREAKABLE = /(SDH-[A-Z0-9]{4}|[0-9]{4}-[0-9]{2}-[0-9]{2})/;

export function MessageText({ text }: { text: string }) {
  return (
    <p dir="auto" className="text-start leading-relaxed break-words whitespace-pre-wrap">
      {text.split(UNBREAKABLE).map((part, index) =>
        // split() with a capture group puts the matches at the odd positions.
        index % 2 === 1 ? (
          <bdi key={index} dir="ltr" className={`whitespace-nowrap ${part.startsWith("SDH-") ? "font-mono font-semibold" : ""}`}>
            {part}
          </bdi>
        ) : (
          part
        ),
      )}
    </p>
  );
}

export function MessageItem({ message }: { message: ChatMessage }) {
  if (message.role === "guest") {
    return (
      <GuestMessage>
        <MessageText text={message.text} />
      </GuestMessage>
    );
  }
  if (message.role === "assistant") {
    return (
      <>
        <FrontDeskMessage>
          <MessageText text={message.text} />
        </FrontDeskMessage>
        {message.events.map((event, index) => (
          <EventCard key={index} event={event} />
        ))}
      </>
    );
  }
  return <ErrorNotice message={message} />;
}

function ErrorNotice({ message }: { message: Extract<ChatMessage, { role: "error" }> }) {
  const t = useStrings();
  const retry = useChatStore((state) => state.retry);
  // Daily limits won't clear with a retry, so no button for those.
  const canRetry = message.error !== "daily_limit" && message.error !== "demo_quota_used";

  return (
    <div
      role="alert"
      className="flex flex-wrap items-baseline gap-x-3 gap-y-1 self-stretch rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
    >
      <p className="flex-1">{t.errors[message.error]}</p>
      {canRetry && (
        <button type="button" onClick={() => void retry()} className="font-medium underline underline-offset-2 hover:no-underline">
          {t.retry}
        </button>
      )}
    </div>
  );
}

export function TypingIndicator() {
  const t = useStrings();
  return (
    <FrontDeskMessage>
      <span className="flex items-center gap-1 py-1.5" role="status" aria-label={t.typing}>
        {[0, 160, 320].map((delay) => (
          <span key={delay} className="size-1.5 animate-typing rounded-full bg-stone-500" style={{ animationDelay: `${delay}ms` }} />
        ))}
      </span>
    </FrontDeskMessage>
  );
}
