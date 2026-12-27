import { listCustomFoods } from "@/lib/custom-foods";
import { listCustomSplits } from "@/lib/custom-splits";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/http";
import { todayStr } from "@/lib/dates";

export async function GET() {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const db = await getDb();
  const uid = auth.user.id;

  const user = await db.get(
    `SELECT id, email, username, name, age, sex, height_cm, weight_kg, activity_level, goal, rate_kg_per_week,
            macro_preset, protein_pct, carbs_pct, fat_pct, target_weight_kg, weekly_workout_target, water_target_ml,
            discoverable, share_workouts, share_weight, share_leaderboard, created_at
     FROM users WHERE id = ?`,
    uid
  );
  const meals = (await db.all<{ id: number; [k: string]: unknown }>(
    "SELECT * FROM meals WHERE user_id = ? ORDER BY date, id",
    uid
  )) as { id: number; [k: string]: unknown }[];
  const itemsByMeal = new Map<number, unknown[]>();
  for (const m of meals) {
    itemsByMeal.set(
      m.id,
      (await db.all(
        "SELECT food_slug, name, portion_label, grams, kcal, protein_g, carbs_g, fat_g, fiber_g FROM meal_items WHERE meal_id = ?",
        m.id
      )) as unknown[]
    );
  }
  const workouts = await db.all(
    "SELECT date, exercise_id, name, category, duration_min, intensity, sets, reps, weight_kg, kcal_burned, avg_hr, notes, source FROM workouts WHERE user_id = ? ORDER BY date",
    uid
  );
  const water = await db.all("SELECT date, amount_ml FROM water_logs WHERE user_id = ? ORDER BY date", uid);
  const weights = await db.all("SELECT date, weight_kg FROM weight_logs WHERE user_id = ? ORDER BY date", uid);
  const wearable = await db.all(
    "SELECT source, date, steps, active_kcal, resting_hr, weight_kg, sleep_min FROM wearable_records WHERE user_id = ? ORDER BY date",
    uid
  );
  const posts = await db.all("SELECT content, created_at FROM posts WHERE user_id = ? ORDER BY created_at", uid);
  const friendships = await db.all(
    `SELECT f.status, f.created_at, u.username
     FROM friendships f JOIN users u ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
     WHERE f.requester_id = ? OR f.addressee_id = ?`,
    uid,
    uid,
    uid
  );
  const challenges = await db.all(
    "SELECT c.title, cp.joined_at FROM challenge_participants cp JOIN challenges c ON c.id = cp.challenge_id WHERE cp.user_id = ?",
    uid
  );
  const [customFoods, customSplits] = await Promise.all([listCustomFoods(uid), listCustomSplits(uid)]);

  const exportData = {
    exportedAt: new Date().toISOString(),
    format: "cadence-export-v1",
    profile: user,
    meals: meals.map((m) => ({ ...m, items: itemsByMeal.get(m.id) ?? [] })),
    workouts,
    water,
    weights,
    wearable,
    posts,
    friendships,
    challenges,
    customFoods: customFoods.map((f) => ({
      name: f.name,
      serving: f.portions[0] ?? null,
      per100g: f.per100g,
    })),
    customSplits: customSplits.map((s) => ({
      name: s.name,
      days: s.days.map((d) => ({ weekday: d.weekday, title: d.title, muscles: d.muscles })),
    })),
  };
  return new Response(JSON.stringify(exportData, null, 2), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="cadence-export-${todayStr()}.json"`,
      "cache-control": "no-store",
    },
  });
}
