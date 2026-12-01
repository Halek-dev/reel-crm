import { and, asc, eq, ne } from "drizzle-orm";
import Link from "next/link";
import {
  createList,
  createReel,
  deleteList,
  deleteReel,
  importReels,
  moveList,
  moveReel,
  renameList,
  setListActive,
  setReelArchived,
  updateReel,
} from "@/app/actions/reels";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { CopyButton } from "@/components/CopyButton";
import { EditDialog, Field } from "@/components/EditDialog";
import { IconArrowDown, IconArrowUp, IconChevronDown, IconLink, IconPlus } from "@/components/icons";
import { ModelSwatch } from "@/lib/look";
import { TopBar } from "@/components/TopBar";
import { db } from "@/db";
import { accounts, models, reelLists, reels, tasks, variants } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { intParam, type SearchParams } from "@/lib/params";
import { getModelTree, reelLabel } from "@/lib/queries";

export default async function ReelsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin();
  const sp = await searchParams;
  const [lists, tree] = await Promise.all([
    db.select().from(reelLists).orderBy(asc(reelLists.position), asc(reelLists.id)),
    getModelTree(),
  ]);
  const listId = intParam(sp, "list") ?? lists[0]?.id;
  const list = lists.find((l) => l.id === listId);
  const variantOptions = tree.flatMap((m) =>
    m.variants.map((v) => ({ id: v.id, modelId: m.id, label: `${m.name} · ${v.name}` })),
  );
  const variantById = new Map(variantOptions.map((v) => [v.id, v]));

  const [reelRows, usage] = list
    ? await Promise.all([
        db
          .select()
          .from(reels)
          .where(eq(reels.listId, list.id))
          .orderBy(asc(reels.archived), asc(reels.position), asc(reels.id)),
        db
          .selectDistinct({ reelId: tasks.reelId, modelName: models.name })
          .from(tasks)
          .innerJoin(reels, eq(tasks.reelId, reels.id))
          .innerJoin(accounts, eq(tasks.accountId, accounts.id))
          .innerJoin(variants, eq(accounts.variantId, variants.id))
          .innerJoin(models, eq(variants.modelId, models.id))
          .where(and(eq(reels.listId, list.id), ne(tasks.status, "missed"))),
      ])
    : [[], []];
  const usedBy = new Map<number, string[]>();
  for (const u of usage) usedBy.set(u.reelId, [...(usedBy.get(u.reelId) ?? []), u.modelName]);
  const activeCount = reelRows.filter((r) => !r.archived).length;

  return (
    <>
      <TopBar title="Reel library" meta={<span className="text-muted">Handed out top to bottom, list by list</span>}>
        <ActionForm action={createList} className="flex flex-wrap items-center gap-2">
          <input name="name" aria-label="New list name" className="input w-44" placeholder="New list, e.g. Winter" required />
          <SubmitButton className="btn-secondary">
            <IconPlus size={14} />
            Add list
          </SubmitButton>
        </ActionForm>
      </TopBar>
      <main className="flex flex-col gap-5 px-5 pt-5 pb-10 md:px-6">

      {lists.length === 0 ? (
        <div className="card p-10 text-center text-sm text-subtle">
          Create your first list (for example &quot;Main&quot;) to start adding reels.
        </div>
      ) : (
        <nav aria-label="Lists" className="-mb-px flex flex-wrap gap-1 border-b border-line">
          {lists.map((l, i) => {
            const active = l.id === listId;
            return (
              <Link
                key={l.id}
                href={`/reels?list=${l.id}`}
                aria-current={active ? "page" : undefined}
                className={`-mb-px inline-flex h-9 items-center gap-2 border-b-2 px-3 text-sm ${
                  active ? "border-ink font-semibold text-ink" : "border-transparent font-medium text-muted hover:text-ink"
                }`}
              >
                <span className="text-xs text-subtle tabular-nums">{i + 1}</span>
                {l.name}
                {!l.active && <span className="pill h-5 bg-hover text-subtle">Off</span>}
              </Link>
            );
          })}
        </nav>
      )}

      {list && (
        <>
          <section className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <h2 className="m-0 text-lg font-semibold tracking-[-0.01em]">{list.name}</h2>
              <p className="m-0 text-sm text-muted">
                {activeCount} reel{activeCount === 1 ? "" : "s"} ·{" "}
                {list.active ? "used in the daily assignment" : "off, skipped by the daily assignment"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <form action={setListActive.bind(null, list.id, !list.active)}>
                <button className="btn-secondary">{list.active ? "Turn off" : "Turn on"}</button>
              </form>
              <form action={moveList.bind(null, list.id, -1)}>
                <button className="btn-ghost" title="Hand out this list earlier">
                  <IconArrowUp size={14} />
                  Earlier
                </button>
              </form>
              <form action={moveList.bind(null, list.id, 1)}>
                <button className="btn-ghost" title="Hand out this list later">
                  <IconArrowDown size={14} />
                  Later
                </button>
              </form>
              <EditDialog label="Rename" title={`Rename ${list.name}`}>
                <ActionForm action={renameList.bind(null, list.id)} className="space-y-4">
                  <Field label="List name">
                    <input name="name" defaultValue={list.name} className="input" required />
                  </Field>
                  <SubmitButton>Save</SubmitButton>
                </ActionForm>
              </EditDialog>
              <ActionForm
                action={deleteList.bind(null, list.id)}
                compact
                confirm={`Delete the list "${list.name}"?`}
                className="flex flex-col items-end"
              >
                <SubmitButton className="btn-danger">Delete</SubmitButton>
              </ActionForm>
            </div>
          </section>

          <section className="card space-y-4 p-5">
            <ActionForm action={createReel.bind(null, list.id)} className="flex flex-wrap items-end gap-2">
              <div className="min-w-64 flex-[2]">
                <Field label="Reference link">
                  <input name="referenceLink" type="url" className="input" placeholder="https://www.instagram.com/reel/…" required />
                </Field>
              </div>
              <div className="min-w-40 flex-1">
                <Field label="Name (optional)">
                  <input name="title" className="input" placeholder="e.g. Strum trend" />
                </Field>
              </div>
              <div className="min-w-44 flex-1">
                <Field label="For">
                  <select name="variantId" className="input" defaultValue="">
                    <option value="">Any account</option>
                    {variantOptions.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <SubmitButton>Add reel</SubmitButton>
            </ActionForm>

            <details className="group">
              <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm font-medium text-ink-2 hover:text-ink [&::-webkit-details-marker]:hidden">
                <span className="transition-transform group-open:rotate-180">
                  <IconChevronDown size={14} />
                </span>
                Import many reels at once
              </summary>
              <ActionForm action={importReels.bind(null, list.id)} className="mt-3 space-y-3">
                <p className="text-sm text-muted">
                  One reel per line: <code className="rounded bg-hover px-1">link, who it is for, name</code>. Use
                  &quot;Any&quot; (or leave it blank) for reels any account can post, or a variant like &quot;Nova
                  Guitar&quot;. The name is optional. Paste below or choose a CSV file with the same columns.
                </p>
                <textarea
                  name="text"
                  aria-label="Reels to import, one per line"
                  rows={6}
                  className="input h-auto py-2 font-mono text-xs"
                  placeholder={"https://www.instagram.com/reel/abc/, Nova Guitar, Strum trend\nhttps://www.instagram.com/reel/def/, Any"}
                />
                <div className="flex flex-wrap items-center gap-3">
                  <input name="file" aria-label="CSV file" type="file" accept=".csv,.txt,text/csv,text/plain" className="text-[13px] text-muted file:mr-3 file:inline-flex file:h-8 file:cursor-pointer file:rounded-[7px] file:border file:border-solid file:border-line-strong file:bg-white file:px-3 file:text-[13px] file:font-medium file:text-ink hover:file:bg-panel" />
                  <SubmitButton>Import</SubmitButton>
                </div>
              </ActionForm>
            </details>
          </section>

          {reelRows.length === 0 ? (
            <div className="card p-10 text-center text-sm text-subtle">No reels in this list yet.</div>
          ) : (
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse">
                <thead>
                  <tr>
                    <th className="th w-12">#</th>
                    <th className="th">Reel</th>
                    <th className="th">For</th>
                    <th className="th">Used by</th>
                    <th className="th text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reelRows.map((r) => {
                    const used = usedBy.get(r.id) ?? [];
                    return (
                      <tr key={r.id} className={r.archived ? "bg-panel text-subtle" : "hover:bg-[#fafafb]"}>
                        <td className="td text-subtle tabular-nums">{r.archived ? "–" : r.position}</td>
                        <td className="td max-w-80">
                          <span className="inline-flex max-w-full items-center gap-1">
                            <a
                              href={r.referenceLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-w-0 items-center gap-2 font-medium hover:text-accent-ink"
                            >
                              <span className="text-faint">
                                <IconLink size={14} />
                              </span>
                              <span className="truncate">{reelLabel(r)}</span>
                            </a>
                            <CopyButton text={r.referenceLink} />
                          </span>
                          {r.archived && <div className="pl-[22px] text-[12.5px]">Archived</div>}
                        </td>
                        <td className="td">
                          {r.variantId === null ? (
                            <span className="pill bg-hover text-ink-2">Any account</span>
                          ) : (
                            <span className="pill bg-hover text-ink-2">
                              <ModelSwatch id={variantById.get(r.variantId)?.modelId ?? 1} />
                              {variantById.get(r.variantId)?.label}
                            </span>
                          )}
                        </td>
                        <td className="td text-muted">
                          {used.length ? used.join(", ") : <span className="text-subtle">Not used yet</span>}
                        </td>
                        <td className="td">
                          <div className="flex justify-end gap-1">
                            {!r.archived && (
                              <>
                                <form action={moveReel.bind(null, r.id, -1)}>
                                  <button className="btn-ghost px-2" aria-label="Move up" title="Move up">
                                    <IconArrowUp size={14} />
                                  </button>
                                </form>
                                <form action={moveReel.bind(null, r.id, 1)}>
                                  <button className="btn-ghost px-2" aria-label="Move down" title="Move down">
                                    <IconArrowDown size={14} />
                                  </button>
                                </form>
                                <EditDialog label="Edit" title={`Edit ${reelLabel(r)}`}>
                                  <ActionForm action={updateReel.bind(null, r.id)} className="space-y-4">
                                    <Field label="Reference link">
                                      <input name="referenceLink" defaultValue={r.referenceLink} className="input" required />
                                    </Field>
                                    <Field label="Name (optional)">
                                      <input name="title" defaultValue={r.title ?? ""} className="input" />
                                    </Field>
                                    <div className="flex gap-3">
                                      <div className="flex-1">
                                        <Field label="For">
                                          <select name="variantId" defaultValue={r.variantId ?? ""} className="input">
                                            <option value="">Any account</option>
                                            {variantOptions.map((v) => (
                                              <option key={v.id} value={v.id}>
                                                {v.label}
                                              </option>
                                            ))}
                                          </select>
                                        </Field>
                                      </div>
                                      <div className="w-24">
                                        <Field label="Position">
                                          <input name="position" defaultValue={r.position} inputMode="numeric" className="input" />
                                        </Field>
                                      </div>
                                    </div>
                                    <SubmitButton>Save</SubmitButton>
                                  </ActionForm>
                                </EditDialog>
                              </>
                            )}
                            <form action={setReelArchived.bind(null, r.id, !r.archived)}>
                              <button className="btn-ghost">{r.archived ? "Restore" : "Archive"}</button>
                            </form>
                            {used.length === 0 && (
                              <ActionForm
                                action={deleteReel.bind(null, r.id)}
                                compact
                                confirm={`Delete ${r.title || r.referenceLink.replace(/^https?:\/\/(www\.)?/, "")}? This can’t be undone.`}
                              >
                                <SubmitButton className="btn-danger">Delete</SubmitButton>
                              </ActionForm>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      </main>
    </>
  );
}
