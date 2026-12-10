"use client";
import { KeyRound, Pencil, UserCheck, UserPlus, UserX } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { useMutation } from "@/components/ui/use-mutation";
import { api } from "@/lib/api";

const PASSWORD_HINT = "At least 8 characters. Share it with them privately.";
const EMPTY = { name: "", email: "", role: "staff", password: "" };

export function AddAccountButton() {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(EMPTY);
  const { run, pending, error, setError } = useMutation();
  const { toast } = useToast();

  // The password never outlives the dialog.
  function close() {
    setOpen(false);
    setV(EMPTY);
    setError(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(() => api("/accounts", { body: v }));
    if (!ok) return;
    toast(`${v.name} can now sign in`);
    close();
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UserPlus size={18} aria-hidden /> Add account
      </Button>
      <Dialog open={open} onClose={close} title="Add account">
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="Role" hint="This can't be changed later.">
            <Select value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })}>
              <option value="staff">Studio staff</option>
              <option value="instructor">Instructor</option>
            </Select>
          </Field>
          <Field label="Name">
            <Input required maxLength={120} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
          </Field>
          <Field label="Email">
            <Input type="email" autoComplete="off" required value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
          </Field>
          <Field label="Password" hint={PASSWORD_HINT}>
            <Input
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={v.password}
              onChange={(e) => setV({ ...v, password: e.target.value })}
            />
          </Field>
          <ErrorBanner message={error} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={close}>Cancel</Button>
            <Button type="submit" loading={pending}>Add account</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}

export function AccountActions({
  id,
  name,
  email,
  active,
  upcomingSessions,
}: {
  id: number;
  name: string;
  email: string;
  active: boolean;
  upcomingSessions: number;
}) {
  const [open, setOpen] = useState<"edit" | "password" | "deactivate" | null>(null);
  const [v, setV] = useState({ name, email });
  const [password, setPassword] = useState("");
  const { run, pending, error, setError } = useMutation();
  const { toast } = useToast();

  function show(which: "edit" | "password" | "deactivate") {
    setError(null);
    setV({ name, email });
    setOpen(which);
  }
  function close() {
    setOpen(null);
    setPassword("");
    setError(null);
  }
  async function act(message: string, fn: () => Promise<unknown>) {
    if (!(await run(fn))) return;
    toast(message);
    close();
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex justify-end gap-2">
        <Button size="sm" variant="outline" aria-label={`Edit ${name}`} onClick={() => show("edit")}>
          <Pencil size={16} aria-hidden /> Edit
        </Button>
        <Button size="sm" variant="outline" aria-label={`Reset password for ${name}`} onClick={() => show("password")}>
          <KeyRound size={16} aria-hidden /> Password
        </Button>
        {active ? (
          <Button size="sm" variant="destructive" aria-label={`Deactivate ${name}`} onClick={() => show("deactivate")}>
            <UserX size={16} aria-hidden /> Deactivate
          </Button>
        ) : (
          <Button
            size="sm"
            variant="secondary"
            aria-label={`Reactivate ${name}`}
            loading={pending && !open}
            onClick={() => act(`${name} can sign in again`, () => api(`/accounts/${id}/reactivate`, { method: "POST" }))}
          >
            <UserCheck size={16} aria-hidden /> Reactivate
          </Button>
        )}
      </div>
      {error && !open ? <p role="alert" className="text-caption text-danger">{error}</p> : null}

      <Dialog open={open === "edit"} onClose={close} title="Edit account">
        <form
          className="flex flex-col gap-4 text-left"
          onSubmit={(e) => {
            e.preventDefault();
            act(`${v.name} saved`, () => api(`/accounts/${id}`, { method: "PATCH", body: v }));
          }}
        >
          <Field label="Name">
            <Input required maxLength={120} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
          </Field>
          <Field label="Email" hint="They sign in with this.">
            <Input type="email" autoComplete="off" required value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />
          </Field>
          <ErrorBanner message={error} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={close}>Cancel</Button>
            <Button type="submit" loading={pending}>Save account</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={open === "password"} onClose={close} title={`New password for ${name}`}>
        <form
          className="flex flex-col gap-4 text-left"
          onSubmit={(e) => {
            e.preventDefault();
            act(`Password changed for ${name}`, () => api(`/accounts/${id}/password`, { body: { password } }));
          }}
        >
          <p className="text-small text-ink-muted">This signs them out everywhere. They need the new password to get back in.</p>
          <Field label="New password" hint={PASSWORD_HINT}>
            <Input
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <ErrorBanner message={error} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={close}>Cancel</Button>
            <Button type="submit" loading={pending}>Change password</Button>
          </div>
        </form>
      </Dialog>

      <Dialog open={open === "deactivate"} onClose={close} title={`Deactivate ${name}?`}>
        <div className="flex flex-col gap-4 text-left">
          <p className="text-small text-ink-muted">
            They&apos;re signed out now and can&apos;t sign in until you reactivate them. Their past work stays in the history.
          </p>
          {upcomingSessions ? (
            <p className="rounded-sm bg-accent-tint px-4 py-3 text-small text-accent-on-tint">
              {name} is still on {upcomingSessions} upcoming session{upcomingSessions === 1 ? "" : "s"}. Those stay on the
              schedule, so give them to another instructor.
            </p>
          ) : null}
          <ErrorBanner message={error} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={close}>Keep active</Button>
            <Button
              variant="destructive"
              loading={pending}
              onClick={() => act(`${name} deactivated`, () => api(`/accounts/${id}/deactivate`, { method: "POST" }))}
            >
              Deactivate
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
