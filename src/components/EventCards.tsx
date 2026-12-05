import type { ReactNode } from "react";
import type { BookingCard as Booking, ChatEvent, TicketCard as Ticket } from "../../shared/api-types.ts";
import type { Urgency } from "../../shared/types.ts";
import { formatAmount, formatDate } from "../lib/format.ts";
import { useStrings, useUiStore } from "../store/ui-store.ts";

export function EventCard({ event }: { event: ChatEvent }) {
  return event.type === "booking_created" ? <BookingSlip booking={event.booking} /> : <TicketSlip ticket={event.ticket} />;
}

/** Shared by the booking and ticket slips. */
export const URGENCY_DOT: Record<Urgency, string> = {
  high: "bg-red-600 dark:bg-red-400",
  normal: "bg-amber-500",
  low: "bg-stone-400",
};

/**
 * A booking or handoff, laid out like a printed slip: a header with what it is and its number, the
 * details as label/value rows, and the small print at the bottom. It grows in a little over 300ms:
 * the "it worked" moment, the one place the chat allows a slightly longer entrance.
 */
function Slip({ title, number, children, footer }: { title: string; number: ReactNode; children: ReactNode; footer: ReactNode }) {
  return (
    <section className="w-full max-w-md origin-top self-start overflow-hidden rounded-xl border border-stone-200 bg-surface text-stone-800 tabular-nums transition-[opacity,scale] duration-300 ease-out starting:scale-[0.96] starting:opacity-0">
      <header className="flex items-center justify-between gap-3 border-b border-stone-200 bg-stone-50 px-4 py-2.5">
        <h2 className="text-sm font-semibold text-stone-900">{title}</h2>
        {number}
      </header>
      <div className="px-4 py-3">{children}</div>
      <footer className="space-y-1.5 border-t border-stone-200 px-4 py-2.5 text-xs leading-relaxed text-stone-500">{footer}</footer>
    </section>
  );
}

function Rows({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">{children}</dl>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-stone-500">{label}</dt>
      <dd className="text-stone-900">{children}</dd>
    </>
  );
}

function BookingSlip({ booking }: { booking: Booking }) {
  const t = useStrings();
  const language = useUiStore((state) => state.language);
  const party = [t.booking.guests(booking.guests), t.booking.nights(booking.nights), ...(booking.rooms > 1 ? [t.booking.rooms(booking.rooms)] : [])];

  return (
    <Slip
      title={t.booking.title}
      number={
        <bdi dir="ltr" className="font-mono text-sm font-semibold tracking-wide text-navy-700 dark:text-navy-300">
          {booking.reference_code}
        </bdi>
      }
      footer={
        <>
          <p>{t.booking.note}</p>
          <DashboardLink />
        </>
      }
    >
      <Rows>
        <Row label={t.booking.room}>{language === "ar" ? booking.room_name_ar : booking.room_name_en}</Row>
        <Row label={t.booking.stay}>
          {/* The arrow follows the reading direction: right to left in Arabic. */}
          {formatDate(booking.check_in, language)} {language === "ar" ? "←" : "→"} {formatDate(booking.check_out, language)}
        </Row>
        <Row label={t.booking.party}>{party.join(" · ")}</Row>
        <Row label={t.booking.total}>
          <span className="font-semibold">
            {formatAmount(booking.total_sar, language)} {t.currency}
          </span>{" "}
          <span className="text-stone-500">({t.booking.vatIncluded(`${formatAmount(booking.vat_included_sar, language)} ${t.currency}`)})</span>
        </Row>
      </Rows>
    </Slip>
  );
}

function TicketSlip({ ticket }: { ticket: Ticket }) {
  const t = useStrings();
  const urgency = (ticket.urgency in URGENCY_DOT ? ticket.urgency : "normal") as Urgency;

  return (
    <Slip
      title={t.ticket.title}
      number={<span className="font-mono text-sm text-stone-500">#{ticket.id}</span>}
      footer={
        <>
          <p>{t.ticket.note}</p>
          <DashboardLink />
        </>
      }
    >
      <Rows>
        <Row label={t.ticket.priority}>
          <span className="inline-flex items-center gap-2">
            <span className={`size-2 rounded-full ${URGENCY_DOT[urgency]}`} aria-hidden="true" />
            {t.ticket.urgency[urgency]}
          </span>
        </Row>
      </Rows>
    </Slip>
  );
}

/** Lets a demo visitor see the other side: the same booking or ticket arriving on the staff dashboard. */
function DashboardLink() {
  const t = useStrings();
  return (
    <a
      href="/staff"
      target="_blank"
      rel="noopener"
      className="inline-flex items-center gap-1 font-medium text-navy-700 underline-offset-2 hover:underline dark:text-navy-300"
    >
      {t.openDashboard}
      <svg viewBox="0 0 24 24" className="size-3.5 rtl:-scale-x-100" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M5 12h13M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </a>
  );
}
