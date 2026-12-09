import Link from "next/link";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "destructive" | "ghost" | "outline";
type Size = "sm" | "md";

const VARIANT: Record<Variant, string> = {
  primary: "bg-shell text-ink-on-shell hover:opacity-90",
  secondary: "bg-surface-muted text-ink hover:bg-border",
  destructive: "bg-danger-tint text-danger hover:brightness-95",
  ghost: "bg-transparent text-ink hover:bg-surface-muted",
  outline: "bg-surface text-ink border border-border hover:bg-surface-muted",
};
const SIZE: Record<Size, string> = {
  sm: "h-9 px-4 text-small gap-1.5",
  md: "h-11 px-5 text-body gap-2",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cn(
    "press inline-flex items-center justify-center rounded-full font-semibold whitespace-nowrap",
    "disabled:bg-neutral-tint disabled:text-neutral-ink disabled:cursor-not-allowed",
    VARIANT[variant],
    SIZE[size],
    extra,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  loading,
  className,
  children,
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean }) {
  return (
    <button
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Loader2 size={16} className="animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; variant?: Variant; size?: Size }) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)} {...props}>
      {children}
    </Link>
  );
}

export function IconButton({
  label,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn("press inline-flex h-11 w-11 items-center justify-center rounded-full", className)}
      {...props}
    >
      {children}
    </button>
  );
}
