"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { IconChevronDown } from "./icons";

export type FilterOption = { value: string; label: string };
export type Filter =
  | { kind: "select"; name: string; label: string; options: FilterOption[]; allLabel?: string }
  | { kind: "date"; name: string; label: string; fallback?: string }
  | { kind: "toggle"; name: string; label: string; offLabel?: string };

/** Filters live in the URL so views can be bookmarked and shared. */
export function FilterBar({ filters }: { filters: Filter[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const set = (name: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(name, value);
    else next.delete(name);
    next.delete("task");
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  const filtered = filters.some((f) => params.get(f.name));

  return (
    <div className="flex flex-wrap items-center gap-2">
      {filters.map((f) => {
        const value = params.get(f.name) ?? "";
        if (f.kind === "toggle") {
          const on = value === "1";
          return (
            <div key={f.name} role="group" aria-label={f.label} className="inline-flex rounded-lg bg-hover p-0.5">
              <button
                type="button"
                aria-pressed={!on}
                onClick={() => set(f.name, "")}
                className={`h-[26px] cursor-pointer rounded-md px-2.5 text-[13px] ${
                  !on ? "bg-white font-semibold text-ink shadow-[0_1px_2px_rgba(24,24,27,0.1)]" : "font-medium text-muted hover:text-ink"
                }`}
              >
                {f.offLabel ?? "Everyone"}
              </button>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => set(f.name, "1")}
                className={`h-[26px] cursor-pointer rounded-md px-2.5 text-[13px] ${
                  on ? "bg-white font-semibold text-ink shadow-[0_1px_2px_rgba(24,24,27,0.1)]" : "font-medium text-muted hover:text-ink"
                }`}
              >
                {f.label}
              </button>
            </div>
          );
        }
        if (f.kind === "date") {
          return (
            <label
              key={f.name}
              className="inline-flex h-7 items-center gap-1.5 rounded-full border border-line-strong bg-white pr-1 pl-3 text-[13px] text-muted"
            >
              {f.label}
              <input
                type="date"
                className="h-6 rounded-full border-0 bg-transparent px-1 text-[13px] font-medium text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent-soft"
                value={value || f.fallback || ""}
                onChange={(e) => set(f.name, e.target.value)}
              />
            </label>
          );
        }
        const active = value !== "";
        return (
          <span key={f.name} className="relative inline-flex">
            <select
              aria-label={f.label}
              value={value}
              onChange={(e) => set(f.name, e.target.value)}
              className={`h-7 cursor-pointer appearance-none rounded-full border pr-7 pl-3 text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-accent-soft ${
                active
                  ? "border-zinc-300 bg-[#efeff2] text-ink"
                  : "border-dashed border-zinc-300 bg-white text-muted hover:border-zinc-400 hover:text-ink"
              }`}
            >
              <option value="">{f.allLabel ?? f.label}</option>
              {f.options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-current opacity-70">
              <IconChevronDown size={12} />
            </span>
          </span>
        );
      })}
      {filtered && (
        <button type="button" className="btn-ghost h-7 px-2" onClick={() => router.replace(pathname, { scroll: false })}>
          Clear
        </button>
      )}
    </div>
  );
}
