import { TASK_STATUSES, type TaskStatus } from "@/db/schema";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function param(sp: Record<string, string | string[] | undefined>, key: string): string {
  const v = sp[key];
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

export function intParam(sp: Record<string, string | string[] | undefined>, key: string): number | undefined {
  const n = Number(param(sp, key));
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export function statusParam(sp: Record<string, string | string[] | undefined>): TaskStatus | undefined {
  const s = param(sp, "status");
  return (TASK_STATUSES as readonly string[]).includes(s) ? (s as TaskStatus) : undefined;
}

export function dateParam(sp: Record<string, string | string[] | undefined>, key: string): string | undefined {
  const s = param(sp, key);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined;
}
