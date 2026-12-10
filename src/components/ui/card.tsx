import { cn } from "@/lib/cn";

export function Card({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("rounded-lg bg-surface p-6 shadow-card", className)} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({ overline, title, action }: { overline?: string; title: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4">
      <div>
        {overline ? <p className="text-overline text-ink-muted">{overline}</p> : null}
        <h2 className="text-h2">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 py-12 text-center">
      <p className="text-h3">{title}</p>
      {body ? <p className="text-small text-ink-muted max-w-sm">{body}</p> : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  overline,
  title,
  subtitle,
  actions,
}: {
  overline?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {overline ? <p className="text-overline text-ink-muted mb-1">{overline}</p> : null}
        <h1 className="text-h1">{title}</h1>
        {subtitle ? <p className="text-small text-ink-muted mt-1">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <p role="alert" className="page-enter rounded-sm bg-danger-tint px-4 py-3 text-small text-danger">
      {message}
    </p>
  );
}

/** One headline number. Goes inside a <dl>. Sized so a large total still fits on a phone. */
export function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-surface-muted p-4 sm:p-5">
      <dt className="text-small text-ink-muted">{label}</dt>
      <dd className="text-h2 mt-1">{value}</dd>
    </div>
  );
}
