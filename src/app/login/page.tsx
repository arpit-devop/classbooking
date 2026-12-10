import { CalendarDays } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoMark } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button";
import { getActor } from "@/server/auth";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in · Studio Booking" };

export default async function LoginPage() {
  if (await getActor()) redirect("/");
  return (
    <div className="flex min-h-screen items-center justify-center p-4 md:p-10">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-xl bg-shell md:grid-cols-2">
        <div className="flex flex-col justify-between gap-8 p-8 text-ink-on-shell md:p-10">
          <div className="flex items-center gap-3">
            <LogoMark size={40} />
            <span className="text-h3">Studio Booking</span>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG illustration, nothing to optimise */}
          <img
            src="/illustrations/yoga-studio.svg"
            alt="An instructor holding tree pose in a sunlit studio arch"
            width={480}
            height={360}
            className="page-enter w-full max-w-md self-center"
          />
          <div>
            <p className="text-overline text-ink-on-shell-muted">Replaces the sign-up sheet and the binder</p>
            <h1 className="text-h1 mt-2">Every spot filled, every class on time.</h1>
            <p className="text-body text-ink-on-shell-muted mt-3">
              Schedule classes, track memberships and let the waitlist fill cancelled spots on its own.
            </p>
          </div>
          <div className="flex gap-2" aria-hidden>
            {["bg-cat-mint-vivid", "bg-cat-peach-vivid", "bg-cat-rose-vivid", "bg-cat-lilac-vivid", "bg-cat-lime-vivid"].map((c) => (
              <span key={c} className={`h-3 w-10 rounded-full ${c}`} />
            ))}
          </div>
        </div>
        <div className="bg-surface p-8 md:rounded-xl md:p-10">
          <LoginForm />
          <Link href="/schedule" className={buttonClass("outline", "md", "mt-4 w-full")}>
            <CalendarDays size={18} aria-hidden /> View class schedule
          </Link>
        </div>
      </div>
    </div>
  );
}
