import { randomUUID } from "node:crypto";
import { z } from "zod";
import { ensureSchema, getDb } from "./db";

let schemaEnsured = false;

function readyDb() {
  if (!schemaEnsured) {
    ensureSchema();
    schemaEnsured = true;
  }
  return getDb();
}
import {
  MUSCLE_GROUP_LABELS,
  MUSCLE_GROUPS,
  type CustomSplitData,
  type MuscleGroupId,
  type SplitDay,
  type WorkoutSplit,
} from "./split-types";

const MUSCLE_IDS = MUSCLE_GROUPS.map((g) => g.id) as [MuscleGroupId, ...MuscleGroupId[]];
const MAX_DAYS = 7;
const MAX_CUSTOM_SPLITS = 10;

export const CustomSplitSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give your split a name.")
    .max(60, "Keep the split name under 60 characters."),
  days: z
    .array(
      z.object({
        weekday: z.string().trim().max(20).optional().default(""),
        title: z.string().trim().max(40).optional().default(""),
        muscles: z.array(z.enum(MUSCLE_IDS)).min(1, "Pick at least one muscle for every day."),
      })
    )
    .min(1, "Add at least one training day.")
    .max(MAX_DAYS, `A split can have at most ${MAX_DAYS} training days.`),
});

const CUSTOM_WARMUP =
  "5 minutes easy cardio, then arm circles, hip circles and 2 light ramp-up sets of your first exercise.";

export function buildCustomSplit(id: string, data: CustomSplitData): WorkoutSplit {
  const days: SplitDay[] = data.days.map((d, index) => {
    const muscles = MUSCLE_GROUPS.map((g) => g.id).filter((m) => d.muscles.includes(m));
    const labels = muscles.map((m) => MUSCLE_GROUP_LABELS[m] ?? m);
    return {
      id: `day-${index + 1}`,
      label: `Day ${index + 1}`,
      weekday: d.weekday || `Day ${index + 1}`,
      title: d.title || labels.join(" + "),
      focus: labels.join(" · "),
      durationMin: 50,
      warmup: CUSTOM_WARMUP,
      muscles,
      exercises: [],
    };
  });
  return {
    id,
    name: data.name,
    tagline: `${days.length} day${days.length === 1 ? "" : "s"} a week · your own split`,
    daysPerWeek: days.length,
    level: "Custom",
    goal: "Your plan",
    bestFor: "Built by you",
    description:
      "Your own split. Pick exercises for each day from the gym pools, and hide or add any movement you like.",
    coachTips: [
      "Rotate through the default picks each week to hit each muscle from different angles.",
      "When you hit the top of a rep range on every set, add 2.5 kg or one rep.",
      "Log your top set each session so you can beat it next week.",
    ],
    days,
  };
}

type Row = { id: string; name: string; data: string };

function rowToSplit(row: Row): WorkoutSplit | null {
  try {
    const parsed = CustomSplitSchema.safeParse(JSON.parse(row.data));
    if (!parsed.success) return null;
    return buildCustomSplit(row.id, {
      name: row.name,
      days: parsed.data.days.map((d) => ({
        weekday: d.weekday ?? "",
        title: d.title ?? "",
        muscles: d.muscles,
      })),
    });
  } catch {
    return null;
  }
}

export function listCustomSplits(userId: number): WorkoutSplit[] {
  const rows = readyDb()
    .prepare("SELECT id, name, data FROM custom_splits WHERE user_id = ? ORDER BY created_at, id")
    .all(userId) as Row[];
  return rows.map(rowToSplit).filter((s): s is WorkoutSplit => Boolean(s));
}

export function createCustomSplit(
  userId: number,
  data: CustomSplitData
): { split: WorkoutSplit } | { error: string } {
  const db = readyDb();
  const count = db
    .prepare("SELECT COUNT(*) AS n FROM custom_splits WHERE user_id = ?")
    .get(userId) as { n: number };
  if (count.n >= MAX_CUSTOM_SPLITS) {
    return { error: `You can keep up to ${MAX_CUSTOM_SPLITS} custom splits. Delete one to make room.` };
  }
  const id = `custom-${randomUUID()}`;
  const now = new Date().toISOString();
  db.prepare(
    "INSERT INTO custom_splits (id, user_id, name, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).run(id, userId, data.name, JSON.stringify(data), now, now);
  return { split: buildCustomSplit(id, data) };
}

export function updateCustomSplit(
  userId: number,
  id: string,
  data: CustomSplitData
): { split: WorkoutSplit } | { error: string; status: number } {
  const info = readyDb()
    .prepare(
      "UPDATE custom_splits SET name = ?, data = ?, updated_at = ? WHERE id = ? AND user_id = ?"
    )
    .run(data.name, JSON.stringify(data), new Date().toISOString(), id, userId);
  if (info.changes === 0) return { error: "Custom split not found.", status: 404 };
  return { split: buildCustomSplit(id, data) };
}

export function deleteCustomSplit(userId: number, id: string): boolean {
  const info = readyDb()
    .prepare("DELETE FROM custom_splits WHERE id = ? AND user_id = ?")
    .run(id, userId);
  return info.changes > 0;
}
