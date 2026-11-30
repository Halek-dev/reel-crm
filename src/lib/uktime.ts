/** Date/time helpers pinned to UK time (Europe/London handles GMT/BST). */

const TZ = "Europe/London";

function parts(now: Date) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const p = Object.fromEntries(fmt.formatToParts(now).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** Today's date in the UK as YYYY-MM-DD. */
export function ukToday(now = new Date()): string {
  return parts(now).date;
}

/** Current UK wall-clock time as HH:MM (24h). */
export function ukTime(now = new Date()): string {
  return parts(now).time;
}

/** True once UK time has reached the given HH:MM. */
export function isPastTime(hhmm: string, now = new Date()): boolean {
  return ukTime(now) >= hhmm;
}

/** Add days to a YYYY-MM-DD string (calendar arithmetic, no timezone). */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** "09:14" in UK time, or "24 Nov, 09:14" when not on `onDay`. */
export function formatMoment(d: Date, onDay?: string): string {
  const time = ukTime(d);
  if (!onDay || ukToday(d) === onDay) return time;
  const day = new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ });
  return `${day}, ${time}`;
}

/** "Tue 24 Nov 2026" style label for a YYYY-MM-DD string. */
export function formatDay(date: string): string {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
