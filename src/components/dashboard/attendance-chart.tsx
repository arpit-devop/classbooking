"use client";
import { useState } from "react";
import { formatPlainDate } from "@/lib/time";
import { cn } from "@/lib/cn";

/**
 * The dashboard's one hero card: attended bookings per week, last 8 weeks.
 * Capsule bars scaled to the 8-week max, with a table view for screen readers.
 */
export function AttendanceChart({ weeks }: { weeks: { week: string; attended: number }[] }) {
  const [table, setTable] = useState(false);
  const max = Math.max(1, ...weeks.map((w) => w.attended));
  const total = weeks.reduce((s, w) => s + w.attended, 0);
  const last = weeks.at(-1)?.attended ?? 0;
  const prev = weeks.at(-2)?.attended ?? 0;
  const summary = `Attendance over the last 8 weeks: ${total} total. This week ${last}, last week ${prev}.`;

  return (
    <section aria-label={summary} className="flex flex-col rounded-lg bg-accent p-6 text-accent-ink">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-overline opacity-80">Last 8 weeks</p>
          <h2 className="text-h2">Attendance per week</h2>
          <p className="text-small mt-1 opacity-90">{total} attended in total</p>
        </div>
        <div role="group" aria-label="View" className="flex rounded-full bg-accent-ink/10 p-1">
          {(["Chart", "Table"] as const).map((v) => {
            const active = (v === "Table") === table;
            return (
              <button
                key={v}
                onClick={() => setTable(v === "Table")}
                aria-pressed={active}
                className={cn(
                  "press rounded-full px-3 py-1 text-caption font-semibold",
                  active ? "bg-accent-ink text-accent" : "text-accent-ink",
                )}
              >
                {v}
              </button>
            );
          })}
        </div>
      </div>

      {table ? (
        <table className="mt-6 w-full text-small">
          <thead>
            <tr className="text-overline text-left opacity-80">
              <th className="py-2">Week of</th>
              <th className="py-2 text-right">Attended</th>
            </tr>
          </thead>
          <tbody className="tabular">
            {weeks.map((w) => (
              <tr key={w.week} className="border-t border-accent-ink/20">
                <td className="py-2">{formatPlainDate(w.week)}</td>
                <td className="py-2 text-right font-semibold">{w.attended}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="relative mt-6 flex h-72 items-end justify-between gap-2" aria-hidden>
          {[0.25, 0.5, 0.75, 1].map((f) => (
            <div
              key={f}
              className="absolute inset-x-0 border-t border-dashed border-accent-ink/25"
              style={{ bottom: `calc(${f} * (100% - 28px) + 28px)` }}
            />
          ))}
          {weeks.map((w, i) => {
            const current = i === weeks.length - 1;
            const pct = w.attended / max;
            return (
              <div key={w.week} className="relative z-10 flex h-full flex-1 flex-col items-center justify-end gap-2">
                <div
                  className={cn(
                    "bar-grow flex w-10 max-w-full flex-col items-center rounded-full pt-1",
                    current ? "bg-accent-ink" : "bg-accent-deep",
                  )}
                  style={{
                    height: `max(44px, calc(${pct} * (100% - 28px)))`,
                    animationDelay: `calc(200ms + var(--stagger) * ${i})`,
                  }}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-caption font-bold tabular text-accent-ink">
                    {w.attended}
                  </span>
                </div>
                <span className="text-caption whitespace-nowrap opacity-90">
                  {formatPlainDate(w.week).replace(/ \d{4}$/, "")}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
