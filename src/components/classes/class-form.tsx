"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { useMutation } from "@/components/ui/use-mutation";
import { api } from "@/lib/api";
import { CAT, COLOR_KEYS } from "@/lib/colors";
import { cn } from "@/lib/cn";
import type { ColorKey } from "@/server/db/schema";

export type ClassValues = {
  title: string;
  description: string;
  discipline: string;
  colorKey: ColorKey;
  defaultDurationMin: number;
  defaultCapacity: number;
};

const EMPTY: ClassValues = {
  title: "",
  description: "",
  discipline: "",
  colorKey: "mint",
  defaultDurationMin: 60,
  defaultCapacity: 12,
};

export function ClassFormDialog({
  open,
  onClose,
  classId,
  initial,
}: {
  open: boolean;
  onClose: () => void;
  classId?: number;
  initial?: ClassValues;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { run, pending, error } = useMutation();
  const [v, setV] = useState<ClassValues>(initial ?? EMPTY);
  const set = <K extends keyof ClassValues>(k: K, val: ClassValues[K]) => setV((p) => ({ ...p, [k]: val }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const res = await run(() =>
      classId
        ? api(`/classes/${classId}`, { method: "PATCH", body: v })
        : api<{ id: number }>("/classes", { body: v }),
    );
    if (!res) return;
    toast(classId ? "Class saved" : `Class "${v.title}" created`);
    onClose();
    if (!classId) router.push(`/classes/${(res as { id: number }).id}`);
  }

  return (
    <Dialog open={open} onClose={onClose} title={classId ? "Edit class" : "New class"}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Title">
          <Input required value={v.title} onChange={(e) => set("title", e.target.value)} />
        </Field>
        <Field label="Discipline" hint="For example Yoga, Dance, HIIT">
          <Input required value={v.discipline} onChange={(e) => set("discipline", e.target.value)} />
        </Field>
        <Field label="Description">
          <Textarea value={v.description} onChange={(e) => set("description", e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Default duration (min)">
            <Input type="number" min={5} max={600} required value={v.defaultDurationMin}
              onChange={(e) => set("defaultDurationMin", Number(e.target.value))} />
          </Field>
          <Field label="Default capacity">
            <Input type="number" min={1} max={500} required value={v.defaultCapacity}
              onChange={(e) => set("defaultCapacity", Number(e.target.value))} />
          </Field>
        </div>
        <fieldset>
          <legend className="text-small font-semibold mb-2">Colour</legend>
          <div className="flex gap-2">
            {COLOR_KEYS.map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => set("colorKey", k)}
                aria-pressed={v.colorKey === k}
                aria-label={k}
                className={cn(
                  "press h-11 w-11 rounded-full",
                  CAT[k].vivid,
                  v.colorKey === k && "ring-2 ring-shell ring-offset-2 ring-offset-surface",
                )}
              />
            ))}
          </div>
        </fieldset>
        <ErrorBanner message={error} />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={pending}>{classId ? "Save class" : "Create class"}</Button>
        </div>
      </form>
    </Dialog>
  );
}

export function NewClassButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>New class</Button>
      {open ? <ClassFormDialog open onClose={() => setOpen(false)} /> : null}
    </>
  );
}
