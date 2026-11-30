import Link from "next/link";
import { dismissAlert } from "@/app/actions/alerts";
import { fillPlannedDays } from "@/app/actions/tasks";
import { IconRefresh } from "@/components/icons";
import { StatusPill } from "@/components/StatusPill";
import { TaskTable } from "@/components/TaskTable";
import { TopBar } from "@/components/TopBar";
import { db } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { ensureGeneratedForRequest, libraryRunway } from "@/lib/generate";
import { handleLabel, ModelSwatch } from "@/lib/look";
import { getDayPlan, getTasks } from "@/lib/queries";
import { addDays, formatDay, ukToday } from "@/lib/uktime";
import { accounts, alerts, models, variants } from "@/db/schema";
import { and, asc, eq, gte, isNull } from "drizzle-orm";

export default async function AlertsPage() {
  await ensureGeneratedForRequest();
  const user = await requireAdmin();
  const today = ukToday();
  const [open, missed, runway, plan] = await Promise.all([
    db
      .select({
        id: alerts.id,
        date: alerts.date,
        emptySlots: alerts.emptySlots,
        handle: accounts.handle,
        variantName: variants.name,
        modelId: models.id,
        modelName: models.name,
      })
      .from(alerts)
      .innerJoin(accounts, eq(alerts.accountId, accounts.id))
      .innerJoin(variants, eq(accounts.variantId, variants.id))
      .innerJoin(models, eq(variants.modelId, models.id))
      .where(and(isNull(alerts.resolvedAt), gte(alerts.date, today)))
      .orderBy(asc(models.name), asc(variants.name), asc(accounts.handle)),
    getTasks({ from: addDays(today, -7), to: today, status: "missed", newestFirst: true }),
    libraryRunway(),
    getDayPlan(today),
  ]);
  const accountInfo = new Map(plan.map((p) => [p.accountId, p]));
  const LOW_DAYS = 3;
  const low = runway
    .filter((r) => r.days < LOW_DAYS && accountInfo.has(r.accountId))
    .sort((a, b) => a.days - b.days || a.remaining - b.remaining)
    .map((r) => ({ ...r, ...accountInfo.get(r.accountId)! }));

  return (
    <>
      <TopBar title="Alerts" meta={<span className="text-muted">Empty slots and missed reels</span>}>
        {open.length > 0 && (
          <form action={fillPlannedDays}>
            <button className="btn-secondary">
              <IconRefresh size={14} />
              Fill empty slots
            </button>
          </form>
        )}
      </TopBar>
      <main className="flex flex-col gap-10 px-5 pt-6 pb-10 md:px-6">
        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="m-0 text-base font-semibold">Empty slots</h2>
            <p className="m-0 text-sm text-muted">
              {open.length === 0 ? (
                "Every account has its reels for the planned days."
              ) : (
                <>
                  These accounts have no unused reel they can take. Add reels in the{" "}
                  <Link href="/reels" className="font-medium underline-offset-2 hover:underline">
                    Reel library
                  </Link>
                  , then fill empty slots.
                </>
              )}
            </p>
          </div>
          {open.length > 0 && (
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse">
                <thead>
                  <tr>
                    <th className="th">Account</th>
                    <th className="th">Day</th>
                    <th className="th">Status</th>
                    <th className="th">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {open.map((a) => (
                    <tr key={a.id} className="bg-empty-row">
                      <td className="td">
                        <div className="font-medium">{handleLabel(a.handle)}</div>
                        <div className="inline-flex items-center gap-1.5 text-[12.5px] text-subtle">
                          <ModelSwatch id={a.modelId} />
                          {a.modelName} · {a.variantName}
                        </div>
                      </td>
                      <td className="td text-muted">{formatDay(a.date)}</td>
                      <td className="td">
                        <span className="inline-flex items-center gap-2">
                          <StatusPill status="empty" />
                          {a.emptySlots > 1 && <span className="text-[13px] text-empty-ink">×{a.emptySlots}</span>}
                        </span>
                      </td>
                      <td className="td">
                        <form action={dismissAlert.bind(null, a.id)} className="flex justify-end">
                          <button className="btn-ghost">Dismiss</button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="m-0 text-base font-semibold">Library running low</h2>
            <p className="m-0 text-sm text-muted">
              {low.length === 0
                ? `Every account has reels for at least ${LOW_DAYS} more days under the current repeat rules.`
                : `These accounts will run out of reels they’re allowed within ${LOW_DAYS} days. Add reels for their variant or as “Any”.`}
            </p>
          </div>
          {low.length > 0 && (
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse">
                <thead>
                  <tr>
                    <th className="th">Account</th>
                    <th className="th">Reels left</th>
                    <th className="th">Lasts</th>
                  </tr>
                </thead>
                <tbody>
                  {low.map((r) => (
                    <tr key={r.accountId}>
                      <td className="td">
                        <div className="font-medium">{handleLabel(r.handle)}</div>
                        <div className="inline-flex items-center gap-1.5 text-[12.5px] text-subtle">
                          <ModelSwatch id={r.modelId} />
                          {r.modelName} · {r.variantName}
                        </div>
                      </td>
                      <td className="td tabular-nums">{r.remaining}</td>
                      <td className={`td ${r.days === 0 ? "font-medium text-empty-ink" : "text-muted"}`}>
                        {r.days === 0 ? "Less than a day" : `${r.days} day${r.days === 1 ? "" : "s"} at ${r.perDay} a day`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="m-0 text-base font-semibold">Missed in the last 7 days</h2>
            <p className="m-0 text-sm text-muted">
              Not posted on their day. Their reels went back into the pool and can be assigned again.
            </p>
          </div>
          <TaskTable rows={missed} user={user} showDate editable={false} emptyText="Nothing missed in the last 7 days." />
        </section>
      </main>
    </>
  );
}
