"use client";

import { useState, useTransition } from "react";
import { setDayPlan } from "@/app/actions/tasks";

export type DayPlanItem = {
  accountId: number;
  handle: string | null;
  variantName: string;
  modelId: number;
  modelName: string;
  /** Planned reels for the day (0 = day off). */
  reels: number;
  /** Reels already made or posted; the count can't go below this. */
  started: number;
};

const CHOICES = [
  { n: 0, label: "Off" },
  { n: 1, label: "1" },
  { n: 2, label: "2" },
  { n: 3, label: "3" },
];

/** How many reels each account gets on one day: Off, 1, 2 or 3. Saves on click. */
export function DayPlanEditor({ date, items }: { date: string; items: DayPlanItem[] }) {
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string>();

  const groups = new Map<string, DayPlanItem[]>();
  for (const it of items) groups.set(it.modelName, [...(groups.get(it.modelName) ?? []), it]);
  const total = items.reduce((s, it) => s + it.reels, 0);
  const off = items.filter((it) => it.reels === 0).length;

  const choose = (it: DayPlanItem, n: number) => {
    if (n === it.reels) return;
    setBusy(it.accountId);
    setError(undefined);
    start(async () => {
      const res = await setDayPlan(date, it.accountId, n);
      setError(res?.error);
      setBusy(null);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 text-[13px] text-muted">
        {total} reel{total === 1 ? "" : "s"} across {items.length - off} account{items.length - off === 1 ? "" : "s"}
        {off > 0 && ` · ${off} day${off === 1 ? "" : "s"} off`}. Changes save straight away; extra reels are added or
        removed for you.
      </p>
      {error && <p className="m-0 text-sm text-missed-ink">{error}</p>}
      <div className="flex max-h-[60vh] flex-col gap-4 overflow-y-auto pr-1">
        {[...groups.entries()].map(([model, rows]) => (
          <section key={model} className="flex flex-col gap-1">
            <h3 className="m-0 text-xs font-semibold text-subtle">{model}</h3>
            <ul className="m-0 flex list-none flex-col p-0">
              {rows.map((it) => (
                <li key={it.accountId} className="flex items-center justify-between gap-3 border-t border-hover py-2">
                  <span className="flex min-w-0 flex-col">
                    <span className={`truncate text-sm font-medium ${it.handle ? "" : "text-muted italic"}`}>
                      {it.handle ? `@${it.handle}` : "Pending account"}
                    </span>
                    <span className="text-xs text-subtle">{it.variantName}</span>
                  </span>
                  <span
                    role="group"
                    aria-label={`Reels for ${it.handle ? `@${it.handle}` : "pending account"}`}
                    className={`inline-flex shrink-0 rounded-lg bg-hover p-0.5 ${pending && busy === it.accountId ? "opacity-60" : ""}`}
                  >
                    {(it.reels > 3 ? [...CHOICES, { n: it.reels, label: String(it.reels) }] : CHOICES).map((c) => {
                      const on = c.n === it.reels;
                      const blocked = c.n < it.started;
                      return (
                        <button
                          key={c.n}
                          type="button"
                          aria-pressed={on}
                          disabled={blocked || pending}
                          title={blocked ? "Already made or posted" : undefined}
                          onClick={() => choose(it, c.n)}
                          className={`h-7 min-w-9 cursor-pointer rounded-md px-2 text-[13px] disabled:cursor-not-allowed disabled:opacity-40 ${
                            on
                              ? "bg-white font-semibold text-ink shadow-[0_1px_2px_rgba(24,24,27,0.1)]"
                              : "font-medium text-muted hover:text-ink"
                          }`}
                        >
                          {c.label}
                        </button>
                      );
                    })}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
