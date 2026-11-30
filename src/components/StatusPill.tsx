import type { TaskStatus } from "@/db/schema";

export type PillStatus = TaskStatus | "empty" | "off";

const LOOK: Record<PillStatus, { label: string; pill: string; dot: string }> = {
  assigned: { label: "To make", pill: "bg-hover text-ink-2", dot: "bg-faint" },
  made: { label: "Made", pill: "bg-accent-soft text-accent-ink", dot: "bg-accent-dot" },
  posted: { label: "Posted", pill: "bg-posted-soft text-posted-ink", dot: "bg-posted" },
  missed: { label: "Missed", pill: "bg-missed-soft text-missed-ink", dot: "bg-missed" },
  empty: { label: "Empty slot", pill: "bg-empty-soft text-empty-ink", dot: "bg-empty" },
  off: { label: "Day off", pill: "bg-white text-subtle ring-1 ring-line-strong ring-inset", dot: "bg-line-strong" },
};

export function StatusPill({ status }: { status: PillStatus }) {
  const look = LOOK[status];
  return (
    <span className={`pill ${look.pill}`}>
      <span className={`dot ${look.dot}`} aria-hidden="true" />
      {look.label}
    </span>
  );
}

export const STATUS_LABELS: Record<PillStatus, string> = Object.fromEntries(
  Object.entries(LOOK).map(([k, v]) => [k, v.label]),
) as Record<PillStatus, string>;
