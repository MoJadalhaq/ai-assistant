import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { StaffBooking, StaffOverview, StaffTicket } from "../../shared/api-types.ts";
import type { BookingStatus } from "../../shared/types.ts";
import type { StaffClientError } from "../api/staff-client.ts";
import { fetchOverview, resetDemoData, resolveTicket } from "../api/staff-client.ts";
import { AboutButton } from "../components/AboutDialog.tsx";
import { Credit } from "../components/Credit.tsx";
import { URGENCY_DOT } from "../components/EventCards.tsx";
import { Header, PageLink } from "../components/Header.tsx";
import { ConversationView } from "../components/staff/ConversationView.tsx";
import { FreeRoomsGrid } from "../components/staff/FreeRoomsGrid.tsx";
import { StatsRow } from "../components/staff/StatsRow.tsx";
import { formatAmount, formatDate, formatDateTime, formatLongDate } from "../lib/format.ts";
import { useStrings, useUiStore } from "../store/ui-store.ts";

/** How often the dashboard asks for new data. Polling, not WebSockets: simpler, and 5 s is quick enough for a demo. */
const POLL_MS = 5000;

type Tab = "tickets" | "bookings" | "rooms";

/** Small uppercase labels, only in left-to-right text: spacing out Arabic letters breaks their joins. */
const LABEL = "text-xs font-medium text-stone-500 ltr:tracking-wider ltr:uppercase";

export function StaffDashboard() {
  const t = useStrings();
  const language = useUiStore((state) => state.language);
  const { overview, offline, refresh, rebaseline, isNew } = useOverview();
  const [tab, setTab] = useState<Tab>("tickets");
  const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
  const [resetting, setResetting] = useState(false);

  async function handleReset() {
    if (!window.confirm(t.staff.confirmReset)) return;
    setResetting(true);
    const result = await resetDemoData();
    setResetting(false);
    if (!result.ok) return setNotice({ text: t.staff.errors[result.error], error: true });
    setNotice({ text: t.staff.resetDone, error: false });
    rebaseline();
    await refresh();
  }

  const openTickets = overview?.tickets.filter((ticket) => ticket.status === "open").length ?? 0;

  return (
    <div className="min-h-dvh bg-canvas">
      <Header label={t.staff.label} wide>
        <PageLink href="/" label={t.staff.openChat} icon="chat" />
      </Header>

      <main className="mx-auto max-w-6xl px-4 pb-12 tabular-nums sm:px-6">
        {/* Page title: what this is, which day, and whether the data is live. */}
        <div className="flex flex-wrap items-end justify-between gap-4 pt-7 pb-5">
          <div>
            <h2 className="font-display text-[28px] leading-tight font-semibold tracking-[-0.01em] text-stone-900">{t.staff.pageTitle}</h2>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-500">
              {overview && <span>{formatLongDate(overview.today, language)}</span>}
              <span className={`inline-flex items-center gap-1.5 ${offline ? "text-red-700 dark:text-red-300" : ""}`} aria-live="polite">
                <span className={`size-1.5 rounded-full ${offline ? "bg-red-500" : "bg-seafoam-500"}`} aria-hidden="true" />
                {offline ? t.staff.offline : t.staff.live}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            disabled={resetting}
            className="press h-9 rounded-md border border-stone-300 bg-surface px-3.5 text-sm font-medium text-stone-700 hover:bg-stone-100 disabled:opacity-60"
          >
            {resetting ? t.staff.resetting : t.staff.reset}
          </button>
        </div>

        <p className="border-t border-stone-200 pt-3 text-sm text-stone-500">
          {t.staff.demoNotice} <AboutButton showDashboardLink={false} />
        </p>
        {notice && (
          <p role="status" className={`mt-2 text-sm ${notice.error ? "text-red-700 dark:text-red-300" : "text-navy-700 dark:text-navy-300"}`}>
            {notice.text}
          </p>
        )}

        {overview && (
          <div className="mt-6">
            <StatsRow overview={overview} />
          </div>
        )}

        <div role="tablist" className="mt-9 flex gap-6 overflow-x-auto border-b border-stone-200">
          <TabButton active={tab === "tickets"} onClick={() => setTab("tickets")}>
            {t.staff.tickets}
            {openTickets > 0 && (
              <span className="ms-2 rounded-full bg-navy-700 px-1.5 py-px dark:bg-navy-600 text-[11px] font-semibold text-white" aria-label={t.staff.openCount(openTickets)}>
                {openTickets}
              </span>
            )}
          </TabButton>
          <TabButton active={tab === "bookings"} onClick={() => setTab("bookings")}>
            {t.staff.bookings}
            <span className="ms-2 text-stone-400">{overview?.bookings.length ?? 0}</span>
          </TabButton>
          <TabButton active={tab === "rooms"} onClick={() => setTab("rooms")}>
            {t.staff.freeRooms}
          </TabButton>
        </div>

        <section className="mt-5">
          {!overview ? (
            <p className="py-12 text-center text-stone-500">{t.staff.loading}</p>
          ) : tab === "tickets" ? (
            <TicketList
              tickets={overview.tickets}
              isNew={isNew}
              onResolved={refresh}
              onError={(error) => setNotice({ text: t.staff.errors[error], error: true })}
            />
          ) : tab === "bookings" ? (
            <BookingTable overview={overview} isNew={isNew} />
          ) : (
            <FreeRoomsGrid overview={overview} />
          )}
        </section>

        <Credit className="mt-14 border-t border-stone-200 pt-5 text-xs text-stone-500" />
      </main>
    </div>
  );
}

/**
 * Loads the overview and polls it while the tab is visible (a hidden tab costs no database reads).
 * Also remembers what was there on the first load, so rows that arrive later can be marked "New".
 */
function useOverview() {
  const [overview, setOverview] = useState<StaffOverview | null>(null);
  const [offline, setOffline] = useState(false);
  const latestRequest = useRef(0);
  const baseline = useRef<Set<string> | null>(null);

  const refresh = useCallback(async () => {
    // Only the newest request may update the page, so a slow poll can't undo a fresher answer.
    const request = ++latestRequest.current;
    const result = await fetchOverview();
    if (request !== latestRequest.current) return;
    if (!result.ok) return setOffline(true);
    setOffline(false);
    baseline.current ??= new Set([...result.tickets.map(ticketKey), ...result.bookings.map(bookingKey)]);
    setOverview(result);
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  return {
    overview,
    offline,
    refresh,
    /** After a reset every row is fresh seed data, none of it "new". */
    rebaseline: () => {
      baseline.current = null;
    },
    isNew: (key: string) => baseline.current !== null && !baseline.current.has(key),
  };
}

const ticketKey = (ticket: StaffTicket) => `ticket-${ticket.id}`;
const bookingKey = (booking: StaffBooking) => `booking-${booking.id}`;

/**
 * A ticket or booking that arrives while the dashboard is open gets a warm tint and slides in from
 * 8px above (300ms). @starting-style only applies when the row is first added to the page, so rows
 * that were there at load, and the 5-second refreshes, never move.
 */
const ARRIVAL = "bg-seafoam-50 dark:bg-seafoam-950/60 starting:-translate-y-2 starting:opacity-0";

/** Underlined tabs: the active one is marked by a navy line on the shared border, nothing else. */
function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`-mb-px flex items-center border-b-2 pb-2.5 text-sm font-medium whitespace-nowrap transition-colors ${active ? "border-navy-700 text-stone-900 dark:border-navy-400" : "border-transparent text-stone-500 hover:text-stone-800"}`}
    >
      {children}
    </button>
  );
}

function TicketList({
  tickets,
  isNew,
  onResolved,
  onError,
}: {
  tickets: StaffTicket[];
  isNew: (key: string) => boolean;
  onResolved: () => Promise<void>;
  onError: (error: StaffClientError) => void;
}) {
  const t = useStrings();
  if (tickets.length === 0) return <p className="py-12 text-center text-stone-500">{t.staff.emptyTickets}</p>;

  // Open tickets first: they are the ones that need someone.
  const sorted = [...tickets].sort((a, b) => Number(a.status === "resolved") - Number(b.status === "resolved") || b.id - a.id);
  return (
    <ul className="divide-y divide-stone-200 overflow-hidden rounded-xl border border-stone-200 bg-surface">
      {sorted.map((ticket) => (
        <TicketRow key={ticket.id} ticket={ticket} isNew={isNew(ticketKey(ticket))} onResolved={onResolved} onError={onError} />
      ))}
    </ul>
  );
}

/**
 * One ticket per row, in three columns on wider screens: who and how urgent, what happened, and the
 * action. Rows instead of cards: staff scan down a list, and the columns line up from row to row.
 */
function TicketRow({
  ticket,
  isNew,
  onResolved,
  onError,
}: {
  ticket: StaffTicket;
  isNew: boolean;
  onResolved: () => Promise<void>;
  onError: (error: StaffClientError) => void;
}) {
  const t = useStrings();
  const language = useUiStore((state) => state.language);
  const [saving, setSaving] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const resolved = ticket.status === "resolved";
  // The summary in the page's language first; the other one below for a colleague who reads the other language.
  const [mainSummary, otherSummary] = language === "ar" ? [ticket.summaryAr, ticket.summaryEn] : [ticket.summaryEn, ticket.summaryAr];

  async function handleResolve() {
    setSaving(true);
    const result = await resolveTicket(ticket.id);
    if (!result.ok) onError(result.error);
    await onResolved();
    setSaving(false);
  }

  return (
    <li
      className={`grid gap-3 p-4 transition-[opacity,translate,background-color] duration-300 ease-out sm:grid-cols-[10.5rem_1fr_auto] sm:gap-6 sm:p-5 ${resolved ? "opacity-60" : ""} ${isNew ? ARRIVAL : ""}`}
    >
      <div className="text-sm">
        <p className="flex items-center gap-2 text-xs text-stone-500">
          <span className="font-mono">#{ticket.id}</span>
          {isNew && <span className="font-medium text-seafoam-700 dark:text-seafoam-300">{t.staff.isNew}</span>}
        </p>
        <p className="mt-1 flex items-center gap-2 font-medium text-stone-900">
          <span className={`size-2 shrink-0 rounded-full ${URGENCY_DOT[ticket.urgency]}`} aria-hidden="true" />
          {t.ticket.urgency[ticket.urgency]}
        </p>
        <p className="mt-0.5 text-stone-600">{t.staff.reasons[ticket.reason]}</p>
        <p className="mt-1.5 text-xs text-stone-500">
          {formatDateTime(ticket.createdAt, language)} · {ticket.fromChat ? t.staff.fromChat : t.staff.sample}
        </p>
      </div>

      <div className="min-w-0">
        <p dir="auto" className="text-[15px] leading-relaxed text-stone-900">
          {mainSummary}
        </p>
        {otherSummary !== mainSummary && (
          <p dir="auto" className="mt-1 text-sm leading-relaxed text-stone-500">
            {otherSummary}
          </p>
        )}

        {(ticket.guestName || ticket.phone || ticket.bookingReference) && (
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            {(ticket.guestName || ticket.phone) && (
              <Detail label={t.staff.guest}>
                {ticket.guestName && <bdi dir="auto">{ticket.guestName}</bdi>}
                {ticket.guestName && ticket.phone && <span className="text-stone-400"> · </span>}
                {ticket.phone && <bdi dir="ltr">{ticket.phone}</bdi>}
              </Detail>
            )}
            {ticket.bookingReference && (
              <Detail label={t.staff.booking}>
                <bdi className="font-mono">{ticket.bookingReference}</bdi>
              </Detail>
            )}
          </dl>
        )}

        {ticket.fromChat && (
          <>
            <button
              type="button"
              onClick={() => setShowChat(!showChat)}
              aria-expanded={showChat}
              className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-navy-700 hover:text-navy-900 dark:text-navy-300 dark:hover:text-navy-200"
            >
              <svg
                viewBox="0 0 24 24"
                className={`size-3.5 transition-transform duration-200 ease-out ${showChat ? "rotate-90" : "rtl:rotate-180"}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                aria-hidden="true"
              >
                <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {showChat ? t.staff.conversation.hide : t.staff.conversation.show}
            </button>
            {showChat && <ConversationView ticketId={ticket.id} />}
          </>
        )}
      </div>

      <div className="sm:text-end">
        {resolved ? (
          <p className="text-xs text-stone-500">{t.staff.resolvedAt(ticket.resolvedAt ? formatDateTime(ticket.resolvedAt, language) : "")}</p>
        ) : (
          <button
            type="button"
            onClick={handleResolve}
            disabled={saving}
            className="press h-9 rounded-md border border-stone-300 bg-surface px-3.5 text-sm font-medium whitespace-nowrap text-stone-800 hover:border-stone-400 hover:bg-stone-100 disabled:opacity-60"
          >
            {saving ? t.staff.saving : t.staff.resolve}
          </button>
        )}
      </div>
    </li>
  );
}

const STATUS_DOT: Record<BookingStatus, string> = {
  hold: "bg-amber-500",
  confirmed: "bg-seafoam-600 dark:bg-seafoam-300",
  cancelled: "bg-stone-400",
};

/**
 * Bookings as a table: a list of records with the same fields is exactly what tables are for, and
 * the columns let staff compare dates and totals at a glance. Scrolls sideways on a phone.
 */
function BookingTable({ overview, isNew }: { overview: StaffOverview; isNew: (key: string) => boolean }) {
  const t = useStrings();
  const language = useUiStore((state) => state.language);
  if (overview.bookings.length === 0) return <p className="py-12 text-center text-stone-500">{t.staff.emptyBookings}</p>;

  const roomName = (code: string) => {
    const room = overview.rooms.find((entry) => entry.code === code);
    return room ? (language === "ar" ? room.nameAr : room.nameEn) : code;
  };
  const columns = [t.staff.table.reference, t.staff.table.guest, t.staff.table.room, t.staff.table.stay, t.staff.table.guests, t.staff.table.total, t.staff.table.status, t.staff.table.created];

  return (
    <div className="overflow-x-auto rounded-xl border border-stone-200 bg-surface">
      <table className="w-full text-sm">
        <thead className="border-b border-stone-200 bg-stone-50">
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className={`px-4 py-2.5 text-start whitespace-nowrap ${LABEL}`}>
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-200">
          {overview.bookings.map((booking) => {
            const fresh = isNew(bookingKey(booking));
            return (
              <tr key={booking.id} className={`align-top transition-[opacity,translate,background-color] duration-300 ease-out ${fresh ? ARRIVAL : ""}`}>
                <td className="px-4 py-3 whitespace-nowrap">
                  <bdi className="font-mono font-medium text-stone-900">{booking.referenceCode}</bdi>
                  <span className="mt-0.5 block text-xs text-stone-500">
                    {booking.fromChat ? t.staff.fromChat : t.staff.sample}
                    {fresh && <span className="font-medium text-seafoam-700 dark:text-seafoam-300"> · {t.staff.isNew}</span>}
                  </span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">
                  <bdi dir="auto" className="text-stone-900">
                    {booking.guestName}
                  </bdi>
                  <bdi dir="ltr" className="mt-0.5 block text-xs text-stone-500">
                    {booking.phone}
                  </bdi>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-stone-800">{roomName(booking.roomCode)}</td>
                <td className="px-4 py-3 whitespace-nowrap text-stone-800">
                  {formatDate(booking.checkIn, language)} {language === "ar" ? "←" : "→"} {formatDate(booking.checkOut, language)}
                  <span className="mt-0.5 block text-xs text-stone-500">{t.booking.nights(booking.nights)}</span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-stone-800">
                  {t.booking.guests(booking.guests)}
                  {booking.rooms > 1 && <span className="mt-0.5 block text-xs text-stone-500">{t.booking.rooms(booking.rooms)}</span>}
                </td>
                <td className="px-4 py-3 font-medium whitespace-nowrap text-stone-900">
                  {formatAmount(booking.totalHalalas / 100, language)} {t.currency}
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-stone-800">
                  <span className="inline-flex items-center gap-2">
                    <span className={`size-2 rounded-full ${STATUS_DOT[booking.status]}`} aria-hidden="true" />
                    {t.staff.bookingStatus[booking.status]}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs whitespace-nowrap text-stone-500">{formatDateTime(booking.createdAt, language)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-stone-500">{label}</dt>
      <dd className="text-stone-800">{children}</dd>
    </div>
  );
}
