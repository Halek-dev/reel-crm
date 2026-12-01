import Link from "next/link";
import { advanceTask, revertTask, saveStats, takeTask } from "@/app/actions/tasks";
import type { CurrentUser } from "@/lib/auth";
import { Avatar, handleLabel, ModelSwatch } from "@/lib/look";
import { reelLabel, type EmptySlotRow, type TaskRow } from "@/lib/queries";
import { formatDay } from "@/lib/uktime";
import { ActionForm, SubmitButton } from "./ActionForm";
import { ClickArea } from "./ClickArea";
import { CopyButton } from "./CopyButton";
import { IconLink, IconPlus, IconUndo } from "./icons";
import { StatusPill } from "./StatusPill";

type Props = {
  rows: TaskRow[];
  user: CurrentUser;
  /** "edit" shows views/likes inputs on posted rows. */
  statsMode?: "none" | "edit";
  showDate?: boolean;
  editable?: boolean;
  emptyText?: string;
  /** Group rows under a header per model (Today). */
  grouped?: boolean;
  /** Accounts that got no reel, shown inside their model's group. */
  emptySlots?: EmptySlotRow[];
  selectedId?: number;
  /** Link that opens a task in the side panel. */
  selectHref?: (taskId: number) => string;
  canAddReels?: boolean;
  /** Accounts with a day off, shown muted inside their model's group. */
  dayOff?: DayOffRow[];
};

export type DayOffRow = {
  accountId: number;
  handle: string | null;
  variantName: string;
  modelId: number;
  modelName: string;
};

type Group = {
  key: string;
  modelId?: number;
  modelName?: string;
  rows: TaskRow[];
  empty: EmptySlotRow[];
  off: DayOffRow[];
};

/**
 * The task list. A table from md up; a stacked list on phones so status and
 * the next action are never off-screen.
 */
export function TaskTable(props: Props) {
  const { rows, grouped = false, emptySlots = [], dayOff = [], emptyText = "No tasks match these filters." } = props;
  const statsMode = props.statsMode ?? "none";
  const editable = props.editable ?? true;
  const cols = 4 + (props.showDate ? 1 : 0) + (statsMode === "edit" ? 1 : 0) + (editable ? 1 : 0);

  if (rows.length === 0 && emptySlots.length === 0 && dayOff.length === 0) {
    return (
      <div className="card flex min-h-40 items-center justify-center p-10 text-center text-sm text-subtle">
        {emptyText}
      </div>
    );
  }

  const groups: Group[] = grouped ? groupByModel(rows, emptySlots, dayOff) : [{ key: "all", rows, empty: [], off: [] }];
  const shared = { ...props, statsMode, editable };
  // With the task panel open the list column is narrow: use the stacked layout
  // until the screen is wide enough for the full table beside the panel.
  const narrow = props.selectedId !== undefined;

  return (
    <>
      <div className={`card hidden overflow-x-auto ${narrow ? "2xl:block" : "md:block"}`}>
        <table className="w-full min-w-[760px] border-collapse">
          <thead>
            <tr>
              {props.showDate && <th className="th">Date</th>}
              <th className="th">Account</th>
              <th className="th">Reel</th>
              <th className="th">Status</th>
              <th className="th">Person</th>
              {statsMode === "edit" && <th className="th">Views · likes</th>}
              {editable && (
                <th className="th">
                  <span className="sr-only">Actions</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => (
              <TableGroup key={g.key} group={g} cols={cols} {...shared} />
            ))}
          </tbody>
        </table>
      </div>

      <div className={`card overflow-hidden ${narrow ? "2xl:hidden" : "md:hidden"}`}>
        {groups.map((g) => (
          <ListGroup key={g.key} group={g} {...shared} />
        ))}
      </div>
    </>
  );
}

function groupByModel(rows: TaskRow[], empty: EmptySlotRow[], off: DayOffRow[]): Group[] {
  const map = new Map<number, Group>();
  const get = (id: number, name: string) => {
    if (!map.has(id)) map.set(id, { key: `m${id}`, modelId: id, modelName: name, rows: [], empty: [], off: [] });
    return map.get(id)!;
  };
  for (const r of rows) get(r.modelId, r.modelName).rows.push(r);
  for (const e of empty) get(e.modelId, e.modelName).empty.push(e);
  for (const o of off) get(o.modelId, o.modelName).off.push(o);
  return [...map.values()].sort((a, b) => a.modelName!.localeCompare(b.modelName!));
}

function groupSummary(group: Group) {
  const accounts = new Set([
    ...group.rows.map((r) => r.accountId),
    ...group.empty.map((e) => e.accountId),
    ...group.off.map((o) => o.accountId),
  ]).size;
  const posted = group.rows.filter((r) => r.status === "posted").length;
  const empty = group.empty.reduce((s, e) => s + e.emptySlots, 0);
  const off = group.off.length;
  return `${accounts} account${accounts === 1 ? "" : "s"} · ${posted} posted${empty ? ` · ${empty} empty` : ""}${off ? ` · ${off} off` : ""}`;
}

function GroupHeading({ group }: { group: Group }) {
  return (
    <span className="inline-flex items-center gap-2 text-[13px] font-semibold">
      <ModelSwatch id={group.modelId!} />
      {group.modelName}
      <span className="font-normal text-subtle">{groupSummary(group)}</span>
    </span>
  );
}

const isOpen = (t: TaskRow) => t.status === "assigned" || t.status === "made";

function AccountName({ t, selectHref, selected }: { t: TaskRow; selectHref?: (id: number) => string; selected: boolean }) {
  return selectHref ? (
    <Link
      href={selectHref(t.id)}
      scroll={false}
      aria-current={selected ? "true" : undefined}
      className="font-medium text-ink hover:underline hover:underline-offset-2"
    >
      {handleLabel(t.handle)}
    </Link>
  ) : (
    <span className="font-medium">{handleLabel(t.handle)}</span>
  );
}

function ReelLink({ t }: { t: TaskRow }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1">
      <a
        href={t.referenceLink}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-w-0 items-center gap-2 font-medium text-ink hover:text-accent-ink"
      >
        <span className="text-faint">
          <IconLink size={14} />
        </span>
        <span className="truncate">{reelLabel(t)}</span>
      </a>
      <CopyButton text={t.referenceLink} label={`Copy link for ${handleLabel(t.handle)}`} />
    </span>
  );
}

/** Who posted it once posted, otherwise who has taken it. */
function TakenBy({ t }: { t: TaskRow }) {
  if (t.status === "posted" && t.postedById && t.postedByName) {
    return (
      <span className="inline-flex items-center gap-2">
        <Avatar id={t.postedById} name={t.postedByName} />
        <span className="flex flex-col leading-tight">
          {t.postedByName}
          <span className="text-[12px] text-subtle">posted it</span>
        </span>
      </span>
    );
  }
  return t.takenById && t.takenByName ? (
    <span className="inline-flex items-center gap-2">
      <Avatar id={t.takenById} name={t.takenByName} />
      {t.takenByName}
    </span>
  ) : (
    <span className="text-subtle">{t.status === "missed" ? "—" : "Unclaimed"}</span>
  );
}

function Actions({ t }: { t: TaskRow }) {
  const open = isOpen(t);
  return (
    <div className="flex items-center justify-end gap-0.5">
      {!t.takenById && open && (
        <form action={takeTask.bind(null, t.id)}>
          <button className="btn-ghost px-2.5">Take</button>
        </form>
      )}
      {t.status === "posted" && (
        <form action={revertTask.bind(null, t.id)}>
          <button className="btn-ghost" title="Move back to Made">
            <IconUndo size={14} />
            Undo
          </button>
        </form>
      )}
      {open && (
        <form action={advanceTask.bind(null, t.id)}>
          <button className={t.status === "made" ? "btn-primary" : "btn-secondary"}>
            {t.status === "made" ? "Mark posted" : "Mark made"}
          </button>
        </form>
      )}
    </div>
  );
}

function StatsForm({ t }: { t: TaskRow }) {
  return (
    <ActionForm action={saveStats.bind(null, t.id)} compact resetOnSuccess={false} className="flex items-center gap-1.5">
      <input
        name="views"
        defaultValue={t.views ?? ""}
        placeholder="Views"
        inputMode="numeric"
        className="input h-7 w-20"
        aria-label={`Views for ${handleLabel(t.handle)}`}
      />
      <input
        name="likes"
        defaultValue={t.likes ?? ""}
        placeholder="Likes"
        inputMode="numeric"
        className="input h-7 w-20"
        aria-label={`Likes for ${handleLabel(t.handle)}`}
      />
      <SubmitButton className="btn-ghost h-7 px-2">Save</SubmitButton>
    </ActionForm>
  );
}

function AddReelsLink() {
  return (
    <Link href="/reels" className="btn-secondary">
      <IconPlus size={14} />
      Add reels
    </Link>
  );
}

type GroupProps = Props & { group: Group; statsMode: "none" | "edit"; editable: boolean };

function TableGroup({ group, cols, statsMode, showDate, editable, selectedId, selectHref, canAddReels }: GroupProps & { cols: number }) {
  return (
    <>
      {group.modelId !== undefined && (
        <tr>
          <td colSpan={cols} className="h-9 border-t border-hover bg-panel px-3">
            <GroupHeading group={group} />
          </td>
        </tr>
      )}

      {group.rows.map((t) => {
        const selected = selectedId === t.id;
        return (
          <ClickArea
            key={t.id}
            href={selectHref?.(t.id)}
            className={selected ? "bg-[#f5f5ff]" : "hover:bg-[#fafafb]"}
          >
            {showDate && <td className="td whitespace-nowrap text-muted">{formatDay(t.date)}</td>}
            <td className="td">
              <AccountName t={t} selectHref={selectHref} selected={selected} />
              <div className="text-[12.5px] text-subtle">
                {group.modelId !== undefined ? t.variantName : `${t.modelName} · ${t.variantName}`}
              </div>
            </td>
            <td className="td max-w-72">
              <ReelLink t={t} />
              <div className="pl-[22px] text-[12.5px] text-subtle">
                {t.reelVariantId === null ? "Any" : t.variantName} reel
              </div>
            </td>
            <td className="td">
              <StatusPill status={t.status} />
            </td>
            <td className="td whitespace-nowrap">
              <TakenBy t={t} />
            </td>
            {statsMode === "edit" && (
              <td className="td">{t.status === "posted" ? <StatsForm t={t} /> : <span className="text-subtle">—</span>}</td>
            )}
            {editable && (
              <td className="td">
                <Actions t={t} />
              </td>
            )}
          </ClickArea>
        );
      })}

      {group.empty.map((e) => (
        <tr key={`e${e.alertId}`} className="bg-empty-row">
          {showDate && <td className="td" />}
          <td className="td">
            <div className="font-medium">{handleLabel(e.handle)}</div>
            <div className="text-[12.5px] text-subtle">{e.variantName}</div>
          </td>
          <td className="td">
            <EmptyText e={e} />
          </td>
          <td className="td">
            <StatusPill status="empty" />
          </td>
          <td className="td text-subtle">—</td>
          {statsMode === "edit" && <td className="td" />}
          {editable && (
            <td className="td">
              <div className="flex justify-end">{canAddReels && <AddReelsLink />}</div>
            </td>
          )}
        </tr>
      ))}

      {group.off.map((o) => (
        <tr key={`o${o.accountId}`} className="text-subtle">
          {showDate && <td className="td" />}
          <td className="td">
            <div className="font-medium">{handleLabel(o.handle)}</div>
            <div className="text-[12.5px]">{o.variantName}</div>
          </td>
          <td className="td">—</td>
          <td className="td">
            <StatusPill status="off" />
          </td>
          <td className="td">—</td>
          {statsMode === "edit" && <td className="td" />}
          {editable && <td className="td" />}
        </tr>
      ))}
    </>
  );
}

function EmptyText({ e }: { e: EmptySlotRow }) {
  return (
    <>
      <div className="font-medium text-empty-ink">
        {e.emptySlots === 1 ? "No unused reel left" : `${e.emptySlots} slots without a reel`}
      </div>
      <div className="text-[12.5px] text-empty-ink/80">Needs a {e.variantName} or Any reel</div>
    </>
  );
}

function ListGroup({ group, statsMode, showDate, editable, selectedId, selectHref, canAddReels }: GroupProps) {
  return (
    <div className="border-t border-hover first:border-t-0">
      {group.modelId !== undefined && (
        <div className="bg-panel px-4 py-2.5">
          <GroupHeading group={group} />
        </div>
      )}
      <ul className="m-0 list-none divide-y divide-hover p-0">
        {group.rows.map((t) => {
          const selected = selectedId === t.id;
          return (
            <li key={t.id}>
              <ClickArea
                as="div"
                href={selectHref?.(t.id)}
                className={`flex flex-col gap-2.5 px-4 py-3.5 ${selected ? "bg-[#f5f5ff]" : ""}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-col">
                    <AccountName t={t} selectHref={selectHref} selected={selected} />
                    <span className="text-[12.5px] text-subtle">
                      {showDate && `${formatDay(t.date)} · `}
                      {group.modelId !== undefined ? t.variantName : `${t.modelName} · ${t.variantName}`}
                    </span>
                  </div>
                  <StatusPill status={t.status} />
                </div>
                <div className="min-w-0 text-sm">
                  <ReelLink t={t} />
                </div>
                {statsMode === "edit" && t.status === "posted" && <StatsForm t={t} />}
                <div className="flex items-center justify-between gap-3 text-sm">
                  <TakenBy t={t} />
                  {editable && <Actions t={t} />}
                </div>
              </ClickArea>
            </li>
          );
        })}
        {group.empty.map((e) => (
          <li key={`e${e.alertId}`} className="flex flex-col gap-2.5 bg-empty-row px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col">
                <span className="font-medium">{handleLabel(e.handle)}</span>
                <span className="text-[12.5px] text-subtle">{e.variantName}</span>
              </div>
              <StatusPill status="empty" />
            </div>
            <div className="text-sm">
              <EmptyText e={e} />
            </div>
            {editable && canAddReels && (
              <div className="flex justify-end">
                <AddReelsLink />
              </div>
            )}
          </li>
        ))}
        {group.off.map((o) => (
          <li key={`o${o.accountId}`} className="flex items-start justify-between gap-3 px-4 py-3.5 text-subtle">
            <div className="flex min-w-0 flex-col">
              <span className="font-medium">{handleLabel(o.handle)}</span>
              <span className="text-[12.5px]">{o.variantName}</span>
            </div>
            <StatusPill status="off" />
          </li>
        ))}
      </ul>
    </div>
  );
}
