import { AlertTriangle, Hourglass } from "lucide-react";
import { DismissAlert } from "@/components/members/dismiss-alert";
import { MemberFormButton } from "@/components/members/member-form";
import { EmptyState, ErrorBanner, PageHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/cn";
import { daysBetween, formatPlainDate, todayInStudio } from "@/lib/time";
import { load, pageContext } from "@/server/page";
import { listAlerts } from "@/server/services/alerts";

export const metadata = { title: "Alerts · Studio Booking" };

function describe(expiresOn: string, today: string) {
  const d = daysBetween(today, expiresOn);
  if (d < 0) return `Membership expired ${-d} day${d === -1 ? "" : "s"} ago`;
  if (d === 0) return "Membership expires today";
  return `Membership expires in ${d} day${d === 1 ? "" : "s"}`;
}

export default async function AlertsPage() {
  const { actor, db } = await pageContext();
  const res = await load(() => listAlerts(db, actor));
  if (res.error) return <ErrorBanner message={res.error.message} />;
  const alerts = res.data;
  const today = todayInStudio();

  return (
    <div>
      <PageHeader
        title="Membership alerts"
        subtitle="Members whose membership expires within 7 days or has already expired. Dismissed alerts come back if a new expiry date comes due."
      />
      {alerts.length ? (
        <ul className="stagger flex flex-col gap-3">
          {alerts.map((a) => {
            const expired = a.state === "expired";
            return (
              <li key={a.id} className={cn("flex flex-wrap items-center gap-4 rounded-md px-5 py-4", expired ? "bg-danger-tint" : "bg-accent-tint")}>
                <span
                  className={cn(
                    "flex h-12 w-12 shrink-0 items-center justify-center rounded-sm",
                    expired ? "bg-danger text-ink-on-shell" : "bg-accent text-accent-ink",
                  )}
                >
                  {expired ? <AlertTriangle size={20} aria-hidden /> : <Hourglass size={20} aria-hidden />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-h3">{a.name}</p>
                  <p className="text-small text-ink">
                    {describe(a.membershipExpiresOn, today)} · {formatPlainDate(a.membershipExpiresOn)} · {a.email}
                  </p>
                </div>
                <StatusBadge status={expired ? "expired" : "expiring"} />
                <MemberFormButton
                  memberId={a.id}
                  today={today}
                  label="Renew"
                  initial={{ name: a.name, email: a.email, membershipExpiresOn: a.membershipExpiresOn }}
                />
                <DismissAlert memberId={a.id} name={a.name} />
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="All memberships are in good shape" body="Nothing expires in the next 7 days." />
      )}
    </div>
  );
}
