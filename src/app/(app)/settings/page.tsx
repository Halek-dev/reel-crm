import { asc } from "drizzle-orm";
import { createUser, saveSettings, updateUser } from "@/app/actions/settings";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { EditDialog, Field } from "@/components/EditDialog";
import { TopBar } from "@/components/TopBar";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

const SCOPES = [
  { value: "account", label: "Account", help: "An account never gets the same reel twice. Other accounts may use it." },
  { value: "variant", label: "Variant", help: "Accounts of one variant (e.g. Nova Guitar) share no reels." },
  { value: "model", label: "Model", help: "All of a model’s accounts share no reels." },
  { value: "none", label: "Allow repeats", help: "Any reel can come back; only twice on one account in a day is blocked." },
];

const SAME_DAY = [
  { value: "spread", label: "Allowed, spread out first", help: "Fresh reels are used before one is given to a second account." },
  { value: "no_same_model", label: "Not within one model", help: "Two accounts of the same model never get the same reel on a day." },
  { value: "never", label: "Never", help: "A reel goes to one account per day at most." },
];

export default async function SettingsPage() {
  const me = await requireAdmin();
  const [settings, people] = await Promise.all([
    getSettings(),
    db.select().from(users).orderBy(asc(users.name)),
  ]);

  return (
    <>
      <TopBar title="Settings & users" meta={<span className="text-muted">Admins only</span>} />
      <main className="flex max-w-4xl flex-col gap-6 px-5 pt-6 pb-10 md:px-6">
      <section className="card p-6">
        <h2 className="m-0 mb-1 text-base font-semibold">Assignment settings</h2>
        <p className="m-0 mb-5 text-sm text-subtle">
          These rules decide which reels each account can get. Changes apply to the next plan and to swaps.
        </p>
        <ActionForm action={saveSettings} className="space-y-6">
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Repeat rules</legend>
            <p className="label">No repeats of a reel within the same…</p>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {SCOPES.map((s) => (
                <label
                  key={s.value}
                  className="flex cursor-pointer gap-2 rounded-lg border border-line p-3 has-checked:border-accent-dot has-checked:bg-accent-soft"
                >
                  <input
                    type="radio"
                    name="usageScope"
                    value={s.value}
                    defaultChecked={settings.usageScope === s.value}
                    className="mt-0.5 accent-accent"
                  />
                  <span>
                    <span className="block text-sm font-medium">{s.label}</span>
                    <span className="block text-xs text-subtle">{s.help}</span>
                  </span>
                </label>
              ))}
            </div>

            <p className="label mt-4">Same reel on two accounts on the same day</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {SAME_DAY.map((s) => (
                <label
                  key={s.value}
                  className="flex cursor-pointer gap-2 rounded-lg border border-line p-3 has-checked:border-accent-dot has-checked:bg-accent-soft"
                >
                  <input
                    type="radio"
                    name="sameDayRule"
                    value={s.value}
                    defaultChecked={settings.sameDayRule === s.value}
                    className="mt-0.5 accent-accent"
                  />
                  <span>
                    <span className="block text-sm font-medium">{s.label}</span>
                    <span className="block text-xs text-subtle">{s.help}</span>
                  </span>
                </label>
              ))}
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="repeatAfterDays">
                  Allow a repeat after (days)
                </label>
                <input
                  id="repeatAfterDays"
                  name="repeatAfterDays"
                  type="number"
                  min={1}
                  placeholder="Never"
                  defaultValue={settings.repeatAfterDays ?? ""}
                  className="input"
                />
                <p className="mt-1 text-xs text-subtle">
                  Blank = never. With 30, a reel can return to the same account after 30 days.
                </p>
              </div>
              <div>
                <label className="label" htmlFor="maxAccountsPerReelPerDay">
                  Most accounts per reel per day
                </label>
                <input
                  id="maxAccountsPerReelPerDay"
                  name="maxAccountsPerReelPerDay"
                  type="number"
                  min={1}
                  placeholder="No limit"
                  defaultValue={settings.maxAccountsPerReelPerDay ?? ""}
                  className="input"
                />
                <p className="mt-1 text-xs text-subtle">Blank = no limit.</p>
              </div>
            </div>
          </fieldset>

          <fieldset className="grid gap-4 border-t border-hover pt-5 sm:grid-cols-2">
            <legend className="sr-only">Daily plan</legend>
            <div>
              <label className="label" htmlFor="defaultReelsPerDay">
                Reels per account per day (default)
              </label>
              <input
                id="defaultReelsPerDay"
                name="defaultReelsPerDay"
                type="number"
                min={0}
                max={10}
                defaultValue={settings.defaultReelsPerDay}
                className="input"
              />
              <p className="mt-1 text-xs text-subtle">
                Change a single account in Models &amp; accounts, or one day in the board’s Day plan.
              </p>
            </div>
            <div>
              <label className="label" htmlFor="generationTime">
                Plan the next day at (UK time)
              </label>
              <input
                id="generationTime"
                name="generationTime"
                type="time"
                defaultValue={settings.generationTime}
                className="input"
              />
              <p className="mt-1 text-xs text-subtle">
                Tomorrow’s reels are assigned at this time today. Follows UK clock changes automatically.
              </p>
            </div>
          </fieldset>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="trackStats" defaultChecked={settings.trackStats} className="size-4 accent-accent" />
            Track views and likes on posted reels (entered by hand)
          </label>
          <SubmitButton>Save settings</SubmitButton>
        </ActionForm>
      </section>

      <section className="card p-6">
        <h2 className="m-0 mb-1 text-base font-semibold">Team</h2>
        <p className="mb-4 text-sm text-subtle">
          Everyone signs in with their own email and password. People with alerts on see the alert count in the menu.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr>
                <th className="th">Person</th>
                <th className="th">Role</th>
                <th className="th">Alerts</th>
                <th className="th">Status</th>
                <th className="th text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.id} className={p.active ? "" : "text-subtle"}>
                  <td className="td">
                    <div className="font-medium">
                      {p.name}
                      {p.id === me.id && <span className="ml-1 text-xs font-normal text-subtle">(you)</span>}
                    </div>
                    <div className="text-xs text-subtle">{p.email}</div>
                  </td>
                  <td className="td capitalize">{p.role}</td>
                  <td className="td">{p.receivesAlerts ? "On" : "Off"}</td>
                  <td className="td">{p.active ? "Active" : "Deactivated"}</td>
                  <td className="td text-right">
                    <EditDialog label="Edit" title={`Edit ${p.name}`}>
                      <ActionForm action={updateUser.bind(null, p.id)} className="space-y-4">
                        <Field label="Role">
                          <select name="role" defaultValue={p.role} className="input">
                            <option value="member">Member</option>
                            <option value="admin">Admin</option>
                          </select>
                        </Field>
                        <label className="flex items-center gap-2 text-sm">
                          <input type="checkbox" name="receivesAlerts" defaultChecked={p.receivesAlerts} className="size-4 accent-accent" />
                          Gets empty-slot alerts
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                          <input type="checkbox" name="active" defaultChecked={p.active} className="size-4 accent-accent" />
                          Can sign in
                        </label>
                        <Field label="New password (leave blank to keep the current one)">
                          <input name="password" type="password" autoComplete="new-password" className="input" />
                        </Field>
                        <SubmitButton>Save</SubmitButton>
                      </ActionForm>
                    </EditDialog>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 className="mt-6 mb-3 text-sm font-semibold">Add a team member</h3>
        <ActionForm action={createUser} className="grid gap-3 sm:grid-cols-2">
          <Field label="Name">
            <input name="name" className="input" required />
          </Field>
          <Field label="Email">
            <input name="email" type="email" className="input" required />
          </Field>
          <Field label="Starting password">
            <input name="password" type="text" autoComplete="off" className="input" required />
          </Field>
          <Field label="Role">
            <select name="role" className="input" defaultValue="member">
              <option value="member">Member</option>
              <option value="admin">Admin</option>
            </select>
          </Field>
          <div>
            <SubmitButton>Add person</SubmitButton>
          </div>
        </ActionForm>
      </section>
      </main>
    </>
  );
}
