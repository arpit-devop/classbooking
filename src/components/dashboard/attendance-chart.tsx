"use client";
import { useState } from "react";
import { formatPlainDate } from "@/lib/time";
import { cn } from "@/lib/cn";

/**
 * The dashboard's one hero card: attended bookings per week, last 8 weeks.
 * Capsule bars scaled to the 8-week max, with a table view for screen readers.
 * The card is periwinkle in chart view and rose in table view, so the switch
 * is obvious at a glance; both fills take ink-on-primary text in either theme.
 * Both views fill the same box, so switching never resizes the card: the table
 * scrolls inside it.
 */
export function AttendanceChart({ weeks }: { weeks: { week: string; attended: number }[] }) {
  const [table, setTable] = useState(false);
  const max = Math.max(1, ...weeks.map((w) => w.attended));
  const total = weeks.reduce((s, w) => s + w.attended, 0);
  const last = weeks.at(-1)?.attended ?? 0;
  const prev = weeks.at(-2)?.attended ?? 0;
  const summary = `Attendance over the last 8 weeks: ${total} total. This week ${last}, last week ${prev}.`;

  return (
    <section
      aria-label={summary}
      className={cn(
        "flex h-full flex-col rounded-lg p-6 text-ink-on-primary transition-colors duration-[var(--dur-base)] ease-[var(--ease-out)]",
        table ? "bg-cat-rose-vivid" : "bg-primary",
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-overline opacity-80">Last 8 weeks</p>
          <h2 className="text-h2">Attendance per week</h2>
          <p className="text-small mt-1 opacity-90">{total} attended in total</p>
        </div>
        <div role="group" aria-label="View" className="flex rounded-full bg-ink-on-primary/10 p-1">
          {(["Chart", "Table"] as const).map((v) => {
            const active = (v === "Table") === table;
            return (
              <button
                key={v}
                onClick={() => setTable(v === "Table")}
                aria-pressed={active}
                className={cn(
                  "press rounded-full px-3 py-1 text-caption font-semibold",
                  active ? cn("bg-ink-on-primary", table ? "text-cat-rose-vivid" : "text-primary") : "text-ink-on-primary",
                )}
              >
                {v}
              </button>
            );
          })}
        </div>
      </div>

      <div className="relative mt-6 min-h-56 flex-1">
        {table ? (
          <div
            role="region"
            aria-label="Attendance per week, table"
            tabIndex={0}
            className="page-enter absolute inset-0 overflow-y-auto overscroll-contain rounded-sm pr-3 [scrollbar-color:var(--ink-on-primary)_transparent] [scrollbar-width:thin] focus-visible:outline-ink-on-primary"
          >
            <table className="w-full text-small">
              <thead className="sticky top-0 bg-cat-rose-vivid">
                <tr className="text-overline text-left">
                  <th className="py-2">Week of</th>
                  <th className="py-2 text-right">Attended</th>
                </tr>
              </thead>
              <tbody className="tabular">
                {weeks.map((w) => (
                  <tr key={w.week} className="border-t border-ink-on-primary/20">
                    <td className="py-2">{formatPlainDate(w.week)}</td>
                    <td className="py-2 text-right font-semibold">{w.attended}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="absolute inset-0 flex items-end justify-between gap-2" aria-hidden>
            {[0.25, 0.5, 0.75, 1].map((f) => (
              <div
                key={f}
                className="absolute inset-x-0 border-t border-dashed border-ink-on-primary/25"
                style={{ bottom: `calc(${f} * (100% - 28px) + 28px)` }}
              />
            ))}
            {weeks.map((w, i) => {
              const current = i === weeks.length - 1;
              const pct = w.attended / max;
              return (
                <div key={w.week} className="relative z-10 flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                  <div
                    className={cn(
                      "bar-grow flex w-9 max-w-full flex-col items-center rounded-full pt-1",
                      current ? "bg-ink-on-primary" : "bg-ink-on-primary/35",
                    )}
                    style={{
                      height: `max(40px, calc(${pct} * (100% - 28px)))`,
                      animationDelay: `calc(200ms + var(--stagger) * ${i})`,
                    }}
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary text-caption font-bold tabular text-ink-on-primary">
                      {w.attended}
                    </span>
                  </div>
                  {/* Eight dates don't fit side by side on a phone, so every other one is left out there. */}
                  <span className={cn("text-caption whitespace-nowrap opacity-90", i % 2 === 0 && "max-sm:invisible")}>
                    {formatPlainDate(w.week).replace(/ \d{4}$/, "")}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
