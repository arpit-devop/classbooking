"use client";
import { Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { useMutation } from "@/components/ui/use-mutation";
import { api } from "@/lib/api";
import { SessionFormDialog, type Option, type SessionValues } from "./session-form";

export function SessionAdmin({
  sessionId,
  classId,
  initial,
  rooms,
  instructors,
}: {
  sessionId: number;
  classId: number;
  initial: SessionValues;
  rooms: Option[];
  instructors: Option[];
}) {
  const [open, setOpen] = useState<"edit" | "delete" | null>(null);
  const { run, pending, error, setError } = useMutation();
  const router = useRouter();
  const { toast } = useToast();

  async function remove() {
    const ok = await run(() => api(`/sessions/${sessionId}`, { method: "DELETE" }), { refresh: false });
    if (!ok) return;
    toast("Session deleted");
    router.replace(`/classes/${classId}`);
  }

  return (
    <>
      <Button variant="outline" onClick={() => setOpen("edit")}>
        <Pencil size={18} aria-hidden /> Edit
      </Button>
      <Button variant="destructive" onClick={() => { setError(null); setOpen("delete"); }}>
        <Trash2 size={18} aria-hidden /> Delete
      </Button>
      {open === "edit" ? (
        <SessionFormDialog open onClose={() => setOpen(null)} sessionId={sessionId} initial={initial} rooms={rooms} instructors={instructors} />
      ) : null}
      <Dialog open={open === "delete"} onClose={() => setOpen(null)} title="Delete this session?">
        <p className="text-body text-ink-muted">
          Sessions that have bookings can&apos;t be deleted, because their booking history is permanent.
        </p>
        <div className="mt-4"><ErrorBanner message={error} /></div>
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setOpen(null)}>Keep session</Button>
          <Button variant="destructive" loading={pending} onClick={remove}>Delete session</Button>
        </div>
      </Dialog>
    </>
  );
}
