import { asc } from "drizzle-orm";
import {
  createAccount,
  createModel,
  createVariant,
  deleteAccount,
  deleteModel,
  deleteVariant,
  renameModel,
  renameVariant,
  setAccountActive,
  updateAccount,
} from "@/app/actions/models";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { EditDialog, Field } from "@/components/EditDialog";
import { IconPlus } from "@/components/icons";
import { TopBar } from "@/components/TopBar";
import { db } from "@/db";
import { handleLabel, ModelSwatch } from "@/lib/look";
import { accounts } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { getModelTree } from "@/lib/queries";
import { getSettings } from "@/lib/settings";

export default async function ModelsPage() {
  await requireAdmin();
  const [tree, accountRows, settings] = await Promise.all([
    getModelTree(),
    db.select().from(accounts).orderBy(asc(accounts.handle)),
    getSettings(),
  ]);
  const allVariants = tree.flatMap((m) => m.variants.map((v) => ({ ...v, label: `${m.name} · ${v.name}` })));

  return (
    <>
      <TopBar
        title="Models & accounts"
        meta={
          <span className="text-muted">
            Default {settings.defaultReelsPerDay} reel{settings.defaultReelsPerDay === 1 ? "" : "s"} per account per day
          </span>
        }
      >
        <ActionForm action={createModel} className="flex flex-wrap items-center gap-2">
          <input name="name" aria-label="New model name" className="input w-52" placeholder="New model, e.g. Nova" required />
          <SubmitButton>
            <IconPlus size={14} />
            Add model
          </SubmitButton>
        </ActionForm>
      </TopBar>
      <main className="flex max-w-5xl flex-col gap-6 px-5 pt-6 pb-10 md:px-6">
      <p className="m-0 text-sm text-muted">
        Each model has variants, and each Instagram account belongs to one variant.
      </p>

      {tree.length === 0 && (
        <div className="card p-10 text-center text-sm text-subtle">
          No models yet. Add your first model above, then give it variants and accounts.
        </div>
      )}

      {tree.map((m) => (
        <section key={m.id} className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <h2 className="m-0 inline-flex items-center gap-2.5 text-base font-semibold">
              <ModelSwatch id={m.id} />
              {m.name}
            </h2>
            <div className="flex items-center gap-1">
              <EditDialog label="Rename" title={`Rename ${m.name}`}>
                <ActionForm action={renameModel.bind(null, m.id)} className="space-y-4">
                  <Field label="Model name">
                    <input name="name" defaultValue={m.name} className="input" required />
                  </Field>
                  <SubmitButton>Save</SubmitButton>
                </ActionForm>
              </EditDialog>
              <ActionForm
                action={deleteModel.bind(null, m.id)}
                compact
                confirm={`Delete ${m.name} and its variants?`}
                className="flex flex-col items-end"
              >
                <SubmitButton className="btn-danger">Delete</SubmitButton>
              </ActionForm>
            </div>
          </div>

          <div className="divide-y divide-line">
            {m.variants.map((v) => {
              const accs = accountRows.filter((a) => a.variantId === v.id);
              return (
                <div key={v.id} className="px-5 py-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="m-0 text-sm font-semibold">
                      {v.name}{" "}
                      <span className="font-normal text-subtle">
                        · {accs.length} account{accs.length === 1 ? "" : "s"}
                      </span>
                    </h3>
                    <div className="flex items-center gap-1">
                      <EditDialog label="Rename" title={`Rename ${m.name} · ${v.name}`}>
                        <ActionForm action={renameVariant.bind(null, v.id)} className="space-y-4">
                          <Field label="Variant name">
                            <input name="name" defaultValue={v.name} className="input" required />
                          </Field>
                          <SubmitButton>Save</SubmitButton>
                        </ActionForm>
                      </EditDialog>
                      <ActionForm
                        action={deleteVariant.bind(null, v.id)}
                        compact
                        confirm={`Delete the ${v.name} variant?`}
                        className="flex flex-col items-end"
                      >
                        <SubmitButton className="btn-danger">Delete</SubmitButton>
                      </ActionForm>
                    </div>
                  </div>

                  {accs.length > 0 && (
                    <table className="mb-3 w-full border-collapse">
                      <thead>
                        <tr>
                          <th className="th">Handle</th>
                          <th className="th">Reels per day</th>
                          <th className="th">Status</th>
                          <th className="th text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {accs.map((a) => (
                          <tr key={a.id}>
                            <td className="td">
                              {a.handle ? (
                                <a
                                  href={`https://www.instagram.com/${a.handle}/`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-medium hover:underline"
                                >
                                  @{a.handle}
                                </a>
                              ) : (
                                <span className="font-medium text-muted italic">Pending account</span>
                              )}
                              {a.previousHandle && (
                                <div className="text-[12.5px] text-subtle">Replaced @{a.previousHandle}</div>
                              )}
                            </td>
                            <td className="td tabular-nums">
                              {a.reelsPerDay ?? settings.defaultReelsPerDay}
                              {a.reelsPerDay === null && <span className="text-subtle"> (default)</span>}
                            </td>
                            <td className="td">
                              {a.active ? (
                                <span className="pill bg-posted-soft text-posted-ink">Active</span>
                              ) : (
                                <span className="pill bg-line-strong text-ink-2">Paused</span>
                              )}
                            </td>
                            <td className="td">
                              <div className="flex justify-end gap-1">
                                <EditDialog label="Edit" title={`Edit ${handleLabel(a.handle)}`}>
                                  <ActionForm action={updateAccount.bind(null, a.id)} className="space-y-4">
                                    <Field label="Handle (blank = pending account)">
                                      <input name="handle" defaultValue={a.handle ?? ""} className="input" placeholder="instagram_handle" />
                                    </Field>
                                    <p className="m-0 text-xs text-subtle">
                                      Replacing a banned account? Enter the new handle. The slot keeps its history and
                                      the old handle is kept on record.
                                    </p>
                                    <Field label="Variant">
                                      <select name="variantId" defaultValue={a.variantId} className="input">
                                        {allVariants.map((o) => (
                                          <option key={o.id} value={o.id}>
                                            {o.label}
                                          </option>
                                        ))}
                                      </select>
                                    </Field>
                                    <Field label="Reels per day (blank = use the default)">
                                      <input
                                        name="reelsPerDay"
                                        defaultValue={a.reelsPerDay ?? ""}
                                        inputMode="numeric"
                                        className="input"
                                        placeholder={String(settings.defaultReelsPerDay)}
                                      />
                                    </Field>
                                    <SubmitButton>Save</SubmitButton>
                                  </ActionForm>
                                </EditDialog>
                                <form action={setAccountActive.bind(null, a.id, !a.active)}>
                                  <button className="btn-ghost">{a.active ? "Pause" : "Resume"}</button>
                                </form>
                                <ActionForm
                                  action={deleteAccount.bind(null, a.id)}
                                  compact
                                  confirm={`Delete ${handleLabel(a.handle)}?`}
                                  className="flex flex-col items-end"
                                >
                                  <SubmitButton className="btn-danger">Delete</SubmitButton>
                                </ActionForm>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  <ActionForm action={createAccount.bind(null, v.id)} className="flex flex-wrap items-center gap-2">
                    <input name="handle" aria-label="Instagram handle (blank = pending account)" className="input w-56" placeholder="@handle, or blank if pending" />
                    <input
                      name="reelsPerDay"
                      aria-label="Reels per day"
                      className="input w-36"
                      inputMode="numeric"
                      placeholder={`Reels/day (${settings.defaultReelsPerDay})`}
                    />
                    <SubmitButton className="btn-secondary">Add account</SubmitButton>
                  </ActionForm>
                </div>
              );
            })}

            <div className="bg-panel px-5 py-4">
              <ActionForm action={createVariant.bind(null, m.id)} className="flex flex-wrap items-center gap-2">
                <input name="name" aria-label="New variant name" className="input w-56" placeholder="New variant, e.g. Guitar" required />
                <SubmitButton className="btn-secondary">Add variant</SubmitButton>
              </ActionForm>
            </div>
          </div>
        </section>
      ))}
      </main>
    </>
  );
}
