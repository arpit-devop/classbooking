import { cn } from "@/lib/cn";

const control =
  "h-11 w-full rounded-sm bg-surface-muted px-4 text-body text-ink placeholder:text-ink-muted outline-none focus:ring-2 focus:ring-primary-strong aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-danger";

export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn("flex flex-col gap-1.5", className)}>
      <span className="text-small font-semibold text-ink">{label}</span>
      {children}
      {error ? (
        <span className="page-enter text-caption text-danger">{error}</span>
      ) : hint ? (
        <span className="text-caption text-ink-muted">{hint}</span>
      ) : null}
    </label>
  );
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(control, className)} {...props} />;
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn(control, "appearance-auto pr-3", className)} {...props}>
      {children}
    </select>
  );
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(control, "h-auto min-h-24 py-3", className)} {...props} />;
}
