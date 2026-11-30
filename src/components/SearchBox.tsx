"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

/** Sidebar quick find. Ctrl K (⌘K on Mac) focuses it from anywhere. */
export function SearchBox() {
  const router = useRouter();
  const params = useSearchParams();
  const ref = useRef<HTMLInputElement>(null);
  const mac = useSyncExternalStore(
    noSubscribe,
    () => /Mac|iPhone|iPad/.test(navigator.platform),
    () => false,
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ref.current?.focus();
        ref.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <form
      role="search"
      className="hidden md:block"
      onSubmit={(e) => {
        e.preventDefault();
        const q = ref.current?.value.trim() ?? "";
        if (q) router.push(`/search?q=${encodeURIComponent(q)}`);
      }}
    >
      <label className="flex h-8 items-center gap-2 rounded-[7px] border border-line-strong bg-white px-2.5 text-[13px] text-subtle shadow-[0_1px_2px_rgba(24,24,27,0.04)] focus-within:border-accent-dot focus-within:ring-3 focus-within:ring-accent-soft">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </svg>
        <input
          ref={ref}
          name="q"
          defaultValue={params.get("q") ?? ""}
          aria-label="Search accounts, models and reels"
          placeholder="Search"
          className="min-w-0 flex-1 border-0 bg-transparent text-ink outline-none placeholder:text-subtle"
        />
        <kbd className="rounded border border-line-strong bg-white px-1.5 py-px font-sans text-[11px] font-medium text-subtle">
          {mac ? "⌘K" : "Ctrl K"}
        </kbd>
      </label>
    </form>
  );
}
