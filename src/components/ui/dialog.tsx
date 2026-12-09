"use client";
import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import { IconButton } from "./button";

/** Modal dialog on the native <dialog> element: focus trap and Esc for free. */
export function Dialog({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`m-auto w-[calc(100%-2rem)] ${wide ? "max-w-3xl" : "max-w-lg"} rounded-lg bg-surface p-0 text-ink shadow-float backdrop:bg-shell/50 open:animate-[rise-in_var(--dur-slow)_var(--ease-out)]`}
    >
      {open ? (
        <div className="p-6">
          <div className="mb-5 flex items-center justify-between gap-4">
            <h2 className="text-h2">{title}</h2>
            <IconButton label="Close" onClick={onClose} className="bg-surface-muted text-ink">
              <X size={20} strokeWidth={1.75} />
            </IconButton>
          </div>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
