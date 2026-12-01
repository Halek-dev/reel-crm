import { describe, expect, it } from "vitest";
import { assignReels, eligibleReels, usageKey, type AssignAccount, type RepeatRules } from "./assign";

// Nova (model 1) with three variants: Guitar (10), Cosplay (11), V2 (12).
const GUITAR = 10;
const COSPLAY = 11;
const V2 = 12;
const acc = (id: number, variantId: number, openSlots = 1, modelId = 1): AssignAccount => ({
  id,
  modelId,
  variantId,
  openSlots,
});
const rules = (r: Partial<RepeatRules>): RepeatRules => ({ scope: "account", sameDay: "spread", maxPerReelPerDay: null, ...r });

const novaAccounts = [acc(1, GUITAR), acc(2, GUITAR), acc(3, GUITAR), acc(4, COSPLAY), acc(5, COSPLAY), acc(6, V2)];

const exampleReels = [
  { id: 101, variantId: GUITAR },
  { id: 102, variantId: GUITAR },
  { id: 103, variantId: GUITAR },
  { id: 104, variantId: null },
  { id: 105, variantId: null },
  { id: 106, variantId: V2 },
];

describe("assignReels", () => {
  it("reproduces the worked example from the spec", () => {
    const { assignments, empty } = assignReels({ accounts: novaAccounts, reels: exampleReels, used: [] });
    expect(assignments).toEqual([
      { accountId: 1, reelId: 101 },
      { accountId: 2, reelId: 102 },
      { accountId: 3, reelId: 103 },
      { accountId: 4, reelId: 104 },
      { accountId: 5, reelId: 105 },
      { accountId: 6, reelId: 106 },
    ]);
    expect(empty).toEqual([]);
  });

  it("never gives a variant reel to another variant", () => {
    const { assignments, empty } = assignReels({
      accounts: [acc(4, COSPLAY)],
      reels: [{ id: 101, variantId: GUITAR }],
      used: [],
    });
    expect(assignments).toEqual([]);
    expect(empty).toEqual([{ accountId: 4, emptySlots: 1 }]);
  });

  it("account scope (default): the same account never repeats, another account may", () => {
    const used = [usageKey("account", acc(1, GUITAR), 101)!];
    const { assignments } = assignReels({
      accounts: [acc(1, GUITAR), acc(2, GUITAR)],
      reels: [{ id: 101, variantId: GUITAR }],
      used,
    });
    expect(assignments).toEqual([{ accountId: 2, reelId: 101 }]);
  });

  it("model scope: skips reels the model already used", () => {
    const used = [usageKey("model", acc(1, GUITAR), 101)!];
    const { assignments } = assignReels({
      accounts: [acc(2, GUITAR)],
      reels: [{ id: 101, variantId: GUITAR }, { id: 102, variantId: GUITAR }],
      used,
      rules: rules({ scope: "model" }),
    });
    expect(assignments).toEqual([{ accountId: 2, reelId: 102 }]);
  });

  it("no scope: repeats allowed across days, but never twice for one account on one day", () => {
    const { assignments, empty } = assignReels({
      accounts: [acc(1, GUITAR, 2)],
      reels: [{ id: 101, variantId: GUITAR }],
      used: [],
      rules: rules({ scope: "none" }),
    });
    expect(assignments).toEqual([{ accountId: 1, reelId: 101 }]);
    expect(empty).toEqual([{ accountId: 1, emptySlots: 1 }]);
  });

  it("spread: uses fresh reels before giving one reel to a second account", () => {
    const { assignments } = assignReels({
      accounts: [acc(1, GUITAR), acc(2, GUITAR)],
      reels: [{ id: 101, variantId: GUITAR }, { id: 102, variantId: GUITAR }],
      used: [],
    });
    expect(assignments).toEqual([
      { accountId: 1, reelId: 101 },
      { accountId: 2, reelId: 102 },
    ]);
  });

  it("spread: reuses a reel on another account when nothing fresh is left", () => {
    const { assignments } = assignReels({
      accounts: [acc(1, GUITAR), acc(2, GUITAR)],
      reels: [{ id: 101, variantId: GUITAR }],
      used: [],
    });
    expect(assignments).toEqual([
      { accountId: 1, reelId: 101 },
      { accountId: 2, reelId: 101 },
    ]);
  });

  it("no_same_model: one reel never goes to two accounts of the same model on a day", () => {
    const { assignments, empty } = assignReels({
      accounts: [acc(1, GUITAR, 1, 1), acc(2, GUITAR, 1, 1), acc(7, 20, 1, 2)],
      reels: [{ id: 104, variantId: null }],
      used: [],
      rules: rules({ sameDay: "no_same_model" }),
    });
    expect(assignments).toEqual([
      { accountId: 1, reelId: 104 },
      { accountId: 7, reelId: 104 },
    ]);
    expect(empty).toEqual([{ accountId: 2, emptySlots: 1 }]);
  });

  it("never: one reel goes to one account per day at most", () => {
    const { assignments } = assignReels({
      accounts: [acc(1, GUITAR, 1, 1), acc(7, 20, 1, 2)],
      reels: [{ id: 104, variantId: null }],
      used: [],
      rules: rules({ sameDay: "never" }),
    });
    expect(assignments).toEqual([{ accountId: 1, reelId: 104 }]);
  });

  it("caps how many accounts get one reel per day", () => {
    const { assignments } = assignReels({
      accounts: [acc(1, GUITAR), acc(2, GUITAR), acc(3, GUITAR)],
      reels: [{ id: 101, variantId: GUITAR }],
      used: [],
      rules: rules({ maxPerReelPerDay: 2 }),
    });
    expect(assignments).toHaveLength(2);
  });

  it("counts reels already on the day when refilling", () => {
    const { assignments } = assignReels({
      accounts: [acc(2, GUITAR)],
      reels: [{ id: 101, variantId: GUITAR }],
      used: [],
      rules: rules({ sameDay: "never" }),
      dayUse: [{ reelId: 101, accountId: 1, modelId: 1 }],
    });
    expect(assignments).toEqual([]);
  });

  it("spread: a refill reuses reels when every reel is already on the day", () => {
    // Late-day refill (new account, bigger Day plan): nothing fresh is left,
    // but reels other accounts have today are still allowed.
    const { assignments, empty } = assignReels({
      accounts: [acc(3, GUITAR, 2)],
      reels: [
        { id: 101, variantId: null },
        { id: 102, variantId: null },
      ],
      used: ["a1:r101", "a2:r102"],
      dayUse: [
        { reelId: 101, accountId: 1, modelId: 1 },
        { reelId: 102, accountId: 2, modelId: 1 },
      ],
    });
    expect(assignments).toEqual([
      { accountId: 3, reelId: 101 },
      { accountId: 3, reelId: 102 },
    ]);
    expect(empty).toEqual([]);
  });

  it("gives each account two different reels by default slot count", () => {
    const { assignments } = assignReels({
      accounts: [acc(1, GUITAR, 2), acc(2, GUITAR, 2)],
      reels: [101, 102, 103, 104].map((id) => ({ id, variantId: GUITAR })),
      used: [],
    });
    expect(assignments).toEqual([
      { accountId: 1, reelId: 101 },
      { accountId: 2, reelId: 102 },
      { accountId: 1, reelId: 103 },
      { accountId: 2, reelId: 104 },
    ]);
  });

  it("does nothing for accounts with no open slots (day off)", () => {
    const { assignments, empty } = assignReels({ accounts: [acc(1, GUITAR, 0)], reels: exampleReels, used: [] });
    expect(assignments).toEqual([]);
    expect(empty).toEqual([]);
  });
});

describe("eligibleReels", () => {
  it("lists fresh reels first, then reels other accounts have today", () => {
    const list = eligibleReels({
      account: { id: 2, modelId: 1, variantId: GUITAR },
      reels: [101, 102, 103].map((id) => ({ id, variantId: GUITAR })),
      used: [usageKey("account", acc(2, GUITAR), 103)!],
      dayUse: [{ reelId: 101, accountId: 1, modelId: 1 }],
    });
    expect(list.map((r) => r.id)).toEqual([102, 101]);
  });
});
