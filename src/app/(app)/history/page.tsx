import { FilterBar } from "@/components/FilterBar";
import { TaskTable } from "@/components/TaskTable";
import { TopBar } from "@/components/TopBar";
import { requireUser } from "@/lib/auth";
import { ensureGeneratedForRequest } from "@/lib/generate";
import { dateParam, intParam, statusParam, type SearchParams } from "@/lib/params";
import { getAccountOptions, getActiveUsers, getModelTree, getTasks } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { addDays, formatDay, ukToday } from "@/lib/uktime";

const MAX_ROWS = 500;

export default async function HistoryPage({ searchParams }: { searchParams: SearchParams }) {
  await ensureGeneratedForRequest();
  const [user, settings, sp] = await Promise.all([requireUser(), getSettings(), searchParams]);
  const today = ukToday();
  const from = dateParam(sp, "from") ?? addDays(today, -13);
  const to = dateParam(sp, "to") ?? today;
  const modelId = intParam(sp, "model");

  const [rows, tree, people, accountOptions] = await Promise.all([
    getTasks({
      from,
      to,
      modelId,
      variantId: intParam(sp, "variant"),
      status: statusParam(sp),
      personId: intParam(sp, "person"),
      accountId: intParam(sp, "account"),
      newestFirst: true,
    }),
    getModelTree(),
    getActiveUsers(),
    getAccountOptions(),
  ]);

  const posted = rows.filter((r) => r.status === "posted");
  const missed = rows.filter((r) => r.status === "missed").length;
  const totalViews = posted.reduce((s, r) => s + (r.views ?? 0), 0);
  const totalLikes = posted.reduce((s, r) => s + (r.likes ?? 0), 0);
  const fmt = (n: number) => n.toLocaleString("en-GB");

  return (
    <>
      <TopBar
        title="History"
        meta={
          <span className="text-muted">
            {formatDay(from)} – {formatDay(to)}
          </span>
        }
      />
      <main className="flex flex-col gap-[18px] px-5 pt-6 pb-10 md:px-6">
        <section aria-label="Summary" className="flex flex-wrap gap-x-8 gap-y-3">
          <Figure label="Tasks" value={fmt(rows.length)} />
          <Figure label="Posted" value={fmt(posted.length)} />
          <Figure label="Missed" value={fmt(missed)} tone={missed ? "missed" : undefined} />
          {settings.trackStats && <Figure label="Views" value={fmt(totalViews)} />}
          {settings.trackStats && <Figure label="Likes" value={fmt(totalLikes)} />}
        </section>

        <FilterBar
          filters={[
            { kind: "date", name: "from", label: "From", fallback: from },
            { kind: "date", name: "to", label: "To", fallback: to },
            {
              kind: "select",
              name: "model",
              label: "Model",
              options: tree.map((m) => ({ value: String(m.id), label: m.name })),
            },
            {
              kind: "select",
              name: "variant",
              label: "Variant",
              options: tree
                .filter((m) => !modelId || m.id === modelId)
                .flatMap((m) => m.variants.map((v) => ({ value: String(v.id), label: `${m.name} · ${v.name}` }))),
            },
            {
              kind: "select",
              name: "status",
              label: "Status",
              options: [
                { value: "assigned", label: "To make" },
                { value: "made", label: "Made" },
                { value: "posted", label: "Posted" },
                { value: "missed", label: "Missed" },
              ],
            },
            {
              kind: "select",
              name: "person",
              label: "Person",
              options: people.map((p) => ({ value: String(p.id), label: p.name })),
            },
            { kind: "select", name: "account", label: "Account", options: accountOptions },
          ]}
        />

        <TaskTable
          rows={rows.slice(0, MAX_ROWS)}
          user={user}
          statsMode={settings.trackStats ? "edit" : "none"}
          showDate
          emptyText="No tasks in this date range."
        />
        {rows.length > MAX_ROWS && (
          <p className="m-0 text-sm text-subtle">
            Showing the newest {MAX_ROWS} of {fmt(rows.length)} tasks. Narrow the dates to see the rest.
          </p>
        )}
      </main>
    </>
  );
}

function Figure({ label, value, tone }: { label: string; value: string; tone?: "missed" }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs font-medium text-subtle">{label}</span>
      <span className={`text-xl font-semibold tracking-[-0.01em] tabular-nums ${tone ? "text-missed-ink" : "text-ink"}`}>
        {value}
      </span>
    </div>
  );
}
