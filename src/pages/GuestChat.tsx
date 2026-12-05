import { useEffect, useRef } from "react";
import { AboutButton } from "../components/AboutDialog.tsx";
import { Composer } from "../components/Composer.tsx";
import { Credit } from "../components/Credit.tsx";
import { Header, NewChatButton, PageLink } from "../components/Header.tsx";
import { MessageItem, TypingIndicator } from "../components/Messages.tsx";
import { STARTER_PROMPTS } from "../i18n/strings.ts";
import { useChatStore } from "../store/chat-store.ts";
import { useStrings, useUiStore } from "../store/ui-store.ts";

export function GuestChat() {
  const t = useStrings();
  const messages = useChatStore((state) => state.messages);
  const pending = useChatStore((state) => state.pending);
  const end = useRef<HTMLDivElement>(null);

  // Keep the newest message in view.
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, pending]);

  return (
    // h-dvh, not h-screen: on phones the browser bars come and go, and dvh follows them.
    <div className="flex h-dvh flex-col bg-canvas">
      <Header>
        <NewChatButton />
        <PageLink href="/staff" label={t.staff.openDashboard} icon="staff" />
      </Header>
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-2xl flex-col gap-5 px-4 py-6" aria-live="polite">
          {messages.length === 0 ? <Welcome /> : messages.map((message) => <MessageItem key={message.id} message={message} />)}
          {pending && <TypingIndicator />}
          <div ref={end} />
        </div>
      </main>
      <Composer />
    </div>
  );
}

/**
 * The empty state reads like the hotel's own front-desk page, not a chatbot template: who this is,
 * one sentence on what it can do, then the example questions as a plain list.
 */
function Welcome() {
  const t = useStrings();
  const send = useChatStore((state) => state.send);
  const language = useUiStore((state) => state.language);
  // The page's own language first, then the other; each language stays together.
  const prompts = language === "ar" ? [...STARTER_PROMPTS.ar, ...STARTER_PROMPTS.en] : [...STARTER_PROMPTS.en, ...STARTER_PROMPTS.ar];

  return (
    <section className="sm:pt-6">
      {/* Uppercase and wide tracking only in left-to-right text: spacing out Arabic letters breaks their joins. */}
      <p className="text-xs font-medium text-clay-700 dark:text-clay-300 ltr:tracking-wider ltr:uppercase">{t.welcomeEyebrow}</p>
      <h2 className="mt-2 font-display text-[26px] leading-snug font-semibold tracking-[-0.01em] text-stone-900 sm:text-[30px]">
        {t.welcomeTitle}
      </h2>
      <p className="mt-3 max-w-[60ch] text-[15px] leading-relaxed text-stone-600">{t.welcomeBody}</p>

      <h3 className="mt-9 text-xs font-medium text-stone-500 ltr:tracking-wider ltr:uppercase">{t.startersLabel}</h3>
      <ul className="mt-3 divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-surface">
        {prompts.map((prompt) => (
          <li key={prompt}>
            <button
              type="button"
              onClick={() => void send(prompt)}
              className="group flex w-full items-center gap-3 px-4 py-3.5 text-start text-[15px] text-stone-800 transition-colors hover:bg-stone-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-clay-600 active:bg-stone-100"
            >
              <span dir="auto" className="flex-1">
                {prompt}
              </span>
              {/* Points the way text flows, so it flips in Arabic; nudges toward the reader on hover. */}
              <svg
                viewBox="0 0 24 24"
                className="size-4 shrink-0 text-stone-400 transition-[translate,color] duration-200 ease-out group-hover:translate-x-0.5 group-hover:text-clay-700 rtl:-scale-x-100 rtl:group-hover:-translate-x-0.5 dark:group-hover:text-clay-300"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M5 12h13M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-8 space-y-1 text-sm text-stone-500">
        <p>
          {t.about.newHere} <AboutButton />
        </p>
        <Credit />
      </div>
    </section>
  );
}
