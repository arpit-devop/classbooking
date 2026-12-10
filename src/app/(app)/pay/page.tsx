import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import Link from "next/link";
import { PayRateButton } from "@/components/pay/pay-rate";
import { buttonClass } from "@/components/ui/button";
import { Card, CardTitle, EmptyState, ErrorBanner, PageHeader } from "@/components/ui/card";
import { formatPaise } from "@/lib/money";
import { addMonths, formatMonth, formatSessionStart, isPlainMonth, todayInStudio } from "@/lib/time";
import { isAdmin } from "@/server/actor";
import { load, pageContext } from "@/server/page";
import { getPayroll, type Payroll, type PayLine } from "@/server/services/payroll";

export const metadata = { title: "Instructor pay · Studio Booking" };

const hours = (minutes: number) => String(Number((minutes / 60).toFixed(1)));
const plural = (n: number) => `${n} session${n === 1 ? "" : "s"}`;

/** The admin sees every instructor, or one of them; an instructor sees their own pay. */
export default async function PayPage({ searchParams }: { searchParams: Promise<{ month?: string; instructor?: string }> }) {
  const { actor, db } = await pageContext();
  const admin = isAdmin(actor);
  const q = await searchParams;
  const thisMonth = todayInStudio().slice(0, 7);
  const month = isPlainMonth(q.month) ? q.month : thisMonth;
  const instructorId = admin && /^[1-9]\d{0,8}$/.test(q.instructor ?? "") ? Number(q.instructor) : undefined;
  const { data, error } = await load(() => getPayroll(db, actor, { month, instructorId }));
  if (error) return <ErrorBanner message={error.message} />;

  const everyone = admin && !instructorId;
  const person = everyone ? null : data.instructors[0];
  const href = (m: string) => `/pay?month=${m}${instructorId ? `&instructor=${instructorId}` : ""}`;
  const back = everyone ? { href: "/accounts", label: "Accounts" } : { href: `/pay?month=${month}`, label: "Instructor pay" };

  return (
    <div>
      {admin ? (
        <Link href={back.href} className="text-small text-ink-muted mb-4 inline-flex items-center gap-1 hover:underline">
          <ChevronLeft size={16} aria-hidden /> {back.label}
        </Link>
      ) : null}
      <PageHeader
        title={everyone ? "Instructor pay" : admin ? person!.name : "My pay"}
        subtitle={`${formatMonth(month)}${month === thisMonth ? ", sessions finished so far" : ""}`}
        actions={
          <>
            <Link href={href(addMonths(month, -1))} className={buttonClass("outline", "sm", "h-10")}>
              <ChevronLeft size={16} aria-hidden /> {formatMonth(addMonths(month, -1))}
            </Link>
            {month < thisMonth ? (
              <Link href={href(addMonths(month, 1))} className={buttonClass("outline", "sm", "h-10")}>
                {formatMonth(addMonths(month, 1))} <ChevronRight size={16} aria-hidden />
              </Link>
            ) : null}
            <a
              href={`/api/payroll/csv?month=${month}${instructorId ? `&instructorId=${instructorId}` : ""}`}
              className={buttonClass("secondary", "sm", "h-10")}
            >
              <Download size={16} aria-hidden /> CSV
            </a>
            {person && admin ? (
              <PayRateButton id={person.id} name={person.name} rates={person.rates} defaultFrom={`${month}-01`} />
            ) : null}
          </>
        }
      />

      <div className="flex flex-col gap-6">
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Figure label={everyone ? "Total pay" : "Pay"} value={formatPaise(data.totals.payPaise)} />
          {/* A co-taught session pays two people but is still one session, so count by its primary. */}
          <Figure label="Sessions" value={String(everyone ? data.totals.led : data.totals.sessions)} />
          <Figure label={everyone ? "Co-instructor spots" : "Of those, as co-instructor"} value={String(data.totals.coTaught)} />
          {person ? (
            <Figure label="Rate now" value={person.currentRatePaise === null ? "Not set" : formatPaise(person.currentRatePaise)} />
          ) : (
            <Figure label="Hours taught" value={hours(data.totals.minutes)} />
          )}
        </dl>

        {data.totals.missingRate ? (
          <p className="rounded-sm bg-accent-tint px-4 py-3 text-small text-accent-on-tint">
            {plural(data.totals.missingRate)} {data.totals.missingRate === 1 ? "has" : "have"} no pay rate for that date, so{" "}
            {data.totals.missingRate === 1 ? "it isn't" : "they aren't"} in the total.
          </p>
        ) : null}

        {everyone ? <Everyone data={data} month={month} /> : <Lines lines={data.lines} />}

        <p className="text-caption text-ink-muted">
          Each finished session pays its primary instructor and every co-instructor their own rate on that date.
          Upcoming sessions and ones still running aren&apos;t counted.
        </p>
      </div>
    </div>
  );
}

function Everyone({ data, month }: { data: Payroll; month: string }) {
  return (
    <Card className="bg-surface-muted shadow-none">
      <CardTitle title="By instructor" />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-small">
          <thead>
            <tr className="text-overline text-ink-muted text-left">
              <th className="py-2 pr-4">Instructor</th>
              <th className="px-4 py-2 text-right">Primary</th>
              <th className="px-4 py-2 text-right">Co-instructor</th>
              <th className="px-4 py-2 text-right">Hours</th>
              <th className="px-4 py-2 text-right">Rate now</th>
              <th className="px-4 py-2 text-right">Pay</th>
              <th className="py-2 pl-4 text-right"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="tabular">
            {data.instructors.map((i) => (
              <tr key={i.id} className="h-14 border-t border-border">
                <th scope="row" className="pr-4 text-left font-semibold whitespace-nowrap">
                  <Link href={`/pay?month=${month}&instructor=${i.id}`} className="underline-offset-2 hover:underline">{i.name}</Link>
                  {i.active ? null : <span className="ml-2 text-caption font-normal text-ink-muted">Deactivated</span>}
                </th>
                <td className="px-4 text-right">{i.led}</td>
                <td className="px-4 text-right">{i.coTaught}</td>
                <td className="px-4 text-right">{hours(i.minutes)}</td>
                <td className="px-4 text-right">
                  {i.currentRatePaise === null ? <span className="text-ink-muted">Not set</span> : formatPaise(i.currentRatePaise)}
                </td>
                <td className="px-4 text-right font-semibold">{formatPaise(i.payPaise)}</td>
                <td className="pl-4 text-right">
                  <PayRateButton id={i.id} name={i.name} rates={i.rates} defaultFrom={`${month}-01`} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.instructors.length ? null : <EmptyState title="No instructors yet" body="Add one on the Accounts page." />}
    </Card>
  );
}

function Lines({ lines }: { lines: PayLine[] }) {
  if (!lines.length) {
    return <EmptyState title="No finished sessions this month" body="Sessions show up here once they have ended." />;
  }
  return (
    <Card className="bg-surface-muted shadow-none">
      <CardTitle title="Sessions" />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-small">
          <thead>
            <tr className="text-overline text-ink-muted text-left">
              <th className="py-2 pr-4">Session</th>
              <th className="px-4 py-2">Class</th>
              <th className="px-4 py-2">Role</th>
              <th className="py-2 pl-4 text-right">Pay</th>
            </tr>
          </thead>
          <tbody className="tabular">
            {lines.map((l) => (
              <tr key={l.sessionId} className="h-12 border-t border-border">
                <td className="pr-4 whitespace-nowrap">
                  <Link href={`/sessions/${l.sessionId}`} className="underline-offset-2 hover:underline">{formatSessionStart(l.startsAt)}</Link>
                </td>
                <td className="px-4">{l.classTitle}</td>
                <td className="px-4">{l.role === "lead" ? "Primary" : "Co-instructor"}</td>
                <td className="pl-4 text-right font-semibold">
                  {l.ratePaise === null ? <span className="font-normal text-ink-muted">No rate set</span> : formatPaise(l.ratePaise)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-surface-muted p-4 sm:p-5">
      <dt className="text-small text-ink-muted">{label}</dt>
      <dd className="text-h2 mt-1 sm:text-h1">{value}</dd>
    </div>
  );
}
