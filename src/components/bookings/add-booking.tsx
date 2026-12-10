"use client";
import { Search, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { useMutation } from "@/components/ui/use-mutation";
import { api } from "@/lib/api";
import { formatDay, formatPlainDate } from "@/lib/time";

type Member = { id: number; name: string; email: string; membershipExpiresOn: string; state: "active" | "expiring" | "expired" };

type Week = { date: string; outcome: "booked" | "waitlisted" | "skipped"; reason?: string };
type Series = { memberName: string; weeks: Week[] };

/**
 * Find a member and book them, for this session or every week from it. The
 * server decides Booked vs Waitlisted, and refuses expired members.
 */
export function AddBooking({ sessionId, full }: { sessionId: number; full: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Member[]>([]);
  const [weeks, setWeeks] = useState(1);
  const [series, setSeries] = useState<Series | null>(null);
  const { run, pending, error, setError } = useMutation();
  const { toast, flash } = useToast();

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      try {
        setResults(await api<Member[]>(`/members/search?q=${encodeURIComponent(q)}`));
      } catch {
        setResults([]);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [q, open]);

  function close() {
    setOpen(false);
    setQ("");
    setWeeks(1);
    setSeries(null);
  }

  async function book(m: Member) {
    if (weeks > 1) {
      // Weeks can turn out differently, so the result is listed rather than summed up in a toast.
      const res = await run(() => api<Series>("/bookings/recurring", { body: { sessionId, memberId: m.id, weeks } }));
      if (res) setSeries(res);
      return;
    }
    const res = await run(() =>
      api<{ booking: { id: number; status: string }; memberName: string }>("/bookings", { body: { sessionId, memberId: m.id } }),
    );
    if (!res) return;
    close();
    flash([res.booking.id]);
    toast(
      res.booking.status === "waitlisted"
        ? `${m.name} added to the waitlist (session is full)`
        : `${m.name} booked`,
    );
  }

  return (
    <>
      <Button onClick={() => { setError(null); setOpen(true); }}>
        <UserPlus size={18} aria-hidden /> {full ? "Add to waitlist" : "Book a member"}
      </Button>
      <Dialog open={open} onClose={close} title={series ? `Weekly booking for ${series.memberName}` : "Book a member"}>
        {series ? <SeriesResult weeks={series.weeks} onDone={close} /> : (<>
        <div className="relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" aria-hidden />
          <Input
            autoFocus
            placeholder="Search by name or email"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="rounded-full pl-11"
            aria-label="Search members"
          />
        </div>
        <Field
          label="Repeat"
          className="mt-4"
          hint={weeks > 1 ? "Same class, day and time. Full weeks go to the waitlist; weeks with no session are skipped." : undefined}
        >
          <Select value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>
            <option value={1}>Just this session</option>
            {[2, 3, 4, 6, 8, 12].map((n) => <option key={n} value={n}>Every week for {n} weeks</option>)}
          </Select>
        </Field>
        <div className="mt-3"><ErrorBanner message={error} /></div>
        <ul className="mt-3 flex max-h-80 flex-col gap-2 overflow-y-auto">
          {results.map((m) => (
            <li key={m.id}>
              <button
                onClick={() => book(m)}
                disabled={pending}
                className="press flex w-full items-center gap-3 rounded-md bg-surface-muted px-4 py-3 text-left hover:bg-primary-tint disabled:opacity-60"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{m.name}</span>
                  <span className="block text-caption text-ink-muted">
                    {m.email} · expires {formatPlainDate(m.membershipExpiresOn)}
                  </span>
                </span>
                {m.state !== "active" ? <StatusBadge status={m.state} /> : null}
              </button>
            </li>
          ))}
          {!results.length ? <li className="text-small text-ink-muted py-4 text-center">No members match.</li> : null}
        </ul>
        </>)}
      </Dialog>
    </>
  );
}

function SeriesResult({ weeks, onDone }: { weeks: Week[]; onDone: () => void }) {
  const count = (o: Week["outcome"]) => weeks.filter((w) => w.outcome === o).length;
  const parts = [
    `${count("booked")} booked`,
    count("waitlisted") ? `${count("waitlisted")} on the waitlist` : "",
    count("skipped") ? `${count("skipped")} skipped` : "",
  ].filter(Boolean);
  return (
    <div>
      <p role="status" className="text-small text-ink-muted">{parts.join(", ")}</p>
      <ul className="mt-3 max-h-80 overflow-y-auto">
        {weeks.map((w) => (
          <li key={w.date} className="flex min-h-12 items-center justify-between gap-4 border-t border-border py-2 text-small">
            <span className="font-semibold whitespace-nowrap tabular">{formatDay(`${w.date}T12:00:00Z`)}</span>
            {w.outcome === "skipped" ? (
              <span className="text-right text-ink-muted">Skipped: {w.reason}</span>
            ) : (
              <StatusBadge status={w.outcome} />
            )}
          </li>
        ))}
      </ul>
      <div className="flex justify-end pt-4">
        <Button autoFocus onClick={onDone}>Done</Button>
      </div>
    </div>
  );
}
