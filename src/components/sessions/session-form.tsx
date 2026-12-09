"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { useMutation } from "@/components/ui/use-mutation";
import { api } from "@/lib/api";

export type Option = { id: number; name: string };
export type SessionValues = {
  date: string;
  time: string;
  durationMin: number;
  capacity: number;
  roomId: number;
  primaryInstructorId: number;
};

/** Create (classId) or edit (sessionId) one session. Duration and capacity prefill from the class. */
export function SessionFormDialog({
  open,
  onClose,
  classId,
  sessionId,
  initial,
  rooms,
  instructors,
}: {
  open: boolean;
  onClose: () => void;
  classId?: number;
  sessionId?: number;
  initial: SessionValues;
  rooms: Option[];
  instructors: Option[];
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { run, pending, error } = useMutation();
  const [v, setV] = useState(initial);
  const set = <K extends keyof SessionValues>(k: K, val: SessionValues[K]) => setV((p) => ({ ...p, [k]: val }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    type Res = { id?: number; promoted?: { memberName: string }[] };
    const res = await run(() =>
      sessionId
        ? api<Res>(`/sessions/${sessionId}`, { method: "PATCH", body: v })
        : api<Res>(`/classes/${classId}/sessions`, { body: v }),
    );
    if (!res) return;
    onClose();
    if (sessionId) {
      const promoted = res.promoted ?? [];
      toast(
        promoted.length
          ? `Session saved · ${promoted.map((p) => p.memberName).join(", ")} moved off the waitlist`
          : "Session saved",
      );
    } else {
      toast("Session scheduled", { href: `/sessions/${res.id}`, label: "Open" });
      router.refresh();
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title={sessionId ? "Edit session" : "Add session"}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Date">
            <Input type="date" required value={v.date} onChange={(e) => set("date", e.target.value)} />
          </Field>
          <Field label="Start time">
            <Input type="time" required value={v.time} onChange={(e) => set("time", e.target.value)} />
          </Field>
          <Field label="Duration (min)">
            <Input type="number" min={5} max={600} required value={v.durationMin}
              onChange={(e) => set("durationMin", Number(e.target.value))} />
          </Field>
          <Field label="Capacity">
            <Input type="number" min={1} max={500} required value={v.capacity}
              onChange={(e) => set("capacity", Number(e.target.value))} />
          </Field>
        </div>
        <Field label="Room">
          <Select required value={v.roomId || ""} onChange={(e) => set("roomId", Number(e.target.value))}>
            <option value="" disabled>Choose a room</option>
            {rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
        </Field>
        <Field label="Primary instructor">
          <Select required value={v.primaryInstructorId || ""} onChange={(e) => set("primaryInstructorId", Number(e.target.value))}>
            <option value="" disabled>Choose an instructor</option>
            {instructors.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </Select>
        </Field>
        <ErrorBanner message={error} />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={pending}>{sessionId ? "Save session" : "Add session"}</Button>
        </div>
      </form>
    </Dialog>
  );
}
