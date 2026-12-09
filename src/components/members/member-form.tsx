"use client";
import { Pencil, UserPlus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { useMutation } from "@/components/ui/use-mutation";
import { api } from "@/lib/api";
import { addDays } from "@/lib/time";

type Values = { name: string; email: string; membershipExpiresOn: string };

export function MemberFormButton({
  memberId,
  initial,
  today,
  label,
  variant = "outline",
}: {
  memberId?: number;
  initial?: Values;
  today: string;
  label?: string;
  variant?: "outline" | "primary" | "secondary";
}) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<Values>(initial ?? { name: "", email: "", membershipExpiresOn: addDays(today, 30) });
  const { run, pending, error, setError } = useMutation();
  const { toast } = useToast();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(() =>
      memberId ? api(`/members/${memberId}`, { method: "PATCH", body: v }) : api("/members", { body: v }),
    );
    if (!ok) return;
    setOpen(false);
    toast(memberId ? `${v.name} saved` : `${v.name} added`);
    if (!memberId) setV({ name: "", email: "", membershipExpiresOn: addDays(today, 30) });
  }

  return (
    <>
      <Button
        variant={variant}
        size={memberId ? "sm" : "md"}
        onClick={() => {
          setError(null);
          if (initial) setV(initial);
          setOpen(true);
        }}
      >
        {memberId ? <Pencil size={16} aria-hidden /> : <UserPlus size={18} aria-hidden />}
        {label ?? (memberId ? "Edit" : "Add member")}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={memberId ? "Edit member" : "Add member"}>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="Name">
            <Input required value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
          </Field>
          <Field label="Email">
            <Input type="email" required value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
          </Field>
          <Field label="Membership expires on" hint="Members can book through this date.">
            <Input type="date" required value={v.membershipExpiresOn} onChange={(e) => setV({ ...v, membershipExpiresOn: e.target.value })} />
          </Field>
          <div className="flex flex-wrap gap-2">
            {[30, 90, 365].map((d) => (
              <button
                type="button"
                key={d}
                onClick={() => setV({ ...v, membershipExpiresOn: addDays(v.membershipExpiresOn > today ? v.membershipExpiresOn : today, d) })}
                className="press rounded-full border border-border px-3 py-1.5 text-caption font-semibold hover:bg-surface-muted"
              >
                +{d} days
              </button>
            ))}
          </div>
          <ErrorBanner message={error} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={pending}>{memberId ? "Save member" : "Add member"}</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
