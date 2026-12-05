import type { StaffOverview } from "../../../shared/api-types.ts";
import { formatNightHeader } from "../../lib/format.ts";
import { useStrings, useUiStore } from "../../store/ui-store.ts";

/** Hotel weekend nights in Saudi Arabia: Thursday and Friday (guests leave on Friday or Saturday). */
const WEEKEND_NIGHTS = new Set([4, 5]);

/** A faint wash of the text colour: slightly darker in light mode, slightly lighter in dark mode, same in every row. */
const WEEKEND = "bg-stone-900/[0.04]";

function isWeekendNight(night: string): boolean {
  return WEEKEND_NIGHTS.has(new Date(`${night}T00:00:00Z`).getUTCDay());
}

/**
 * Only the nights that need attention get colour: red when sold out, amber when few are left.
 * "Few" is a quarter of the rooms or less, and always the last one: for a type with only 2 suites,
 * one suite left is exactly what a revenue manager wants flagged. Plenty of rooms stays plain text.
 */
function cellStyle(free: number, total: number): string {
  if (free <= 0) return "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300";
  if (free <= Math.max(1, Math.round(total / 4))) return "bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200";
  return "text-stone-700";
}

/**
 * Rooms free per room type for the next 14 nights: the view a revenue manager checks before
 * agreeing to a group booking or a special price. Scrolls sideways on a phone; the room names stay put.
 */
export function FreeRoomsGrid({ overview }: { overview: StaffOverview }) {
  const t = useStrings();
  const language = useUiStore((state) => state.language);

  return (
    <section>
      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-surface">
        <table className="w-full border-collapse text-sm">
          <thead className="border-b border-stone-200 bg-stone-50">
            <tr>
              <th scope="col" className="sticky start-0 z-10 bg-stone-50 px-4 py-2.5 text-start text-xs font-medium text-stone-500">
                {t.staff.grid.room}
              </th>
              {overview.nights.map((night) => {
                const { weekday, day } = formatNightHeader(night, language);
                return (
                  <th
                    key={night}
                    scope="col"
                    className={`px-1 py-2 text-center font-medium whitespace-nowrap text-stone-800 ${isWeekendNight(night) ? WEEKEND : ""}`}
                  >
                    <span className="block text-[11px] font-normal text-stone-500">{weekday}</span>
                    {day}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {overview.rooms.map((room) => (
              <tr key={room.code}>
                <th scope="row" className="sticky start-0 z-10 bg-surface px-4 py-2.5 text-start font-medium whitespace-nowrap text-stone-900">
                  {language === "ar" ? room.nameAr : room.nameEn}
                  <span className="block text-xs font-normal text-stone-500">{t.staff.stats.ofTotal(room.totalUnits)}</span>
                </th>
                {room.freeByNight.map((free, index) => (
                  <td key={overview.nights[index]} className={`px-1 py-1.5 text-center ${isWeekendNight(overview.nights[index] ?? "") ? WEEKEND : ""}`}>
                    <span className={`inline-flex size-8 items-center justify-center rounded-md font-medium ${cellStyle(free, room.totalUnits)}`}>
                      {free}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-stone-500">
        <span>{t.staff.grid.caption}</span>
        <Legend dot="bg-red-500" label={t.staff.grid.soldOut} />
        <Legend dot="bg-amber-500" label={t.staff.grid.few} />
      </div>
    </section>
  );
}

function Legend({ dot, label }: { dot: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`inline-block size-2 rounded-full ${dot}`} aria-hidden="true" />
      {label}
    </span>
  );
}
