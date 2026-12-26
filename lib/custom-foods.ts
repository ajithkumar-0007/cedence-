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
import type { Food, FoodPortion } from "./foods";

export const MAX_CUSTOM_FOODS = 200;

function macroField(label: string, max: number) {
  return z
    .number({ message: `${label} must be a number.` })
    .finite(`${label} must be a number.`)
    .min(0, `${label} cannot be negative.`)
    .max(max, `${label} looks too high.`);
}

export const CustomFoodSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give your food a name.")
    .max(80, "Keep the food name under 80 characters."),
  serving_label: z
    .string()
    .trim()
    .max(60, "Keep the serving name under 60 characters.")
    .optional()
    .default("1 serving"),
  serving_grams: z
    .number({ message: "Serving weight must be a number." })
    .min(1, "Serving weight must be at least 1 g.")
    .max(5000, "Serving weight cannot exceed 5,000 g."),
  kcal: macroField("Calories", 20000),
  protein: macroField("Protein", 2000),
  carbs: macroField("Carbs", 2000),
  fat: macroField("Fat", 2000),
  fiber: macroField("Fiber", 2000).optional().default(0),
});

export type CustomFoodInput = z.infer<typeof CustomFoodSchema>;

type CustomFoodRow = {
  id: number;
  user_id: number;
  name: string;
  serving_label: string;
  serving_grams: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  created_at: string;
};

export function parseCustomFoodId(slug: string): number | null {
  const m = /^custom:(\d+)$/.exec(slug);
  if (!m) return null;
  const id = Number(m[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

function per100(value: number, servingGrams: number) {
  return round2((value * 100) / servingGrams);
}

export function customFoodToFood(row: CustomFoodRow): Food {
  const servingLabel = row.serving_label || "1 serving";
  const portions: FoodPortion[] = [{ label: servingLabel, grams: row.serving_grams }];
  if (Math.abs(row.serving_grams - 100) > 0.01) portions.push({ label: "100 g", grams: 100 });
  return {
    slug: `custom:${row.id}`,
    name: row.name,
    category: "Your food",
    source: "custom",
    fdcId: null,
    per100g: {
      kcal: per100(row.kcal, row.serving_grams),
      protein: per100(row.protein_g, row.serving_grams),
      carbs: per100(row.carbs_g, row.serving_grams),
      fat: per100(row.fat_g, row.serving_grams),
      fiber: per100(row.fiber_g, row.serving_grams),
      sugars: null,
      saturatedFat: null,
      sodiumMg: null,
    },
    portions,
  };
}

export function listCustomFoods(userId: number): Food[] {
  const rows = readyDb()
    .prepare("SELECT * FROM custom_foods WHERE user_id = ? ORDER BY created_at DESC, id DESC")
    .all(userId) as CustomFoodRow[];
  return rows.map(customFoodToFood);
}

export function getCustomFood(userId: number, slug: string): Food | undefined {
  const id = parseCustomFoodId(slug);
  if (id == null) return undefined;
  const row = readyDb().prepare("SELECT * FROM custom_foods WHERE id = ? AND user_id = ?").get(id, userId) as
    | CustomFoodRow
    | undefined;
  return row ? customFoodToFood(row) : undefined;
}

export function searchCustomFoods(userId: number, query: string, limit = 6): Food[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const tokens = q.split(/\s+/).filter(Boolean);
  const matches = listCustomFoods(userId)
    .filter((food) => {
      const name = food.name.toLowerCase();
      return name.includes(q) || tokens.every((t) => name.includes(t));
    })
    .sort((a, b) => {
      const an = a.name.toLowerCase();
      const bn = b.name.toLowerCase();
      const aStarts = an.startsWith(q) ? 0 : 1;
      const bStarts = bn.startsWith(q) ? 0 : 1;
      return aStarts - bStarts || a.name.length - b.name.length || a.name.localeCompare(b.name);
    });
  return matches.slice(0, limit);
}

export function createCustomFood(userId: number, input: CustomFoodInput): { food: Food } | { error: string } {
  const db = readyDb();
  const count = db.prepare("SELECT COUNT(*) AS n FROM custom_foods WHERE user_id = ?").get(userId) as { n: number };
  if (count.n >= MAX_CUSTOM_FOODS) {
    return { error: `You can keep up to ${MAX_CUSTOM_FOODS} custom foods. Delete one from your saved foods to make room.` };
  }
  const info = db
    .prepare(
      `INSERT INTO custom_foods (user_id, name, serving_label, serving_grams, kcal, protein_g, carbs_g, fat_g, fiber_g, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      userId,
      input.name,
      input.serving_label || "1 serving",
      input.serving_grams,
      input.kcal,
      input.protein,
      input.carbs,
      input.fat,
      input.fiber ?? 0,
      new Date().toISOString()
    );
  const row = db.prepare("SELECT * FROM custom_foods WHERE id = ?").get(Number(info.lastInsertRowid)) as CustomFoodRow;
  return { food: customFoodToFood(row) };
}

export function deleteCustomFood(userId: number, slug: string): boolean {
  const id = parseCustomFoodId(slug);
  if (id == null) return false;
  const info = readyDb().prepare("DELETE FROM custom_foods WHERE id = ? AND user_id = ?").run(id, userId);
  return info.changes > 0;
}
