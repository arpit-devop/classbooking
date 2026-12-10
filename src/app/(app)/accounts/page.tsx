import { Wallet } from "lucide-react";
import Link from "next/link";
import { AccountActions, AddAccountButton } from "@/components/accounts/account-actions";
import { buttonClass } from "@/components/ui/button";
import { EmptyState, ErrorBanner, PageHeader } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { load, pageContext } from "@/server/page";
import { listAccounts, type AccountRow } from "@/server/services/accounts";

export const metadata = { title: "Accounts · Studio Booking" };

/** Admin only: who can sign in, as staff or as an instructor. */
export default async function AccountsPage() {
  const { actor, db } = await pageContext();
  const { data, error } = await load(() => listAccounts(db, actor));
  if (error) return <ErrorBanner message={error.message} />;
  const staff = data.filter((a) => a.role === "staff");
  const instructors = data.filter((a) => a.role === "instructor");

  return (
    <div>
      <PageHeader
        title="Accounts"
        subtitle={`${staff.length} studio staff, ${instructors.length} instructors`}
        actions={
          <>
            <Link href="/pay" className={buttonClass("outline")}>
              <Wallet size={18} aria-hidden /> Instructor pay
            </Link>
            <AddAccountButton />
          </>
        }
      />
      <div className="flex flex-col gap-10">
        <AccountTable title="Studio staff" rows={staff} />
        <AccountTable title="Instructors" rows={instructors} showSessions />
      </div>
    </div>
  );
}

function AccountTable({ title, rows, showSessions }: { title: string; rows: AccountRow[]; showSessions?: boolean }) {
  return (
    <section>
      <h2 className="text-h2 mb-3">{title}</h2>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] table-fixed text-small">
            <thead>
              <tr className="text-overline text-ink-muted text-left">
                <th className="px-4 py-3">Account</th>
                <th className="w-40 px-4 py-3">Status</th>
                <th className="w-44 px-4 py-3">{showSessions ? "Upcoming sessions" : <span className="sr-only">No sessions</span>}</th>
                <th className="w-[360px] px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => {
                const active = !a.deactivatedAt;
                return (
                  <tr key={a.id} className="h-14 border-t border-border hover:bg-surface-muted">
                    <td className="px-4 py-2">
                      <p className="truncate font-semibold">{a.name}</p>
                      <p className="truncate text-caption text-ink-muted">{a.email}</p>
                    </td>
                    <td className="px-4 py-2">
                      <span
                        className={cn(
                          "inline-flex h-6 items-center rounded-full px-2.5 text-caption font-semibold",
                          active ? "bg-success-tint text-success" : "bg-neutral-tint text-neutral-ink",
                        )}
                      >
                        {active ? "Active" : "Deactivated"}
                      </span>
                    </td>
                    <td className="px-4 py-2 tabular">{showSessions ? a.upcomingSessions : null}</td>
                    <td className="px-4 py-2">
                      <AccountActions
                        id={a.id}
                        name={a.name}
                        email={a.email}
                        active={active}
                        upcomingSessions={a.upcomingSessions}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState title="No accounts yet" body="Use Add account to create one." />
      )}
    </section>
  );
}
