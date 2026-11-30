"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { IconBell, IconHistory, IconLibrary, IconPeople, IconSliders, IconToday } from "./icons";

type Item = {
  href: string;
  label: string;
  icon: (p: { size?: number }) => React.ReactNode;
  count?: number;
  alert?: boolean;
  adminOnly?: boolean;
};

export type NavModel = { id: number; name: string; color: string; accounts: number };

export function Nav({
  isAdmin,
  todayCount,
  alertCount,
  models,
}: {
  isAdmin: boolean;
  todayCount: number;
  alertCount: number;
  models: NavModel[];
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const activeModel = pathname === "/" ? params.get("model") : null;

  const items: Item[] = [
    { href: "/", label: "Today", icon: IconToday, count: todayCount },
    { href: "/history", label: "History", icon: IconHistory },
    { href: "/reels", label: "Reel library", icon: IconLibrary, adminOnly: true },
    { href: "/models", label: "Models & accounts", icon: IconPeople, adminOnly: true },
    { href: "/alerts", label: "Alerts", icon: IconBell, count: alertCount, alert: true, adminOnly: true },
    { href: "/settings", label: "Settings & users", icon: IconSliders, adminOnly: true },
  ];

  return (
    <>
      <nav
        aria-label="Main"
        className="-mx-1 flex gap-px overflow-x-auto px-1 [scrollbar-width:none] md:mx-0 md:flex-col md:overflow-visible md:px-0"
      >
        {items
          .filter((i) => isAdmin || !i.adminOnly)
          .map((i) => {
            const active = i.href === "/" ? pathname === "/" && !activeModel : pathname.startsWith(i.href);
            const Icon = i.icon;
            return (
              <Link
                key={i.href}
                href={i.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-8 shrink-0 items-center gap-2.5 rounded-md px-2.5 text-sm whitespace-nowrap transition-colors ${
                  active ? "bg-[#efeff2] font-semibold text-ink" : "font-medium text-ink-2 hover:bg-hover hover:text-ink"
                }`}
              >
                <span className={active ? "text-ink" : "text-subtle"}>
                  <Icon />
                </span>
                {i.label}
                {!!i.count &&
                  (i.alert ? (
                    <span className="ml-auto inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] bg-empty-soft px-1.5 text-[11.5px] font-semibold text-empty-ink">
                      {i.count}
                    </span>
                  ) : (
                    <span className="ml-auto text-xs font-medium text-subtle tabular-nums">{i.count}</span>
                  ))}
              </Link>
            );
          })}
      </nav>

      {models.length > 0 && (
        <div className="hidden flex-col gap-px md:flex">
          <div className="px-2.5 pb-1.5 text-xs font-medium text-subtle">Models</div>
          {models.map((m) => {
            const active = activeModel === String(m.id);
            return (
              <Link
                key={m.id}
                href={`/?model=${m.id}`}
                aria-current={active ? "page" : undefined}
                className={`flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors ${
                  active ? "bg-[#efeff2] font-semibold text-ink" : "font-medium text-ink-2 hover:bg-hover hover:text-ink"
                }`}
              >
                <span className="inline-block size-2 rounded-[2px]" style={{ background: m.color }} aria-hidden="true" />
                <span className="truncate">{m.name}</span>
                <span className="ml-auto text-xs font-medium text-subtle tabular-nums">{m.accounts}</span>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
