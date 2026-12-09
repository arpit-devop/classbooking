"use client";
import { Archive, ArchiveRestore, CalendarPlus, Pencil, Repeat } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { useMutation } from "@/components/ui/use-mutation";
import { SessionFormDialog, type Option } from "@/components/sessions/session-form";
import { api } from "@/lib/api";
import { addDays } from "@/lib/time";
import { ClassFormDialog, type ClassValues } from "./class-form";
import { GenerateDialog } from "./generate-dialog";

export function ClassActions({
  classId,
  values,
  archived,
  rooms,
  instructors,
  today,
}: {
  classId: number;
  values: ClassValues;
  archived: boolean;
  rooms: Option[];
  instructors: Option[];
  today: string;
}) {
  const [open, setOpen] = useState<"edit" | "session" | "generate" | null>(null);
  const { run, pending, error } = useMutation();
  const { toast } = useToast();
  const close = () => setOpen(null);

  async function toggleArchive() {
    const ok = await run(() => api(`/classes/${classId}/${archived ? "restore" : "archive"}`, { method: "POST" }));
    if (ok) toast(archived ? "Class restored" : "Class archived · its sessions and bookings are kept");
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        {!archived ? (
          <>
            <Button variant="secondary" onClick={() => setOpen("generate")}>
              <Repeat size={18} aria-hidden /> Generate schedule
            </Button>
            <Button onClick={() => setOpen("session")}>
              <CalendarPlus size={18} aria-hidden /> Add session
            </Button>
          </>
        ) : null}
        <Button variant="outline" onClick={() => setOpen("edit")}>
          <Pencil size={18} aria-hidden /> Edit
        </Button>
        <Button variant={archived ? "primary" : "outline"} onClick={toggleArchive} loading={pending}>
          {archived ? <ArchiveRestore size={18} aria-hidden /> : <Archive size={18} aria-hidden />}
          {archived ? "Restore" : "Archive"}
        </Button>
      </div>
      <ErrorBanner message={error} />

      {open === "edit" ? <ClassFormDialog open onClose={close} classId={classId} initial={values} /> : null}
      {open === "session" ? (
        <SessionFormDialog
          open
          onClose={close}
          classId={classId}
          rooms={rooms}
          instructors={instructors}
          initial={{
            date: addDays(today, 1),
            time: "18:00",
            durationMin: values.defaultDurationMin,
            capacity: values.defaultCapacity,
            roomId: 0,
            primaryInstructorId: 0,
          }}
        />
      ) : null}
      {open === "generate" ? (
        <GenerateDialog
          open
          onClose={close}
          classId={classId}
          defaults={{ durationMin: values.defaultDurationMin, capacity: values.defaultCapacity }}
          rooms={rooms}
          instructors={instructors}
          today={today}
        />
      ) : null}
    </div>
  );
}
