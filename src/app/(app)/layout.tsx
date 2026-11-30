import { and, asc, count, eq, gte, isNull, ne } from "drizzle-orm";
import { Suspense } from "react";
import { logoutAction } from "@/app/actions/auth";
import { IconLogout, IconPlay } from "@/components/icons";
import { Nav } from "@/components/Nav";
import { SearchBox } from "@/components/SearchBox";
import { db } from "@/db";
import { accounts, alerts, models, tasks, variants } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { ensureGeneratedForRequest } from "@/lib/generate";
import { Avatar, modelColor } from "@/lib/look";
import { ukToday } from "@/lib/uktime";

// Every page reads the database: render on each request, never at build time.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  // The morning run happens on the first page load after the generation time
  // (and via /api/cron if a scheduler is set up).
  await ensureGeneratedForRequest();

  const isAdmin = user.role === "admin";
  const [[{ n: todayCount }], [{ n: alertCount }], modelRows] = await Promise.all([
    db
      .select({ n: count() })
      .from(tasks)
      .where(and(eq(tasks.date, ukToday()), ne(tasks.status, "missed"))),
    db
      .select({ n: count() })
      .from(alerts)
      .where(and(isNull(alerts.resolvedAt), gte(alerts.date, ukToday()))),
    db
      .select({ id: models.id, name: models.name, accounts: count(accounts.id) })
      .from(models)
      .leftJoin(variants, eq(variants.modelId, models.id))
      .leftJoin(accounts, and(eq(accounts.variantId, variants.id), eq(accounts.active, true)))
      .groupBy(models.id)
      .orderBy(asc(models.name)),
  ]);

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex w-full shrink-0 flex-col gap-4 border-b border-line bg-panel px-3 py-3 md:sticky md:top-0 md:h-screen md:w-[200px] md:gap-5 md:overflow-y-auto md:border-r md:border-b-0 md:px-2 md:py-3.5">
        <div className="flex items-center gap-2.5 px-2">
          <span className="inline-flex size-[26px] items-center justify-center rounded-[7px] bg-ink text-white">
            <IconPlay size={13} />
          </span>
          <span className="text-sm font-semibold">Reel CRM</span>
        </div>
        <Suspense>
          <SearchBox />
        </Suspense>
        <Suspense>
          <Nav
            isAdmin={isAdmin}
            todayCount={todayCount}
            alertCount={isAdmin && user.receivesAlerts ? alertCount : 0}
            models={modelRows.map((m) => ({ ...m, color: modelColor(m.id) }))}
          />
        </Suspense>
        <div className="mt-auto hidden items-center gap-2.5 border-t border-line px-2 pt-3 md:flex">
          <Avatar id={user.id} name={user.name} />
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-[13px] font-semibold">{user.name}</span>
            <span className="text-xs text-subtle capitalize">{user.role}</span>
          </div>
          <form action={logoutAction} className="ml-auto">
            <button className="btn-ghost px-2" aria-label="Sign out" title="Sign out">
              <IconLogout size={15} />
            </button>
          </form>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        {children}
        <form action={logoutAction} className="border-t border-line px-5 py-3 md:hidden">
          <button className="btn-ghost -ml-3">
            <IconLogout size={15} />
            Sign out {user.name}
          </button>
        </form>
      </div>
    </div>
  );
}
