import Link from "next/link";
import { SearchField } from "@/components/bookings/booking-filters";
import { MemberFormButton } from "@/components/members/member-form";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, ErrorBanner, PageHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/cn";
import { formatPlainDate, todayInStudio } from "@/lib/time";
import { load, pageContext } from "@/server/page";
import { listMembers } from "@/server/services/members";
import { membersQuery, queryObject } from "@/server/validation";

export const metadata = { title: "Members · Studio Booking" };

export default async function MembersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const { actor, db } = await pageContext();
  const sp = await searchParams;
  const res = await load(() => listMembers(db, actor, membersQuery.parse(queryObject(sp))));
  if (res.error) return <ErrorBanner message={res.error.message} />;
  const { items, total, page, pageSize } = res.data;
  const today = todayInStudio();
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const link = (p: number) => `/members?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), page: String(p) })}`;

  return (
    <div>
      <PageHeader title="Members" subtitle={`${total} members`} actions={<MemberFormButton today={today} variant="primary" />} />
      <div className="mb-6"><SearchField label="Search members by name or email" /></div>
      {items.length ? (
        <div className="overflow-x-auto rounded-lg bg-surface">
          <table className="w-full min-w-[760px] text-small">
            <thead>
              <tr className="text-overline text-ink-muted text-left">
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Membership</th>
                <th className="px-4 py-3">Upcoming bookings</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((m) => (
                <tr key={m.id} className="h-14 border-t border-border hover:bg-surface-muted">
                  <td className="px-4 py-2">
                    <p className="font-semibold">{m.name}</p>
                    <p className="text-caption text-ink-muted">{m.email}</p>
                  </td>
                  <td className="px-4 py-2">
                    <span className="flex items-center gap-2 tabular">
                      <StatusBadge status={m.state} />
                      <span className="text-ink-muted">{m.state === "expired" ? "expired" : "until"} {formatPlainDate(m.membershipExpiresOn)}</span>
                    </span>
                  </td>
                  <td className="px-4 py-2 tabular">
                    <Link href={`/bookings?q=${encodeURIComponent(m.email)}`} className="hover:underline">{m.activeBookings}</Link>
                  </td>
                  <td className="px-4 py-2 text-right">
                    <MemberFormButton
                      memberId={m.id}
                      today={today}
                      initial={{ name: m.name, email: m.email, membershipExpiresOn: m.membershipExpiresOn }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No members match" body="Try another search, or add a member." />
      )}
      <div className="mt-4 flex items-center justify-between">
        <p className="text-small text-ink-muted tabular">
          {total ? `Showing ${(page - 1) * pageSize + 1}–${Math.min(total, page * pageSize)} of ${total}` : "No results"}
        </p>
        <div className="flex gap-2">
          <Link href={link(page - 1)} aria-disabled={page <= 1} className={buttonClass("outline", "sm", cn("h-10", page <= 1 && "pointer-events-none opacity-40"))}>Previous</Link>
          <Link href={link(page + 1)} aria-disabled={page >= pages} className={buttonClass("outline", "sm", cn("h-10", page >= pages && "pointer-events-none opacity-40"))}>Next</Link>
        </div>
      </div>
    </div>
  );
}
