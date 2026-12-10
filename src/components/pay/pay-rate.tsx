"use client";
import { Trash2, Wallet } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { useMutation } from "@/components/ui/use-mutation";
import { api } from "@/lib/api";
import { formatPaise } from "@/lib/money";
import { formatPlainDate } from "@/lib/time";

type Rate = { from: string; amountPaise: number };

/** Set what an instructor earns per session from a date on, and see or undo earlier rates. */
export function PayRateButton({ id, name, rates, defaultFrom }: { id: number; name: string; rates: Rate[]; defaultFrom: string }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [from, setFrom] = useState(defaultFrom);
  const { run, pending, error, setError } = useMutation();
  const { toast } = useToast();

  function show() {
    setError(null);
    setAmount("");
    setFrom(defaultFrom);
    setOpen(true);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run(() => api(`/accounts/${id}/pay-rate`, { method: "PUT", body: { amount: Number(amount), from } }));
    if (!ok) return;
    toast(`${name}'s rate saved from ${formatPlainDate(from)}`);
    setOpen(false);
  }

  async function remove(r: Rate) {
    const ok = await run(() => api(`/accounts/${id}/pay-rate`, { method: "DELETE", body: { from: r.from } }));
    if (ok) toast(`Rate from ${formatPlainDate(r.from)} removed`);
  }

  return (
    <>
      <Button size="sm" variant="outline" aria-label={`Set pay rate for ${name}`} onClick={show}>
        <Wallet size={16} aria-hidden /> Set rate
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`Pay rate for ${name}`}>
        <form onSubmit={save} className="flex flex-col gap-4 text-left">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Rupees per session">
              <Input
                type="number"
                inputMode="decimal"
                min={0}
                max={100000}
                step="0.01"
                required
                autoFocus
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </Field>
            <Field label="From">
              <Input type="date" required value={from} onChange={(e) => setFrom(e.target.value)} />
            </Field>
          </div>
          <p className="text-small text-ink-muted">
            Applies to sessions on or after this date, until the next rate. Earlier sessions keep their old rate.
          </p>
          {rates.length ? (
            <div>
              <h3 className="text-overline text-ink-muted mb-1">Rates so far</h3>
              <ul className="max-h-48 overflow-y-auto">
                {[...rates].reverse().map((r) => (
                  <li key={r.from} className="flex items-center justify-between gap-3 border-t border-border py-2 text-small">
                    <span>
                      <span className="font-semibold tabular">{formatPaise(r.amountPaise)}</span>{" "}
                      <span className="text-ink-muted">from {formatPlainDate(r.from)}</span>
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={pending}
                      aria-label={`Remove the rate from ${formatPlainDate(r.from)}`}
                      onClick={() => remove(r)}
                    >
                      <Trash2 size={16} aria-hidden /> Remove
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <ErrorBanner message={error} />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" loading={pending}>Save rate</Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
