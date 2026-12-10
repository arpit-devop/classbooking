"use client";
import { useState } from "react";
import { cn } from "@/lib/cn";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

type Cell = { weekday: number; hour: number; pct: number };

/**
 * Weekday x hour grid, one hue, stronger = more room time in use. It is a real
 * table with every value in the cells, so screen readers get the numbers;
 * hovering, tapping or tabbing to a cell shows its value in the line above.
 */
export function WeekHeatmap({ week }: { week: { weekday: number; hours: { hour: number; pct: number }[] }[] }) {
  const cells: Cell[] = week.flatMap((d) => d.hours.map((h) => ({ weekday: d.weekday, ...h })));
  const busiest = cells.reduce((a, b) => (b.pct > a.pct ? b : a));
  const max = Math.max(1, busiest.pct);
  const [active, setActive] = useState<Cell | null>(null);
  const shown = active ?? busiest;
  const ties = cells.filter((c) => c.pct === busiest.pct).length - 1;
  // The lightest used step starts at 18% so a little use never looks like none.
  const fill = (pct: number) =>
    pct ? `color-mix(in oklab, var(--primary-strong) ${Math.round(18 + (pct / max) * 82)}%, var(--surface))` : "var(--surface)";

  return (
    <div>
      <p className="text-small mb-4">
        {active ? null : <span className="text-ink-muted">Busiest: </span>}
        <b>
          {DAYS[shown.weekday - 1]} {hh(shown.hour)}–{hh(shown.hour + 1)}
        </b>
        {!active && ties ? ` and ${ties} other hour${ties === 1 ? "" : "s"}` : ""} · {shown.pct}% of room time in use
      </p>
      <div className="overflow-x-auto p-0.5">
        <table className="w-full min-w-[640px] table-fixed border-separate border-spacing-0.5" onMouseLeave={() => setActive(null)}>
          <caption className="sr-only">Percent of room time in use, by weekday and hour</caption>
          <thead>
            <tr className="text-caption text-ink-muted">
              <th className="w-12"><span className="sr-only">Day</span></th>
              {week[0].hours.map((h) => (
                <th key={h.hour} scope="col" className="pb-1 font-medium tabular">
                  {String(h.hour).padStart(2, "0")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {week.map((d) => (
              <tr key={d.weekday}>
                <th scope="row" className="text-caption text-ink-muted text-left font-medium">{DAYS[d.weekday - 1]}</th>
                {d.hours.map((h) => {
                  const cell = { weekday: d.weekday, ...h };
                  const on = active?.weekday === d.weekday && active.hour === h.hour;
                  return (
                    <td key={h.hour} className="p-0">
                      <button
                        type="button"
                        tabIndex={h.pct ? 0 : -1}
                        onMouseEnter={() => setActive(cell)}
                        onFocus={() => setActive(cell)}
                        onBlur={() => setActive(null)}
                        onClick={() => setActive(cell)}
                        className={cn("block h-8 w-full rounded-[4px]", on && "outline-2 outline-ink")}
                        style={{ backgroundColor: fill(h.pct) }}
                      >
                        <span className="sr-only">{h.pct}%</span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex items-center justify-end gap-1 text-caption text-ink-muted" aria-hidden>
        <span className="mr-1">0%</span>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <span key={f} className="h-3 w-7 rounded-[4px]" style={{ backgroundColor: fill(f * max) }} />
        ))}
        <span className="ml-1 tabular">{max}%</span>
      </div>
    </div>
  );
}
