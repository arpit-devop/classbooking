"use client";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type Toast = { id: number; message: React.ReactNode; href?: string; linkLabel?: string };
type Ctx = {
  toast: (message: React.ReactNode, link?: { href: string; label: string }) => void;
  /** Booking ids to flash once after the next render (waitlist promotion). */
  highlight: Set<number>;
  flash: (ids: number[]) => void;
};

const ToastContext = createContext<Ctx | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<Toast | null>(null);
  const [highlight, setHighlight] = useState<Set<number>>(new Set());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hovered = useRef(false);

  const schedule = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (!hovered.current) setCurrent(null);
    }, 4000);
  }, []);

  const toast = useCallback<Ctx["toast"]>(
    (message, link) => {
      setCurrent({ id: Date.now(), message, href: link?.href, linkLabel: link?.label });
      schedule();
    },
    [schedule],
  );

  const flash = useCallback((ids: number[]) => {
    setHighlight(new Set(ids));
    setTimeout(() => setHighlight(new Set()), 2000);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <ToastContext.Provider value={{ toast, highlight, flash }}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50">
        {current ? (
          <div
            key={current.id}
            onMouseEnter={() => (hovered.current = true)}
            onMouseLeave={() => {
              hovered.current = false;
              schedule();
            }}
            className="pointer-events-auto absolute left-1/2 flex max-w-[calc(100%-2rem)] items-center gap-4 rounded-full bg-shell px-6 py-3 text-small text-ink-on-shell shadow-float animate-[toast-in_var(--dur-base)_var(--ease-out)_both]"
          >
            <span>{current.message}</span>
            {current.href ? (
              <Link href={current.href} className="font-bold underline underline-offset-2">
                {current.linkLabel ?? "View"}
              </Link>
            ) : null}
          </div>
        ) : null}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
