"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/card";
import { Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { useMutation } from "@/components/ui/use-mutation";
import { api } from "@/lib/api";

/** Notes are appended to the timeline. There is no edit: a correction is a new note. */
export function AddNote({ bookingId }: { bookingId: number }) {
  const [note, setNote] = useState("");
  const { run, pending, error } = useMutation();
  const { toast } = useToast();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(() => api(`/bookings/${bookingId}/notes`, { body: { note } }));
    if (ok) {
      setNote("");
      toast("Note added to the history");
    }
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <label className="text-small font-semibold" htmlFor="note">Add a note</label>
      <Textarea id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Visible to staff and instructors. Notes can't be edited later." />
      <ErrorBanner message={error} />
      <div className="flex justify-end">
        <Button type="submit" loading={pending} disabled={!note.trim()}>Add note</Button>
      </div>
    </form>
  );
}
