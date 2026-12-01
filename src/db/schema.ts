import { sql } from "drizzle-orm";
import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

const createdAt = () =>
  integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`);

export const users = sqliteTable("users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role", { enum: ["admin", "member"] }).notNull().default("member"),
  receivesAlerts: integer("receives_alerts", { mode: "boolean" }).notNull().default(false),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: createdAt(),
});

export const sessions = sqliteTable("sessions", {
  /** SHA-256 of the session token stored in the cookie. */
  id: text("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
});

export const models = sqliteTable("models", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  createdAt: createdAt(),
});

export const variants = sqliteTable("variants", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  modelId: integer("model_id")
    .notNull()
    .references(() => models.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  createdAt: createdAt(),
});

export const accounts = sqliteTable("accounts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  /** null = a pending account (slot planned, Instagram account not set up yet). */
  handle: text("handle").unique(),
  /** The handle this account had before it was replaced (e.g. after a ban). */
  previousHandle: text("previous_handle"),
  variantId: integer("variant_id")
    .notNull()
    .references(() => variants.id, { onDelete: "restrict" }),
  /** Overrides the default reels per day when set. */
  reelsPerDay: integer("reels_per_day"),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: createdAt(),
});

export const reelLists = sqliteTable("reel_lists", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  position: integer("position").notNull().default(0),
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  createdAt: createdAt(),
});

export const reels = sqliteTable(
  "reels",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    listId: integer("list_id")
      .notNull()
      .references(() => reelLists.id, { onDelete: "restrict" }),
    title: text("title"),
    referenceLink: text("reference_link").notNull(),
    /** null = "Any": can go to any account. */
    variantId: integer("variant_id").references(() => variants.id, { onDelete: "restrict" }),
    position: integer("position").notNull().default(0),
    archived: integer("archived", { mode: "boolean" }).notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("reels_list_pos").on(t.listId, t.position)],
);

export const TASK_STATUSES = ["assigned", "made", "posted", "missed"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const tasks = sqliteTable(
  "tasks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    /** UK calendar day, YYYY-MM-DD. */
    date: text("date").notNull(),
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    reelId: integer("reel_id")
      .notNull()
      .references(() => reels.id, { onDelete: "cascade" }),
    status: text("status", { enum: TASK_STATUSES }).notNull().default("assigned"),
    takenById: integer("taken_by_id").references(() => users.id, { onDelete: "set null" }),
    /** Who marked it posted (can differ from who took it). */
    postedById: integer("posted_by_id").references(() => users.id, { onDelete: "set null" }),
    madeAt: integer("made_at", { mode: "timestamp" }),
    postedAt: integer("posted_at", { mode: "timestamp" }),
    views: integer("views"),
    likes: integer("likes"),
    createdAt: createdAt(),
  },
  (t) => [index("tasks_date").on(t.date), index("tasks_reel").on(t.reelId)],
);

export const TASK_EVENT_KINDS = ["taken", "released", "made", "posted", "undone", "swapped"] as const;
export type TaskEventKind = (typeof TASK_EVENT_KINDS)[number];

/** What people did to a task, for the activity list in the task panel. */
export const taskEvents = sqliteTable(
  "task_events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    taskId: integer("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    kind: text("kind", { enum: TASK_EVENT_KINDS }).notNull(),
    /** Extra text, e.g. the reel a swap replaced or the step an undo went back to. */
    detail: text("detail"),
    at: integer("at", { mode: "timestamp" })
      .notNull()
      .default(sql`(unixepoch())`),
  },
  (t) => [index("task_events_task").on(t.taskId)],
);

/**
 * Per-day override of how many reels an account gets (0 = day off).
 * Without a row the account's own reels-per-day (or the default) applies.
 */
export const dayPlans = sqliteTable(
  "day_plans",
  {
    date: text("date").notNull(),
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    reels: integer("reels").notNull(),
  },
  (t) => [primaryKey({ columns: [t.date, t.accountId] })],
);

/** One row per UK day the assignment run has completed. */
export const runs = sqliteTable("runs", {
  date: text("date").primaryKey(),
  ranAt: integer("ran_at", { mode: "timestamp" }).notNull(),
  assigned: integer("assigned").notNull().default(0),
  missed: integer("missed").notNull().default(0),
});

export const alerts = sqliteTable(
  "alerts",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    date: text("date").notNull(),
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    emptySlots: integer("empty_slots").notNull(),
    resolvedAt: integer("resolved_at", { mode: "timestamp" }),
    resolvedById: integer("resolved_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("alerts_day_account").on(t.date, t.accountId)],
);

/** No repeats of a reel within this scope ("none" = repeats allowed). */
export const USAGE_SCOPES = ["account", "variant", "model", "none"] as const;
/**
 * Same reel on the same day:
 * spread = allowed, but fresh reels are used first;
 * no_same_model = never two accounts of the same model;
 * never = never two accounts at all.
 */
export const SAME_DAY_RULES = ["spread", "no_same_model", "never"] as const;

/** Single-row table (id = 1). */
export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  usageScope: text("usage_scope", { enum: USAGE_SCOPES }).notNull().default("account"),
  /** A reel may return to the same scope after this many days; null = never. */
  repeatAfterDays: integer("repeat_after_days"),
  sameDayRule: text("same_day_rule", { enum: SAME_DAY_RULES }).notNull().default("spread"),
  /** Most accounts that may get the same reel on one day; null = no limit. */
  maxAccountsPerReelPerDay: integer("max_accounts_per_reel_per_day"),
  defaultReelsPerDay: integer("default_reels_per_day").notNull().default(2),
  /** UK time at which the next day's reels are planned. */
  generationTime: text("generation_time").notNull().default("18:00"),
  trackStats: integer("track_stats", { mode: "boolean" }).notNull().default(false),
});
