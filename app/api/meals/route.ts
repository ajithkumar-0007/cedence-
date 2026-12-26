import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { getDb, uploadsDir } from "@/lib/db";
import { fail, ok, readJson, requireUser, sameOrigin } from "@/lib/http";
import { isYmd, todayStr } from "@/lib/dates";
import { getCustomFood } from "@/lib/custom-foods";
import { getFood, nutritionForFood } from "@/lib/foods";
import { addMacros, cookingAdjustment, COOKING_METHODS, emptyMacros, roundMacros } from "@/lib/health";
import { getDailyTotals, getMealsByDate } from "@/lib/queries";
import { saveMealPhoto } from "@/lib/images";

const ItemSchema = z.object({
  food_slug: z.string().min(1).max(120),
  grams: z.coerce.number().min(1, "Each food needs at least 1 g.").max(5000, "A single food cannot exceed 5,000 g."),
  portion_label: z.string().max(100).nullable().optional(),
});

const MealSchema = z.object({
  date: z.string(),
  meal_type: z.enum(["breakfast", "lunch", "dinner", "snack"]),
  name: z.string().trim().min(1, "Give the meal a name.").max(100),
  cooking_method: z.string().max(30).optional().default("none"),
  notes: z.string().trim().max(500).optional().nullable(),
  items: z.array(ItemSchema).min(1, "Add at least one food.").max(30),
  photoDataUrl: z.string().max(6_000_000).optional().nullable(),
});

export async function GET(req: Request) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const url = new URL(req.url);
  const date = url.searchParams.get("date") ?? todayStr();
  if (!isYmd(date)) return fail("Use a valid date (YYYY-MM-DD).");
  return ok({ date, meals: getMealsByDate(auth.user.id, date), totals: getDailyTotals(auth.user.id, date) });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const body = await readJson(req);
  const parsed = MealSchema.safeParse(body ?? {});
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the meal details.");
  const data = parsed.data;
  if (!isYmd(data.date)) return fail("Use a valid date (YYYY-MM-DD).");
  if (data.date > todayStr()) return fail("You cannot log a meal for a future date.");
  if (data.date < "2000-01-01") return fail("That date is too far in the past.");
  const method = COOKING_METHODS.find((m) => m.id === data.cooking_method);
  if (!method) return fail("Unknown cooking method.");

  let totals = emptyMacros();
  const computed: {
    food_slug: string;
    name: string;
    portion_label: string | null;
    grams: number;
    kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g: number;
  }[] = [];
  for (const item of data.items) {
    const food = getFood(item.food_slug) ?? getCustomFood(auth.user.id, item.food_slug);
    if (!food) return fail(`Unknown food: ${item.food_slug}. Pick foods from the search results.`);
    const grams = Math.round(item.grams * 10) / 10;
    const m = nutritionForFood(food, grams);
    totals = addMacros(totals, m);
    computed.push({
      food_slug: food.slug,
      name: food.name,
      portion_label: item.portion_label ?? null,
      grams,
      kcal: m.kcal,
      protein_g: m.protein,
      carbs_g: m.carbs,
      fat_g: m.fat,
      fiber_g: m.fiber,
    });
  }
  const adj = cookingAdjustment(method.id);
  totals = addMacros(totals, { kcal: adj.kcal, protein: 0, carbs: 0, fat: adj.fat, fiber: 0 });
  totals = roundMacros(totals);

  let photoPath: string | null = null;
  if (data.photoDataUrl) {
    const saved = saveMealPhoto(data.photoDataUrl);
    if ("error" in saved) return fail(saved.error);
    photoPath = saved.path;
  }

  const db = getDb();
  const now = new Date().toISOString();
  try {
    const mealId = db.transaction(() => {
      const info = db
        .prepare(
          `INSERT INTO meals (user_id, date, meal_type, name, photo_path, cooking_method, notes, kcal, protein_g, carbs_g, fat_g, fiber_g, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          auth.user.id,
          data.date,
          data.meal_type,
          data.name,
          photoPath,
          method.id,
          data.notes || null,
          totals.kcal,
          totals.protein,
          totals.carbs,
          totals.fat,
          totals.fiber,
          now
        );
      const id = Number(info.lastInsertRowid);
      const insertItem = db.prepare(
        `INSERT INTO meal_items (meal_id, food_slug, name, portion_label, grams, kcal, protein_g, carbs_g, fat_g, fiber_g)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      for (const it of computed) {
        insertItem.run(id, it.food_slug, it.name, it.portion_label, it.grams, it.kcal, it.protein_g, it.carbs_g, it.fat_g, it.fiber_g);
      }
      return id;
    })();
    return ok(
      {
        mealId,
        totals,
        cookingAdjustment: adj,
        totalsForDay: getDailyTotals(auth.user.id, data.date),
      },
      201
    );
  } catch (err) {
    if (photoPath) {
      try {
        fs.unlinkSync(path.join(uploadsDir(), path.basename(photoPath)));
      } catch {
        // ignore cleanup failure
      }
    }
    console.error("meal save failed", err);
    return fail("Could not save the meal. Try again.", 500);
  }
}
