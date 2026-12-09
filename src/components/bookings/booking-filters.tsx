"use client";
import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Select } from "@/components/ui/form";

/** Update query params (dropping empty ones, resetting to page 1) and let the server re-render. */
function useQueryUpdater() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    if (!("page" in changes)) next.delete("page");
    start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };
  return { update, pending, params };
}

export function SearchField({ placeholder = "Search member name or email", label = "Search" }: { placeholder?: string; label?: string }) {
  const { update, params, pending } = useQueryUpdater();
  const [q, setQ] = useState(params.get("q") ?? "");
  useEffect(() => {
    const current = params.get("q") ?? "";
    if (q === current) return;
    const t = setTimeout(() => update({ q: q.trim() || null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  return (
    <div className="relative w-full max-w-sm">
      <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" aria-hidden />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        aria-busy={pending}
        className="h-[52px] w-full rounded-full border border-border bg-surface-muted pl-11 pr-4 text-body outline-none placeholder:text-ink-muted focus:ring-2 focus:ring-primary-strong"
      />
    </div>
  );
}

export function ClassSessionFilters({
  classes,
  sessions,
}: {
  classes: { id: number; title: string }[];
  sessions: { id: number; label: string }[];
}) {
  const { update, params } = useQueryUpdater();
  const classId = params.get("classId") ?? "";
  const sessionId = params.get("sessionId") ?? "";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        aria-label="Filter by class"
        value={classId}
        onChange={(e) => update({ classId: e.target.value || null, sessionId: null })}
        className="h-11 w-auto rounded-full border border-border bg-surface"
      >
        <option value="">All classes</option>
        {classes.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
      </Select>
      {classId || sessionId ? (
        <Select
          aria-label="Filter by session"
          value={sessionId}
          onChange={(e) => update({ sessionId: e.target.value || null })}
          className="h-11 w-auto max-w-72 rounded-full border border-border bg-surface"
        >
          <option value="">All sessions</option>
          {sessions.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </Select>
      ) : null}
      {classId || sessionId || params.get("q") || params.get("status") ? (
        <button
          onClick={() => update({ classId: null, sessionId: null, q: null, status: null })}
          className="press inline-flex h-11 items-center gap-1 rounded-full px-3 text-small font-semibold text-primary-strong hover:bg-surface-muted"
        >
          <X size={16} aria-hidden /> Clear filters
        </button>
      ) : null}
    </div>
  );
}
