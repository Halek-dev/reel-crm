import Link from "next/link";
import { advanceTask, releaseTask, revertTask, saveStats, swapTaskReel, takeTask } from "@/app/actions/tasks";
import type { UsageScope } from "@/lib/assign";
import type { CurrentUser } from "@/lib/auth";
import { Avatar, handleLabel } from "@/lib/look";
import { reelLabel, type TaskEventRow, type TaskRow } from "@/lib/queries";
import { formatMoment } from "@/lib/uktime";
import { IconCheck, IconExternal, IconUndo, IconX } from "./icons";
import { ActionForm, SubmitButton } from "./ActionForm";
import { CopyButton } from "./CopyButton";
import { RevealOnOpen } from "./RevealOnOpen";
import { StatusPill } from "./StatusPill";

export type ReelChoice = { id: number; label: string; any: boolean; usedToday: boolean };

/** Details and actions for one task, shown beside the Today table. */
export function TaskPanel({
  task: t,
  user,
  scope,
  trackStats,
  closeHref,
  choices = [],
  events = [],
}: {
  task: TaskRow;
  user: CurrentUser;
  scope: UsageScope;
  trackStats: boolean;
  closeHref: string;
  /** Other reels this task could take under the repeat rules. */
  choices?: ReelChoice[];
  /** What people did to this task, newest first. */
  events?: TaskEventRow[];
}) {
  const open = t.status === "assigned" || t.status === "made";
  const canRelease = t.takenById && open && (t.takenById === user.id || user.role === "admin");
  const usedBy =
    scope === "model"
      ? t.modelName
      : scope === "variant"
        ? `${t.modelName} · ${t.variantName}`
        : scope === "account"
          ? handleLabel(t.handle)
          : null;

  const by = (name: string | null) => (name ? ` by ${name}` : "");
  const eventText = (e: TaskEventRow) => {
    switch (e.kind) {
      case "taken":
        return `Taken${by(e.userName)}`;
      case "released":
        return `Released${by(e.userName)}`;
      case "made":
        return `Marked made${by(e.userName)}`;
      case "posted":
        return `Posted${by(e.userName)}`;
      case "undone":
        return `Moved back to ${e.detail ?? "the previous step"}${by(e.userName)}`;
      case "swapped":
        return `Reel swapped${by(e.userName)}${e.detail ? ` (was ${e.detail.replace(/^https?:\/\/(www\.)?/, "")})` : ""}`;
    }
  };
  const logged = new Set(events.map((e) => e.kind));
  // Tasks from before the activity log only have their made/posted times.
  const legacy = [
    !logged.has("posted") &&
      t.postedAt && { at: t.postedAt, text: `Posted${by(t.postedByName ?? t.takenByName)}` },
    !logged.has("made") && t.madeAt && { at: t.madeAt, text: "Marked made" },
  ].filter(Boolean) as { at: Date; text: string }[];
  const activity = [
    ...events.map((e) => ({ at: e.at, text: eventText(e) })),
    ...legacy,
    { at: t.createdAt, text: "Assigned by the daily plan" },
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  return (
    <aside
      aria-label={`Task for ${handleLabel(t.handle)}`}
      className="order-first flex w-full shrink-0 flex-col gap-5 border-b border-line bg-white px-4 py-5 lg:order-none lg:sticky lg:border-b-0 lg:top-0 lg:max-h-screen lg:w-[280px] lg:overflow-y-auto lg:border-t-0 lg:border-l"
    >
      <RevealOnOpen id={t.id} />
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="m-0 text-[17px] font-semibold tracking-[-0.01em] text-balance">{reelLabel(t)}</h2>
          <span className="text-[13px] text-subtle">
            For {handleLabel(t.handle)} · {t.modelName} · {t.variantName}
          </span>
        </div>
        <Link href={closeHref} scroll={false} className="btn-ghost px-2" aria-label="Close panel">
          <IconX size={14} />
        </Link>
      </div>

      <dl className="m-0 grid grid-cols-[88px_1fr] gap-x-3 gap-y-3 text-[13.5px]">
        <dt className="text-subtle">Status</dt>
        <dd className="m-0">
          <StatusPill status={t.status} />
        </dd>
        <dt className="text-subtle">Taken by</dt>
        <dd className="m-0">
          {t.takenById && t.takenByName ? (
            <span className="inline-flex items-center gap-2">
              <Avatar id={t.takenById} name={t.takenByName} />
              {t.takenByName}
            </span>
          ) : (
            <span className="text-subtle">Nobody yet</span>
          )}
        </dd>
        {t.status === "posted" && t.postedById && t.postedByName && (
          <>
            <dt className="text-subtle">Posted by</dt>
            <dd className="m-0">
              <span className="inline-flex items-center gap-2">
                <Avatar id={t.postedById} name={t.postedByName} />
                {t.postedByName}
              </span>
            </dd>
          </>
        )}
        <dt className="text-subtle">Reference</dt>
        <dd className="m-0 -my-1 flex min-w-0 items-center gap-1">
          <a
            href={t.referenceLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-w-0 items-center gap-1.5 font-medium text-accent-ink hover:underline hover:underline-offset-2"
          >
            <span className="truncate">{t.referenceLink.replace(/^https?:\/\/(www\.)?/, "")}</span>
            <IconExternal size={13} />
          </a>
          <CopyButton text={t.referenceLink} />
        </dd>
        <dt className="text-subtle">Why this reel</dt>
        <dd className="m-0 leading-[1.45] text-ink-2">
          {t.reelVariantId === null ? "Any" : t.variantName} reel, number {t.reelPosition} in the {t.listName} list
          {usedBy ? `, not used before by ${usedBy}.` : ". Repeats are allowed."}
        </dd>
      </dl>

      {(open || t.status === "posted") && (
        <div className="flex flex-wrap gap-2">
          {open && (
            <form action={advanceTask.bind(null, t.id)} className="flex-1">
              <button className="btn-primary w-full">
                <IconCheck size={14} />
                {t.status === "made" ? "Mark posted" : "Mark made"}
              </button>
            </form>
          )}
          {!t.takenById && open && (
            <form action={takeTask.bind(null, t.id)}>
              <button className="btn-secondary">Take it</button>
            </form>
          )}
          {canRelease && (
            <form action={releaseTask.bind(null, t.id)}>
              <button className="btn-secondary">Release</button>
            </form>
          )}
          {(t.status === "made" || t.status === "posted") && (
            <form action={revertTask.bind(null, t.id)}>
              <button className="btn-secondary" title="Move back one step">
                <IconUndo size={14} />
                Undo
              </button>
            </form>
          )}
        </div>
      )}

      {t.status === "assigned" && (
        <ActionForm action={swapTaskReel.bind(null, t.id)} className="flex flex-col gap-2 border-t border-hover pt-4">
          <h3 className="m-0 text-[13px] font-semibold">Change the reel</h3>
          {choices.length === 0 ? (
            <p className="m-0 text-[13px] text-muted">No other reel is allowed for this account right now.</p>
          ) : (
            <>
              <label>
                <span className="sr-only">Reel</span>
                <select name="reelId" defaultValue="" className="input">
                  <option value="">Next allowed reel</option>
                  {choices.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                      {c.any ? " · Any" : ""}
                      {c.usedToday ? " · also on another account today" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <SubmitButton className="btn-secondary self-start">Swap reel</SubmitButton>
              <p className="m-0 text-xs text-subtle">Only reels the repeat rules allow are listed.</p>
            </>
          )}
        </ActionForm>
      )}

      {trackStats && t.status === "posted" && (
        <ActionForm action={saveStats.bind(null, t.id)} resetOnSuccess={false} className="flex flex-col gap-2 border-t border-hover pt-4">
          <h3 className="m-0 text-[13px] font-semibold">Results</h3>
          <div className="flex gap-2">
            <label className="flex-1">
              <span className="label">Views</span>
              <input name="views" defaultValue={t.views ?? ""} inputMode="numeric" className="input" />
            </label>
            <label className="flex-1">
              <span className="label">Likes</span>
              <input name="likes" defaultValue={t.likes ?? ""} inputMode="numeric" className="input" />
            </label>
          </div>
          <SubmitButton className="btn-secondary self-start">Save results</SubmitButton>
        </ActionForm>
      )}

      <div className="flex flex-col gap-3 border-t border-hover pt-4">
        <h3 className="m-0 text-[13px] font-semibold">Activity</h3>
        <ol className="m-0 flex list-none flex-col gap-3 p-0 text-[13px] text-ink-2">
          {activity.map((a, i) => (
            <li key={i} className="flex gap-2.5">
              <span className="w-[78px] shrink-0 text-subtle tabular-nums">{formatMoment(a.at, t.date)}</span>
              {a.text}
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}
