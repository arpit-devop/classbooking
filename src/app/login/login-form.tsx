"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/form";
import { api } from "@/lib/api";

const DEMO = [
  { label: "Admin", email: "admin@studio.test" },
  { label: "Studio staff", email: "maya@studio.test" },
  { label: "Instructor", email: "ananya@studio.test" },
];

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      await api("/auth/login", { body: { email, password } });
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="mb-2">
        <h2 className="text-h2">Sign in</h2>
        <p className="text-small text-ink-muted mt-1">Use your studio email and password.</p>
      </div>
      <Field label="Email">
        <Input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="Password">
        <Input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </Field>
      <ErrorBanner message={error} />
      <Button type="submit" loading={pending} className="mt-2">
        Sign in
      </Button>

      <div className="mt-4 rounded-md bg-surface-muted p-4">
        <p className="text-overline text-ink-muted">Demo accounts · password studio123</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {DEMO.map((d) => (
            <button
              type="button"
              key={d.email}
              onClick={() => {
                setEmail(d.email);
                setPassword("studio123");
              }}
              className="press rounded-full border border-border bg-surface px-3 py-1.5 text-caption font-semibold"
            >
              {d.label}: {d.email}
            </button>
          ))}
        </div>
      </div>
    </form>
  );
}
