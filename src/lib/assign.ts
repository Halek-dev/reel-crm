/**
 * Daily reel assignment engine.
 *
 * Pure functions: given accounts with open slots, the ordered reel library,
 * what has already been used and the repeat rules, decide which reel each
 * account gets on one day. No database access, so it can be unit-tested.
 *
 * Rules (from the product spec):
 * - Reels are walked top to bottom in list order. Variant reels and "Any"
 *   reels are mixed; neither gets priority.
 * - A reel tagged with a variant only goes to accounts of that variant.
 *   A reel with no variant ("Any") can go to any account.
 * - Repeat scope: a reel is not given again to the same account (default),
 *   variant or model; "none" allows repeats. How long a use counts (the
 *   "repeat after N days" setting) is decided by the caller via `used`.
 * - An account never gets the same reel twice on the same day.
 * - Same day across accounts: "spread" allows it but uses fresh reels first,
 *   "no_same_model" forbids two accounts of one model, "never" forbids it.
 *   An optional cap limits how many accounts get one reel per day.
 * - When several accounts could take a reel, the one with the fewest reels
 *   so far in this run gets it; ties go to account order.
 * - Accounts still holding open slots at the end are reported as empty.
 */

export type UsageScope = "account" | "variant" | "model" | "none";
export type SameDayRule = "spread" | "no_same_model" | "never";

export interface RepeatRules {
  scope: UsageScope;
  sameDay: SameDayRule;
  /** Most accounts that may get one reel on the day; null = no limit. */
  maxPerReelPerDay: number | null;
}

export interface AssignAccount {
  id: number;
  modelId: number;
  variantId: number;
  /** How many more reels this account needs on the day. */
  openSlots: number;
}

export interface AssignReel {
  id: number;
  /** null means "Any": the reel can go to any account. */
  variantId: number | null;
}

/** A reel already given to an account on the same day (not missed). */
export interface DayUse {
  reelId: number;
  accountId: number;
  modelId: number;
}

export interface Assignment {
  accountId: number;
  reelId: number;
}

export interface AssignResult {
  assignments: Assignment[];
  /** Accounts that still have open slots, with how many are unfilled. */
  empty: { accountId: number; emptySlots: number }[];
}

export const DEFAULT_RULES: RepeatRules = { scope: "account", sameDay: "spread", maxPerReelPerDay: null };

/** The key a use is recorded under, or null when repeats are allowed. */
export function usageKey(
  scope: UsageScope,
  account: Pick<AssignAccount, "id" | "modelId" | "variantId">,
  reelId: number,
): string | null {
  if (scope === "none") return null;
  const owner =
    scope === "model" ? `m${account.modelId}` : scope === "variant" ? `v${account.variantId}` : `a${account.id}`;
  return `${owner}:r${reelId}`;
}

/** Tracks what the day already holds, so every rule can be checked quickly. */
export class DayState {
  private used: Set<string>;
  private perReelCount = new Map<number, number>();
  private perReelModels = new Map<number, Set<number>>();
  private perAccountReels = new Map<number, Set<number>>();

  constructor(
    private rules: RepeatRules,
    used: Iterable<string>,
    dayUse: Iterable<DayUse>,
  ) {
    this.used = new Set(used);
    for (const u of dayUse) this.note(u.reelId, u.accountId, u.modelId);
  }

  private note(reelId: number, accountId: number, modelId: number) {
    this.perReelCount.set(reelId, (this.perReelCount.get(reelId) ?? 0) + 1);
    if (!this.perReelModels.has(reelId)) this.perReelModels.set(reelId, new Set());
    this.perReelModels.get(reelId)!.add(modelId);
    if (!this.perAccountReels.has(accountId)) this.perAccountReels.set(accountId, new Set());
    this.perAccountReels.get(accountId)!.add(reelId);
  }

  /** True if the reel is already somewhere on the day. */
  usedToday(reelId: number) {
    return (this.perReelCount.get(reelId) ?? 0) > 0;
  }

  /** Every rule except open slots. */
  allows(account: Omit<AssignAccount, "openSlots">, reel: AssignReel): boolean {
    if (reel.variantId !== null && reel.variantId !== account.variantId) return false;
    if (this.perAccountReels.get(account.id)?.has(reel.id)) return false;
    const key = usageKey(this.rules.scope, account, reel.id);
    if (key && this.used.has(key)) return false;

    const count = this.perReelCount.get(reel.id) ?? 0;
    if (this.rules.sameDay === "never" && count > 0) return false;
    if (this.rules.sameDay === "no_same_model" && this.perReelModels.get(reel.id)?.has(account.modelId)) return false;
    if (this.rules.maxPerReelPerDay !== null && count >= this.rules.maxPerReelPerDay) return false;
    return true;
  }

  take(account: Omit<AssignAccount, "openSlots">, reelId: number) {
    const key = usageKey(this.rules.scope, account, reelId);
    if (key) this.used.add(key);
    this.note(reelId, account.id, account.modelId);
  }
}

export function assignReels(input: {
  accounts: AssignAccount[];
  reels: AssignReel[];
  /** Usage keys that still count (built with `usageKey`). */
  used: Iterable<string>;
  rules?: RepeatRules;
  /** Reels already on the day (for refills and same-day rules). */
  dayUse?: Iterable<DayUse>;
}): AssignResult {
  const { accounts, reels } = input;
  const rules = input.rules ?? DEFAULT_RULES;
  const day = new DayState(rules, input.used, input.dayUse ?? []);
  const open = new Map(accounts.map((a) => [a.id, Math.max(0, a.openSlots)]));
  const givenThisRun = new Map(accounts.map((a) => [a.id, 0]));
  const order = new Map(accounts.map((a, i) => [a.id, i]));
  const assignments: Assignment[] = [];

  // Pass 0 only hands out reels nobody has on the day yet (fresh first);
  // later passes may reuse a reel on another account if the rules allow.
  // Pass 1 always runs, even when pass 0 found nothing fresh (e.g. a refill
  // late in the day when every reel is already on some account).
  let pass = 0;
  let progressed = true;
  while (progressed || pass === 1) {
    progressed = false;
    for (const reel of reels) {
      if (pass === 0 && day.usedToday(reel.id)) continue;

      let best: AssignAccount | undefined;
      for (const acc of accounts) {
        if ((open.get(acc.id) ?? 0) <= 0 || !day.allows(acc, reel)) continue;
        if (
          !best ||
          givenThisRun.get(acc.id)! < givenThisRun.get(best.id)! ||
          (givenThisRun.get(acc.id)! === givenThisRun.get(best.id)! && order.get(acc.id)! < order.get(best.id)!)
        ) {
          best = acc;
        }
      }
      if (!best) continue;

      assignments.push({ accountId: best.id, reelId: reel.id });
      day.take(best, reel.id);
      open.set(best.id, open.get(best.id)! - 1);
      givenThisRun.set(best.id, givenThisRun.get(best.id)! + 1);
      progressed = true;
    }
    pass++;
  }

  const empty = accounts
    .filter((a) => (open.get(a.id) ?? 0) > 0)
    .map((a) => ({ accountId: a.id, emptySlots: open.get(a.id)! }));

  return { assignments, empty };
}

/** Reels one account could take right now, in list order (for "choose a reel"). */
export function eligibleReels(input: {
  account: Omit<AssignAccount, "openSlots">;
  reels: AssignReel[];
  used: Iterable<string>;
  rules?: RepeatRules;
  dayUse?: Iterable<DayUse>;
}): AssignReel[] {
  const day = new DayState(input.rules ?? DEFAULT_RULES, input.used, input.dayUse ?? []);
  const fresh = input.reels.filter((r) => day.allows(input.account, r) && !day.usedToday(r.id));
  const reused = input.reels.filter((r) => day.allows(input.account, r) && day.usedToday(r.id));
  return [...fresh, ...reused];
}
