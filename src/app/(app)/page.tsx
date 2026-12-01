import { eq } from "drizzle-orm";
import Link from "next/link";
import { runNow } from "@/app/actions/tasks";
import { DayPlanEditor } from "@/components/DayPlanEditor";
import { EditDialog } from "@/components/EditDialog";
import { FilterBar } from "@/components/FilterBar";
import { IconPlus, IconRefresh, IconSliders } from "@/components/icons";
import { TaskPanel } from "@/components/TaskPanel";
import { TaskTable } from "@/components/TaskTable";
import { TopBar } from "@/components/TopBar";
import { db } from "@/db";
import { runs } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { ensureGeneratedForRequest } from "@/lib/generate";
import { intParam, param, statusParam, type SearchParams } from "@/lib/params";
import { getDayPlan, getEmptySlots, getModelTree, getReelChoices, getTaskEvents, getTasks } from "@/lib/queries";
import { getSettings } from "@/lib/settings";
import { addDays, formatDay, ukTime, ukToday } from "@/lib/uktime";

export default async function TodayPage({ searchParams }: { searchParams: SearchParams }) {
  await ensureGeneratedForRequest();
  const [user, settings, sp] = await Promise.all([requireUser(), getSettings(), searchParams]);
  const today = ukToday();
  const isTomorrow = param(sp, "day") === "tomorrow";
  const date = isTomorrow ? addDays(today, 1) : today;
  const isAdmin = user.role === "admin";

  const [all, empty, tree, [run], plan] = await Promise.all([
    getTasks({ date }),
    getEmptySlots(date),
    getModelTree(),
    db.select().from(runs).where(eq(runs.date, date)).limit(1),
    getDayPlan(date),
  ]);

  const modelId = intParam(sp, "model");
  const variantId = intParam(sp, "variant");
  const status = statusParam(sp);
  const mine = param(sp, "mine") === "1";
  const inModel = (x: { modelId: number; variantId: number }) =>
    (!modelId || x.modelId === modelId) && (!variantId || x.variantId === variantId);

  const live = all.filter((t) => t.status !== "missed");
  const rows = live.filter(
    (t) =>
      inModel(t) &&
      (!status || t.status === status) &&
      (!mine || t.takenById === user.id || t.postedById === user.id),
  );
  // Progress follows the model/variant filter, not status or person.
  const inScope = live.filter(inModel);
  const emptyInScope = empty.filter(inModel);
  const offInScope = plan.filter((p) => p.reels === 0 && inModel(p));
  const counts = {
    posted: inScope.filter((t) => t.status === "posted").length,
    made: inScope.filter((t) => t.status === "made").length,
    assigned: inScope.filter((t) => t.status === "assigned").length,
    empty: emptyInScope.reduce((s, e) => s + e.emptySlots, 0),
  };
  const slots = inScope.length + counts.empty;
  // Empty slots and days off belong to nobody: hide them when filtering by status or person.
  const emptyRows = status || mine ? [] : emptyInScope;
  const offRows = status || mine ? [] : offInScope;

  const taskId = intParam(sp, "task");
  const selected = taskId ? live.find((t) => t.id === taskId) : undefined;
  const [choices, events] = await Promise.all([
    selected?.status === "assigned" ? getReelChoices(selected) : [],
    selected ? getTaskEvents(selected.id) : [],
  ]);

  const qs = (extra: Record<string, string | undefined>, drop: string[] = ["task"]) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && !drop.includes(k)) next.set(k, v);
    for (const [k, v] of Object.entries(extra)) if (v) next.set(k, v);
    const s = next.toString();
    return s ? `/?${s}` : "/";
  };
  const modelName = modelId ? tree.find((m) => m.id === modelId)?.name : undefined;
  const dayWord = isTomorrow ? "tomorrow" : "today";

  return (
    <>
      <TopBar
        title={isTomorrow ? "Tomorrow" : "Today"}
        meta={
          <>
            <span className="text-muted">{formatDay(date)}</span>
            <span className="pill ml-1 bg-hover text-muted">
              {run ? "Planned" : isTomorrow ? `Plans at ${settings.generationTime} UK` : "Not planned yet"}
            </span>
          </>
        }
      >
        {isAdmin && (
          <>
            <EditDialog
              label={
                <>
                  <IconSliders size={14} />
                  Day plan
                </>
              }
              buttonClassName="btn-secondary"
              title={`Reels per account · ${formatDay(date)}`}
            >
              <DayPlanEditor date={date} items={plan} />
            </EditDialog>
            <form action={runNow.bind(null, date)}>
              <button className="btn-secondary" title={`Assign reels to any account with an empty slot ${dayWord}`}>
                <IconRefresh size={14} />
                {run ? "Fill empty slots" : isTomorrow ? "Plan now" : "Assign now"}
              </button>
            </form>
            <Link href="/reels" className="btn-primary">
              <IconPlus size={14} />
              Add reels
            </Link>
          </>
        )}
      </TopBar>

      <div className="flex flex-1 flex-col lg:flex-row">
        <main className="flex min-w-0 flex-1 flex-col gap-[18px] px-5 pt-5 pb-10 md:px-6">
          <nav aria-label="Day" className="-mb-1 flex gap-1 border-b border-line">
            {[
              { label: "Today", href: qs({}, ["task", "day"]), on: !isTomorrow, date: today },
              { label: "Tomorrow", href: qs({ day: "tomorrow" }, ["task", "day"]), on: isTomorrow, date: addDays(today, 1) },
            ].map((d) => (
              <Link
                key={d.label}
                href={d.href}
                aria-current={d.on ? "page" : undefined}
                className={`-mb-px inline-flex h-9 items-center gap-2 border-b-2 px-3 text-sm ${
                  d.on ? "border-ink font-semibold text-ink" : "border-transparent font-medium text-muted hover:text-ink"
                }`}
              >
                {d.label}
                <span className="text-xs font-normal text-subtle">{formatDay(d.date).replace(/ \d{4}$/, "")}</span>
              </Link>
            ))}
          </nav>

          <section aria-label="Progress" className="flex flex-col gap-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="m-0 text-[22px] font-semibold tracking-[-0.015em]">
                {slots === 0
                  ? run
                    ? `No reels ${dayWord}`
                    : isTomorrow
                      ? "Tomorrow isn’t planned yet"
                      : "Today’s reels aren’t assigned yet"
                  : isTomorrow
                    ? `${slots} reels planned · ${counts.made + counts.posted} made${modelName ? ` · ${modelName}` : ""}`
                    : `${counts.posted} of ${slots} reels posted${modelName ? ` · ${modelName}` : ""}`}
              </h2>
              <span className="text-[13px] text-subtle">Updated {ukTime()} UK</span>
            </div>
            {slots > 0 && (
              <>
                <div
                  role="img"
                  aria-label={`${counts.posted} posted, ${counts.made} made, ${counts.assigned} to make, ${counts.empty} empty`}
                  className="flex h-2 gap-[3px] overflow-hidden rounded-full"
                >
                  {counts.posted > 0 && <span className="bg-posted" style={{ flex: counts.posted }} />}
                  {counts.made > 0 && <span className="bg-accent-dot" style={{ flex: counts.made }} />}
                  {counts.assigned > 0 && <span className="bg-zinc-300" style={{ flex: counts.assigned }} />}
                  {counts.empty > 0 && <span className="bg-empty" style={{ flex: counts.empty }} />}
                </div>
                <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[13px] text-muted">
                  <Legend dot="bg-posted" label="Posted" n={counts.posted} />
                  <Legend dot="bg-accent-dot" label="Made" n={counts.made} />
                  <Legend dot="bg-faint" label="To make" n={counts.assigned} />
                  <Legend dot="bg-empty" label="Empty slot" n={counts.empty} />
                  {offInScope.length > 0 && <Legend dot="bg-line-strong" label="Day off" n={offInScope.length} />}
                </div>
              </>
            )}
          </section>

          {!run && (
            <p className="m-0 rounded-[10px] border border-line bg-panel px-4 py-3 text-sm text-muted">
              {isTomorrow
                ? `Tomorrow’s reels are planned automatically at ${settings.generationTime} UK time.`
                : "Today’s reels haven’t been assigned yet."}
              {isAdmin &&
                (isTomorrow
                  ? " You can set days off and reel counts in the Day plan before then, or press “Plan now” to plan it early."
                  : " Press “Assign now” to do it now.")}
            </p>
          )}

          <FilterBar
            filters={[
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
                ],
              },
              { kind: "toggle", name: "mine", label: "My tasks", offLabel: "Everyone" },
            ]}
          />

          <TaskTable
            rows={rows}
            emptySlots={emptyRows}
            dayOff={offRows}
            grouped
            user={user}
            selectedId={selected?.id}
            selectHref={(id) => qs({ task: String(id) })}
            canAddReels={isAdmin}
            emptyText={
              mine
                ? `You haven’t taken any tasks ${dayWord}.`
                : plan.length === 0
                  ? isAdmin
                    ? "No accounts yet. Add models and accounts in Models & accounts, then reels in the Reel library."
                    : "No accounts yet. An Admin needs to add them."
                  : run
                  ? "No tasks match these filters."
                  : `Nothing assigned ${dayWord} yet.`
            }
          />
        </main>

        {selected && (
          <TaskPanel
            task={selected}
            user={user}
            scope={settings.usageScope}
            trackStats={settings.trackStats}
            closeHref={qs({})}
            choices={choices}
            events={events}
          />
        )}
      </div>
    </>
  );
}

function Legend({ dot, label, n }: { dot: string; label: string; n: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`dot ${dot}`} aria-hidden="true" />
      {label} <span className="font-medium text-ink tabular-nums">{n}</span>
    </span>
  );
}
