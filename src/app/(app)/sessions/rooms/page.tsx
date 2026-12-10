import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { WeekHeatmap } from "@/components/rooms/week-heatmap";
import { Button, buttonClass } from "@/components/ui/button";
import { Card, CardTitle, EmptyState, ErrorBanner, PageHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/form";
import { addDays, formatPlainDate, isoWeekday, isPlainDate, todayInStudio } from "@/lib/time";
import { isStaff } from "@/server/actor";
import { load, pageContext } from "@/server/page";
import { CLOSE_HOUR, getRoomUtilization, OPEN_HOUR } from "@/server/services/room-utilization";

export const metadata = { title: "Room use · Studio Booking" };

const short = (n: number) => String(Number(n.toFixed(1)));

export default async function RoomsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const { actor, db } = await pageContext();
  const q = await searchParams;
  const today = todayInStudio();
  const monday = addDays(today, 1 - isoWeekday(today));
  const presets = [
    { label: "Last 4 weeks", from: addDays(today, -27), to: today },
    { label: "This week", from: monday, to: addDays(monday, 6) },
    { label: "Next 2 weeks", from: today, to: addDays(today, 13) },
  ];
  const from = isPlainDate(q.from) ? q.from : presets[0].from;
  const to = isPlainDate(q.to) ? q.to : presets[0].to;
  const { data, error } = await load(() => getRoomUtilization(db, actor, { from, to }));

  return (
    <div>
      <Link href="/sessions" className="text-small text-ink-muted mb-4 inline-flex items-center gap-1 hover:underline">
        <ChevronLeft size={16} aria-hidden /> Sessions
      </Link>
      <PageHeader title="Room use" subtitle={`${formatPlainDate(from)} to ${formatPlainDate(to)}`} />

      {isStaff(actor) ? (
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap gap-2">
            {presets.map((p) => {
              const active = p.from === from && p.to === to;
              return (
                <Link
                  key={p.label}
                  href={`/sessions/rooms?from=${p.from}&to=${p.to}`}
                  aria-current={active ? "true" : undefined}
                  className={buttonClass(active ? "primary" : "outline", "sm", "h-10")}
                >
                  {p.label}
                </Link>
              );
            })}
          </div>
          <form key={`${from}-${to}`} className="flex flex-wrap items-end gap-2">
            <Field label="From"><Input type="date" name="from" defaultValue={from} required /></Field>
            <Field label="To"><Input type="date" name="to" defaultValue={to} required /></Field>
            <Button type="submit" variant="secondary">Apply</Button>
          </form>
        </div>
      ) : null}

      <ErrorBanner message={error?.message} />
      {!data ? null : !data.totals.sessions ? (
        <EmptyState title="No sessions in these dates" body="Pick other dates to see how the rooms are used." />
      ) : (
        <div className="flex flex-col gap-6">
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Figure label="Sessions" value={String(data.totals.sessions)} />
            <Figure label="Hours booked" value={short(data.totals.hours)} />
            <Figure label="Room time in use" value={`${data.totals.inUsePct}%`} />
            <Figure label="Spots filled" value={`${data.totals.filledPct}%`} />
          </dl>

          <Card className="bg-surface-muted shadow-none">
            <CardTitle title="By room" />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-small">
                <thead>
                  <tr className="text-overline text-ink-muted text-left">
                    <th className="py-2 pr-4">Room</th>
                    <th className="px-4 py-2 text-right">Sessions</th>
                    <th className="px-4 py-2 text-right">Hours</th>
                    <th className="w-[30%] px-4 py-2">Time in use</th>
                    <th className="w-[34%] py-2 pl-4">Spots filled</th>
                  </tr>
                </thead>
                <tbody className="tabular">
                  {data.rooms.map((r) => (
                    <tr key={r.id} className="h-14 border-t border-border">
                      <th scope="row" className="pr-4 text-left font-semibold whitespace-nowrap">{r.name}</th>
                      <td className="px-4 text-right">{r.sessions}</td>
                      <td className="px-4 text-right">{short(r.hours)}</td>
                      <td className="px-4"><Meter pct={r.inUsePct} /></td>
                      <td className="pl-4">
                        {r.filledPct === null ? (
                          <span className="text-ink-muted">No sessions</span>
                        ) : (
                          <Meter pct={r.filledPct} note={`${r.taken} of ${r.seats}`} />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="bg-surface-muted shadow-none">
            <CardTitle overline="All rooms" title="Room time in use by day and hour" />
            <WeekHeatmap week={data.week} />
          </Card>

          <p className="text-caption text-ink-muted">
            Time in use assumes every room is open {String(OPEN_HOUR).padStart(2, "0")}:00–{CLOSE_HOUR}:00 every day.
            Spots filled counts booked, attended and no-show members. Sessions of archived classes are included.
          </p>
        </div>
      )}
    </div>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-surface-muted p-5">
      <dt className="text-small text-ink-muted">{label}</dt>
      <dd className="text-h1 mt-1">{value}</dd>
    </div>
  );
}

function Meter({ pct, note }: { pct: number; note?: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-primary-tint" aria-hidden>
        <div className="h-full rounded-full bg-primary-strong" style={{ width: `${pct}%` }} />
      </div>
      <span className="w-10 text-right font-semibold">{pct}%</span>
      {note ? <span className="w-24 text-right text-caption text-ink-muted">{note}</span> : null}
    </div>
  );
}
