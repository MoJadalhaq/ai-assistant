import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useStrings } from "../store/ui-store.ts";
import { Credit } from "./Credit.tsx";

const REPO_URL = "https://github.com/MoJadalhaq/ai-assistant";
const ARCHITECTURE_URL = `${REPO_URL}/blob/main/ARCHITECTURE.md`;

/**
 * "About this demo": what the project is, things to try, and how it's built, for visitors who
 * arrive from a CV or portfolio link without any context. A text button that opens a dialog.
 */
export function AboutButton({ className = "", showDashboardLink = true }: { className?: string; showDashboardLink?: boolean }) {
  const t = useStrings();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const close = () => dialog.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className={`font-medium text-navy-700 underline underline-offset-2 transition-colors hover:text-navy-900 dark:text-navy-300 dark:hover:text-navy-200 ${className}`}
      >
        {t.about.open}
      </button>

      {/* A native <dialog> opened with showModal(): focus stays inside, Esc closes it, and the page
          behind can't be clicked. A click on the dimmed backdrop lands on the dialog itself and closes it.
          It is portalled to <body> because the button sits inside sentences (<p>), and a <p> can't
          contain a dialog's headings and lists. Direction and theme live on <html>, so both still apply. */}
      {createPortal(
        <dialog
          ref={dialog}
          aria-labelledby={titleId}
          onClick={(event) => event.target === dialog.current && close()}
          className="about-dialog m-auto w-[min(34rem,calc(100%-2rem))] rounded-xl border border-stone-200 bg-surface p-0 text-start text-sm text-stone-700 shadow-2xl shadow-stone-900/10"
        >
          <div className="max-h-[85dvh] overflow-y-auto p-6">
            <h2 id={titleId} className="font-display text-xl font-semibold text-stone-900">
              {t.about.title}
            </h2>
            <p className="mt-2 leading-relaxed text-stone-600">{t.about.intro}</p>

            <h3 className="mt-6 font-semibold text-stone-900">{t.about.tryTitle}</h3>
            <ul className="mt-2 space-y-3">
              {t.about.tries.map((item) => (
                <li key={item.text} className="text-stone-600">
                  {item.text}
                  {item.example && (
                    <bdi dir="auto" className="mt-1.5 block rounded-md border border-stone-200 bg-stone-50 px-3 py-2 text-stone-800">
                      {item.example}
                    </bdi>
                  )}
                </li>
              ))}
            </ul>

            <h3 className="mt-6 font-semibold text-stone-900">{t.about.builtTitle}</h3>
            <p className="mt-1.5 leading-relaxed text-stone-600">{t.about.built}</p>

            <Credit className="mt-6 border-t border-stone-200 pt-4 text-stone-600" />

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <a href={REPO_URL} target="_blank" rel="noopener" className="font-medium text-navy-700 underline-offset-2 transition-colors hover:text-navy-900 hover:underline dark:text-navy-300 dark:hover:text-navy-200">
                {t.about.github}
              </a>
              <a href={ARCHITECTURE_URL} target="_blank" rel="noopener" className="font-medium text-navy-700 underline-offset-2 transition-colors hover:text-navy-900 hover:underline dark:text-navy-300 dark:hover:text-navy-200">
                {t.about.architecture}
              </a>
              {showDashboardLink && (
                <a href="/staff" className="font-medium text-navy-700 underline-offset-2 transition-colors hover:text-navy-900 hover:underline dark:text-navy-300 dark:hover:text-navy-200">
                  {t.about.dashboard}
                </a>
              )}
              <button
                type="button"
                onClick={close}
                className="press ms-auto h-9 rounded-md bg-navy-700 px-4 font-medium text-white hover:bg-navy-800 dark:bg-navy-600 dark:hover:bg-navy-500"
              >
                {t.about.close}
              </button>
            </div>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
