"use client";
import { CalendarCheck, CalendarX } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { StatusBadge } from "@/components/ui/status-badge";
import { useMutation } from "@/components/ui/use-mutation";
import type { Option } from "@/components/sessions/session-form";
import { api } from "@/lib/api";
import { addDays } from "@/lib/time";
import { cn } from "@/lib/cn";

type Result = {
  created: { id: number; date: string; label: string }[];
  skipped: { date: string; label: string; reason: string }[];
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function GenerateDialog({
  open,
  onClose,
  classId,
  defaults,
  rooms,
  instructors,
  today,
}: {
  open: boolean;
  onClose: () => void;
  classId: number;
  defaults: { durationMin: number; capacity: number };
  rooms: Option[];
  instructors: Option[];
  today: string;
}) {
  const { run, pending, error } = useMutation();
  const [result, setResult] = useState<Result | null>(null);
  const [v, setV] = useState({
    weekdays: [] as number[],
    time: "18:00",
    fromDate: addDays(today, 1),
    toDate: addDays(today, 28),
    roomId: 0,
    primaryInstructorId: 0,
    durationMin: defaults.durationMin,
    capacity: defaults.capacity,
  });
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((p) => ({ ...p, [k]: val }));
  const toggleDay = (d: number) =>
    set("weekdays", v.weekdays.includes(d) ? v.weekdays.filter((x) => x !== d) : [...v.weekdays, d].sort());

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await run(() => api<Result>(`/classes/${classId}/sessions/generate`, { body: v }));
    if (res) setResult(res);
  }

  return (
    <Dialog open={open} onClose={onClose} title={result ? "Schedule generated" : "Generate recurring sessions"} wide>
      {result ? (
        <div>
          <div className="grid gap-4 md:grid-cols-2">
            <section>
              <h3 className="text-h3 mb-3 flex items-center gap-2">
                <CalendarCheck size={20} aria-hidden /> Created ({result.created.length})
              </h3>
              <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto">
                {result.created.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 rounded-md bg-surface-muted px-4 py-3 text-small">
                    <Link href={`/sessions/${c.id}`} className="font-semibold hover:underline">{c.label}</Link>
                    <StatusBadge status="attended" className="[&>svg]:hidden" />
                  </li>
                ))}
                {!result.created.length ? <li className="text-small text-ink-muted">No sessions were created.</li> : null}
              </ul>
            </section>
            <section>
              <h3 className="text-h3 mb-3 flex items-center gap-2">
                <CalendarX size={20} aria-hidden /> Skipped ({result.skipped.length})
              </h3>
              <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto">
                {result.skipped.map((s) => (
                  <li key={s.date} className="rounded-md bg-surface-muted px-4 py-3 text-small">
                    <p className="font-semibold">{s.label}</p>
                    <p className="text-danger">{s.reason}</p>
                  </li>
                ))}
                {!result.skipped.length ? <li className="text-small text-ink-muted">No clashes. Every date was created.</li> : null}
              </ul>
            </section>
          </div>
          <div className="mt-6 flex justify-end">
            <Button onClick={onClose}>Done</Button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <fieldset>
            <legend className="text-small font-semibold mb-2">Repeat every</legend>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((d, i) => {
                const on = v.weekdays.includes(i + 1);
                return (
                  <button
                    type="button"
                    key={d}
                    aria-pressed={on}
                    onClick={() => toggleDay(i + 1)}
                    className={cn(
                      "press h-10 rounded-full px-4 text-small font-semibold",
                      on ? "bg-shell text-ink-on-shell" : "border-[1.5px] border-ink bg-surface text-ink",
                    )}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            <Field label="From">
              <Input type="date" required value={v.fromDate} onChange={(e) => set("fromDate", e.target.value)} />
            </Field>
            <Field label="Until">
              <Input type="date" required value={v.toDate} onChange={(e) => set("toDate", e.target.value)} />
            </Field>
            <Field label="Start time">
              <Input type="time" required value={v.time} onChange={(e) => set("time", e.target.value)} />
            </Field>
            <Field label="Duration (min)">
              <Input type="number" min={5} max={600} value={v.durationMin} onChange={(e) => set("durationMin", Number(e.target.value))} />
            </Field>
            <Field label="Capacity">
              <Input type="number" min={1} max={500} value={v.capacity} onChange={(e) => set("capacity", Number(e.target.value))} />
            </Field>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Room">
              <Select required value={v.roomId || ""} onChange={(e) => set("roomId", Number(e.target.value))}>
                <option value="" disabled>Choose a room</option>
                {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Select>
            </Field>
            <Field label="Instructor">
              <Select required value={v.primaryInstructorId || ""} onChange={(e) => set("primaryInstructorId", Number(e.target.value))}>
                <option value="" disabled>Choose an instructor</option>
                {instructors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
              </Select>
            </Field>
          </div>
          <p className="text-caption text-ink-muted">
            Dates where the room or instructor is already busy are skipped and listed; the rest are created.
          </p>
          <ErrorBanner message={error} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={pending} disabled={!v.weekdays.length}>Generate sessions</Button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
