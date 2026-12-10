import Link from "next/link";
import { LogoMark } from "@/components/brand/logo";

/** Frame for pages anyone can open without signing in. */
export function PublicShell({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="min-h-screen md:p-10">
      <div className="mx-auto max-w-5xl overflow-hidden bg-shell md:rounded-xl">
        <header className="flex min-h-[88px] items-center justify-between gap-4 px-5 py-4 md:px-8">
          <Link href="/schedule" className="flex items-center gap-3 text-ink-on-shell" aria-label="Studio Booking, class schedule">
            <LogoMark size={40} />
            <span className="text-h3">Studio Booking</span>
          </Link>
          {action}
        </header>
        <main className="min-h-[70vh] bg-surface px-5 py-8 md:rounded-xl md:px-10 md:py-10">{children}</main>
      </div>
    </div>
  );
}
