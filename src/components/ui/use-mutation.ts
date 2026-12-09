"use client";
import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";

/**
 * Run a server mutation, keep its error message, and refresh the server
 * components afterwards so the page shows what the server now says. Nothing
 * changes on screen until the server has confirmed (motion.md rule 6).
 */
export function useMutation() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async <T,>(fn: () => Promise<T>, opts: { refresh?: boolean } = {}): Promise<T | undefined> => {
      setPending(true);
      setError(null);
      try {
        const result = await fn();
        if (opts.refresh !== false) startTransition(() => router.refresh());
        return result;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
        return undefined;
      } finally {
        setPending(false);
      }
    },
    [router],
  );

  return { run, pending: pending || refreshing, error, setError };
}
