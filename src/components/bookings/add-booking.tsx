"use client";
import { Search, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/form";
import { StatusBadge } from "@/components/ui/status-badge";
import { useToast } from "@/components/ui/toast";
import { useMutation } from "@/components/ui/use-mutation";
import { api } from "@/lib/api";
import { formatPlainDate } from "@/lib/time";

type Member = { id: number; name: string; email: string; membershipExpiresOn: string; state: "active" | "expiring" | "expired" };

/** Find a member and book them. The server decides Booked vs Waitlisted, and refuses expired members. */
export function AddBooking({ sessionId, full }: { sessionId: number; full: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Member[]>([]);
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

  async function book(m: Member) {
    const res = await run(() =>
      api<{ booking: { id: number; status: string }; memberName: string }>("/bookings", { body: { sessionId, memberId: m.id } }),
    );
    if (!res) return;
    setOpen(false);
    setQ("");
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
      <Dialog open={open} onClose={() => setOpen(false)} title="Book a member">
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
      </Dialog>
    </>
  );
}
