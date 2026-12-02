import type { ReactNode } from "react";
import { useChatStore } from "../store/chat-store.ts";
import { useStrings, useUiStore } from "../store/ui-store.ts";

/** Every header control looks the same: a quiet square that only shows a background on hover. */
const ICON_BUTTON =
  "press flex size-8 shrink-0 items-center justify-center rounded-md sm:size-9 text-stone-500 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay-600";

/**
 * Shared by both pages. The product name, then one line of plain text: which hotel and that it's
 * fictional on the chat, the page name on the dashboard. `wide` matches the dashboard's width;
 * `children` are the page's own buttons.
 */
export function Header({ label, wide, children }: { label?: string; wide?: boolean; children?: ReactNode }) {
  const t = useStrings();
  const language = useUiStore((state) => state.language);
  const toggleLanguage = useUiStore((state) => state.toggleLanguage);

  return (
    <header className="sticky top-0 z-10 border-b border-stone-200 bg-surface">
      <div className={`mx-auto flex h-15 items-center gap-0.5 px-4 sm:gap-1.5 ${wide ? "max-w-6xl sm:px-6" : "max-w-2xl"}`}>
        {/* The mark is decorative: on the narrowest phones its space goes to the title instead. */}
        <img src="/favicon.svg" alt="" className="hidden size-8 shrink-0 rounded-md min-[400px]:block" />
        <div className="min-w-0 flex-1 min-[400px]:ms-2">
          <h1 className="truncate font-display text-[17px] leading-tight font-semibold text-stone-900">{t.productName}</h1>
          <p className="truncate text-xs text-stone-500">{label ?? t.demoBadge}</p>
        </div>
        {children}
        <ThemeButton />
        <button
          type="button"
          onClick={toggleLanguage}
          lang={language === "ar" ? "en" : "ar"}
          aria-label={t.switchLanguageLabel}
          title={t.switchLanguageLabel}
          className="press h-8 shrink-0 rounded-md px-2 text-sm font-medium sm:h-9 sm:px-2.5 text-stone-600 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay-600"
        >
          {t.switchLanguage}
        </button>
      </div>
    </header>
  );
}

/** Light/dark switch. Shows what it switches to: a moon in light mode, a sun in dark mode. */
function ThemeButton() {
  const t = useStrings();
  const theme = useUiStore((state) => state.theme);
  const toggleTheme = useUiStore((state) => state.toggleTheme);
  const label = theme === "dark" ? t.themeToLight : t.themeToDark;

  return (
    <button type="button" onClick={toggleTheme} aria-label={label} title={label} className={ICON_BUTTON}>
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        {theme === "dark" ? (
          <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" strokeLinecap="round" />
          </>
        ) : (
          <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" strokeLinejoin="round" />
        )}
      </svg>
    </button>
  );
}

/** Starts a new conversation. An icon, not a text button: on a 375 px phone the words crowd out the name. */
export function NewChatButton() {
  const t = useStrings();
  const reset = useChatStore((state) => state.reset);
  const hasMessages = useChatStore((state) => state.messages.length > 0);
  if (!hasMessages) return null;

  return (
    <button type="button" onClick={reset} aria-label={t.newChat} title={t.newChat} className={ICON_BUTTON}>
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M12 5v14M5 12h14" strokeLinecap="round" />
      </svg>
    </button>
  );
}

/** Link between the two pages, as an icon for the same reason. */
export function PageLink({ href, label, icon }: { href: string; label: string; icon: "chat" | "staff" }) {
  return (
    <a href={href} aria-label={label} title={label} className={ICON_BUTTON}>
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        {icon === "chat" ? (
          <path d="M4 5h16v11H8l-4 4z" strokeLinejoin="round" />
        ) : (
          <path d="M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z" strokeLinejoin="round" />
        )}
      </svg>
    </a>
  );
}
