import { addDays, todayStr } from "./dates";

export type SqlValue = string | number | null;

export type RunResult = { lastId: number; changes: number };

export interface Db {
  run(sql: string, ...params: SqlValue[]): Promise<RunResult>;
  get<T = Record<string, unknown>>(sql: string, ...params: SqlValue[]): Promise<T | undefined>;
  all<T = Record<string, unknown>>(sql: string, ...params: SqlValue[]): Promise<T[]>;
  tx<T>(fn: (d: Db) => Promise<T>): Promise<T>;
  batch?(statements: string[]): Promise<void>;
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  age INTEGER,
  sex TEXT,
  height_cm REAL,
  weight_kg REAL,
  activity_level TEXT,
  goal TEXT,
  rate_kg_per_week REAL,
  macro_preset TEXT DEFAULT 'balanced',
  protein_pct INTEGER DEFAULT 30,
  carbs_pct INTEGER DEFAULT 40,
  fat_pct INTEGER DEFAULT 30,
  target_weight_kg REAL,
  weekly_workout_target INTEGER DEFAULT 3,
  water_target_ml INTEGER DEFAULT 2500,
  onboarded INTEGER NOT NULL DEFAULT 0,
  discoverable INTEGER NOT NULL DEFAULT 1,
  share_workouts INTEGER NOT NULL DEFAULT 1,
  share_weight INTEGER NOT NULL DEFAULT 0,
  share_leaderboard INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
)`,

  `CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
)`,

  `CREATE TABLE IF NOT EXISTS weight_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  weight_kg REAL NOT NULL,
  created_at TEXT NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS idx_weight_user_date ON weight_logs(user_id, date)`,

  `CREATE TABLE IF NOT EXISTS meals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  meal_type TEXT NOT NULL,
  name TEXT NOT NULL,
  photo_path TEXT,
  cooking_method TEXT DEFAULT 'none',
  notes TEXT,
  kcal INTEGER NOT NULL DEFAULT 0,
  protein_g REAL NOT NULL DEFAULT 0,
  carbs_g REAL NOT NULL DEFAULT 0,
  fat_g REAL NOT NULL DEFAULT 0,
  fiber_g REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS idx_meals_user_date ON meals(user_id, date)`,

  `CREATE TABLE IF NOT EXISTS meal_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  meal_id INTEGER NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
  food_slug TEXT,
  name TEXT NOT NULL,
  portion_label TEXT,
  grams REAL NOT NULL,
  kcal REAL NOT NULL,
  protein_g REAL NOT NULL,
  carbs_g REAL NOT NULL,
  fat_g REAL NOT NULL,
  fiber_g REAL NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS idx_meal_items_meal ON meal_items(meal_id)`,

  `CREATE TABLE IF NOT EXISTS workouts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  exercise_id TEXT,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'strength',
  duration_min INTEGER NOT NULL,
  intensity TEXT NOT NULL DEFAULT 'moderate',
  sets INTEGER,
  reps INTEGER,
  weight_kg REAL,
  kcal_burned INTEGER NOT NULL DEFAULT 0,
  avg_hr INTEGER,
  notes TEXT,
  source TEXT NOT NULL DEFAULT 'manual',
  external_id TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, external_id)
)`,
  `CREATE INDEX IF NOT EXISTS idx_workouts_user_date ON workouts(user_id, date)`,

  `CREATE TABLE IF NOT EXISTS water_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  amount_ml INTEGER NOT NULL,
  created_at TEXT NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS idx_water_user_date ON water_logs(user_id, date)`,

  `CREATE TABLE IF NOT EXISTS friendships (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  addressee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted')),
  created_at TEXT NOT NULL,
  responded_at TEXT,
  UNIQUE(requester_id, addressee_id),
  CHECK (requester_id != addressee_id)
)`,
  `CREATE INDEX IF NOT EXISTS idx_friends_addressee ON friendships(addressee_id)`,

  `CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS idx_posts_user ON posts(user_id, created_at)`,

  `CREATE TABLE IF NOT EXISTS challenges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  metric TEXT NOT NULL,
  target REAL NOT NULL,
  unit TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  created_at TEXT NOT NULL
)`,

  `CREATE TABLE IF NOT EXISTS challenge_participants (
  challenge_id INTEGER NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TEXT NOT NULL,
  PRIMARY KEY (challenge_id, user_id)
)`,

  `CREATE TABLE IF NOT EXISTS wearable_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  source TEXT NOT NULL,
  date TEXT NOT NULL,
  steps INTEGER,
  active_kcal REAL,
  resting_hr INTEGER,
  weight_kg REAL,
  sleep_min INTEGER,
  dedupe_key TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(user_id, dedupe_key)
)`,
  `CREATE INDEX IF NOT EXISTS idx_wearable_user_date ON wearable_records(user_id, date)`,

  `CREATE TABLE IF NOT EXISTS custom_splits (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS idx_custom_splits_user ON custom_splits(user_id)`,

  `CREATE TABLE IF NOT EXISTS custom_foods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  serving_label TEXT NOT NULL,
  serving_grams REAL NOT NULL,
  kcal REAL NOT NULL,
  protein_g REAL NOT NULL,
  carbs_g REAL NOT NULL,
  fat_g REAL NOT NULL,
  fiber_g REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
)`,
  `CREATE INDEX IF NOT EXISTS idx_custom_foods_user ON custom_foods(user_id)`,

  `CREATE TABLE IF NOT EXISTS uploads (
  file TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL
)`,
];

const CHALLENGE_SEEDS = [
  {
    slug: "move-14",
    title: "Move Every Day",
    description: "Log a workout on 10 of the next 14 days.",
    metric: "active_days",
    target: 10,
    unit: "days",
    days: 14,
  },
  {
    slug: "hydrate-7",
    title: "Hydration Week",
    description: "Hit your personal water goal on 5 days this week.",
    metric: "water_days",
    target: 5,
    unit: "days",
    days: 7,
  },
  {
    slug: "burn-1500",
    title: "Burn 1,500",
    description: "Burn 1,500 kcal through logged workouts in 7 days.",
    metric: "kcal_burned",
    target: 1500,
    unit: "kcal",
    days: 7,
  },
  {
    slug: "strength-5",
    title: "Strength Five",
    description: "Complete 5 strength sessions in 14 days.",
    metric: "strength_sessions",
    target: 5,
    unit: "sessions",
    days: 14,
  },
];

type D1DatabaseLike = {
  prepare(sql: string): {
    bind(...params: SqlValue[]): {
      run(): Promise<{ meta: { last_row_id?: number; changes?: number } }>;
      first<T>(): Promise<T | null>;
      all<T>(): Promise<{ results: T[] }>;
    };
  };
  batch(statements: unknown[]): Promise<unknown>;
};

type NodeDatabase = {
  pragma(statement: string): unknown;
  prepare(sql: string): {
    run(...params: unknown[]): { lastInsertRowid: number | bigint };
    get(...params: unknown[]): unknown;
    all(...params: unknown[]): unknown[];
  };
};

async function cloudflareDb(): Promise<D1DatabaseLike | null> {
  if (process.env.CADENCE_RUNTIME !== "cloudflare") return null;
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const env = getCloudflareContext().env as { DB?: D1DatabaseLike };
    return env.DB ?? null;
  } catch {
    return null;
  }
}

function nodeDriver(db: NodeDatabase): Db {
  const d: Db = {
    async run(sql, ...params) {
      const info = db.prepare(sql).run(...params);
      return { lastId: Number(info.lastInsertRowid), changes: Number((info as { changes?: number }).changes ?? 0) };
    },
    async get<T>(sql: string, ...params: SqlValue[]) {
      return db.prepare(sql).get(...params) as T | undefined;
    },
    async all<T>(sql: string, ...params: SqlValue[]) {
      return db.prepare(sql).all(...params) as T[];
    },
    async tx<T>(fn: (d: Db) => Promise<T>) {
      db.prepare("BEGIN IMMEDIATE").run();
      try {
        const result = await fn(d);
        db.prepare("COMMIT").run();
        return result;
      } catch (err) {
        db.prepare("ROLLBACK").run();
        throw err;
      }
    },
  };
  return d;
}

function d1Driver(raw: D1DatabaseLike): Db {
  const d: Db = {
    async run(sql, ...params) {
      const info = await raw.prepare(sql).bind(...params).run();
      return { lastId: Number(info.meta?.last_row_id ?? 0), changes: Number(info.meta?.changes ?? 0) };
    },
    async get<T>(sql: string, ...params: SqlValue[]) {
      const row = await raw.prepare(sql).bind(...params).first<T>();
      return row === null ? undefined : row;
    },
    async all<T>(sql: string, ...params: SqlValue[]) {
      const res = await raw.prepare(sql).bind(...params).all<T>();
      return res.results;
    },
    async tx<T>(fn: (d: Db) => Promise<T>) {
      // D1 has no interactive transactions; statements run sequentially.
      return fn(d);
    },
    async batch(statements: string[]) {
      await raw.batch(statements.map((sql) => raw.prepare(sql)));
    },
  };
  return d;
}

declare global {
  // eslint-disable-next-line no-var
  var __cadenceDb: Db | undefined;
}

async function createDb(): Promise<Db> {
  const raw = await cloudflareDb();
  if (raw) {
    const db = d1Driver(raw);
    await ensureSchema(db);
    return db;
  }
  const { default: Database } = await import("better-sqlite3");
  const fs = await import("node:fs");
  const path = await import("node:path");
  const dbPath = process.env.CADENCE_DB_PATH ?? path.join(process.cwd(), "data", "cadence.db");
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const nodeDb = new Database(dbPath);
  nodeDb.pragma("journal_mode = WAL");
  nodeDb.pragma("foreign_keys = ON");
  const db = nodeDriver(nodeDb);
  await ensureSchema(db);
  return db;
}

export async function getDb(): Promise<Db> {
  if (globalThis.__cadenceDb) return globalThis.__cadenceDb;
  const db = await createDb();
  globalThis.__cadenceDb = db;
  return db;
}

async function ensureSchema(db: Db): Promise<void> {
  if (db.batch) {
    await db.batch(SCHEMA_STATEMENTS);
  } else {
    for (const stmt of SCHEMA_STATEMENTS) {
      await db.run(stmt);
    }
  }
  const now = new Date().toISOString();
  const today = todayStr();
  const active = await db.get<{ n: number }>("SELECT COUNT(*) AS n FROM challenges WHERE end_date >= ?", today);
  if ((active?.n ?? 0) === 0) {
    for (const c of CHALLENGE_SEEDS) {
      await db.run(
        "INSERT INTO challenges (slug, title, description, metric, target, unit, start_date, end_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        c.slug,
        c.title,
        c.description,
        c.metric,
        c.target,
        c.unit,
        today,
        addDays(today, c.days - 1),
        now
      );
    }
  }
}

export async function ensureSchemaStandalone(): Promise<void> {
  const db = await getDb();
  await ensureSchema(db);
}

export function uploadsDir(): string {
  // Node-only: the local disk folder for uploaded meal photos. On Cloudflare
  // photos live in D1 (or R2 when bound) and this folder is never used.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require("node:fs") as typeof import("node:fs");
  const path = require("node:path") as typeof import("node:path");
  const dir = process.env.CADENCE_UPLOAD_DIR ?? path.join(process.cwd(), "data", "uploads");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
