"use client";
import { Plus, X } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui/toast";
import { useMutation } from "@/components/ui/use-mutation";
import { Select } from "@/components/ui/form";
import { api } from "@/lib/api";
import type { Option } from "./session-form";

export function CoInstructors({
  sessionId,
  current,
  candidates,
  canEdit,
}: {
  sessionId: number;
  current: Option[];
  candidates: Option[];
  canEdit: boolean;
}) {
  const { run, pending, error } = useMutation();
  const { toast } = useToast();
  const [adding, setAdding] = useState(false);

  async function add(id: number) {
    const ok = await run(() => api(`/sessions/${sessionId}/co-instructors`, { body: { instructorId: id } }));
    if (ok) {
      toast("Co-instructor added");
      setAdding(false);
    }
  }
  async function remove(o: Option) {
    const ok = await run(() => api(`/sessions/${sessionId}/co-instructors/${o.id}`, { method: "DELETE" }));
    if (ok) toast(`${o.name} removed as co-instructor`);
  }

  return (
    <div>
      <ul className="flex flex-wrap items-center gap-2">
        {current.map((c) => (
          <li key={c.id} className="inline-flex h-9 items-center gap-1 rounded-full bg-surface pl-3 pr-1 text-small font-semibold">
            {c.name}
            {canEdit ? (
              <button
                onClick={() => remove(c)}
                disabled={pending}
                aria-label={`Remove ${c.name}`}
                className="press flex h-7 w-7 items-center justify-center rounded-full hover:bg-surface-muted"
              >
                <X size={14} aria-hidden />
              </button>
            ) : <span className="w-2" />}
          </li>
        ))}
        {!current.length ? <li className="text-small text-ink-muted">No co-instructors</li> : null}
        {canEdit && candidates.length ? (
          adding ? (
            <li>
              <Select
                autoFocus
                defaultValue=""
                disabled={pending}
                onChange={(e) => e.target.value && add(Number(e.target.value))}
                onBlur={() => !pending && setAdding(false)}
                className="h-9 rounded-full"
                aria-label="Choose a co-instructor"
              >
                <option value="" disabled>Choose instructor</option>
                {candidates.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </li>
          ) : (
            <li>
              <button
                onClick={() => setAdding(true)}
                className="press inline-flex h-9 items-center gap-1 rounded-full border border-dashed border-ink-muted px-3 text-small font-semibold"
              >
                <Plus size={14} aria-hidden /> Add
              </button>
            </li>
          )
        ) : null}
      </ul>
      {error ? <p role="alert" className="page-enter mt-2 text-caption text-danger">{error}</p> : null}
    </div>
  );
}
