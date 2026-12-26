import { getDb } from "./db";
import { addDays, todayStr } from "./dates";
import { calcCaloriePlan, defaultWaterTargetMl, macroTargets } from "./health";
import type { SessionUser } from "./auth";

export type MealRow = {
  id: number;
  user_id: number;
  date: string;
  meal_type: "breakfast" | "lunch" | "dinner" | "snack";
  name: string;
  photo_path: string | null;
  cooking_method: string;
  notes: string | null;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  created_at: string;
};

export type MealItemRow = {
  id: number;
  meal_id: number;
  food_slug: string | null;
  name: string;
  portion_label: string | null;
  grams: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
};

export type MealWithItems = MealRow & { items: MealItemRow[] };

export type WorkoutRow = {
  id: number;
  user_id: number;
  date: string;
  exercise_id: string | null;
  name: string;
  category: string;
  duration_min: number;
  intensity: string;
  sets: number | null;
  reps: number | null;
  weight_kg: number | null;
  kcal_burned: number;
  avg_hr: number | null;
  notes: string | null;
  source: string;
  external_id: string | null;
  created_at: string;
};

export type WaterLogRow = { id: number; user_id: number; date: string; amount_ml: number; created_at: string };

export type WeightLogRow = { id: number; user_id: number; date: string; weight_kg: number; created_at: string };

export type DailyTotals = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export function getMealsByDate(userId: number, date: string): MealWithItems[] {
  const db = getDb();
  const meals = db
    .prepare("SELECT * FROM meals WHERE user_id = ? AND date = ? ORDER BY CASE meal_type WHEN 'breakfast' THEN 0 WHEN 'lunch' THEN 1 WHEN 'dinner' THEN 2 ELSE 3 END, id")
    .all(userId, date) as MealRow[];
  const itemsStmt = db.prepare("SELECT * FROM meal_items WHERE meal_id = ? ORDER BY id");
  return meals.map((m) => ({ ...m, items: itemsStmt.all(m.id) as MealItemRow[] }));
}

export function getRecentMeals(userId: number, from: string, to: string): MealWithItems[] {
  const db = getDb();
  const meals = db
    .prepare("SELECT * FROM meals WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date DESC, id DESC")
    .all(userId, from, to) as MealRow[];
  const itemsStmt = db.prepare("SELECT * FROM meal_items WHERE meal_id = ? ORDER BY id");
  return meals.map((m) => ({ ...m, items: itemsStmt.all(m.id) as MealItemRow[] }));
}

export function getMealById(userId: number, id: number): MealWithItems | null {
  const db = getDb();
  const meal = db.prepare("SELECT * FROM meals WHERE id = ? AND user_id = ?").get(id, userId) as MealRow | undefined;
  if (!meal) return null;
  const items = db.prepare("SELECT * FROM meal_items WHERE meal_id = ? ORDER BY id").all(id) as MealItemRow[];
  return { ...meal, items };
}

export function getDailyTotals(userId: number, date: string): DailyTotals {
  const row = getDb()
    .prepare(
      `SELECT COALESCE(SUM(kcal),0) AS kcal, COALESCE(SUM(protein_g),0) AS protein,
              COALESCE(SUM(carbs_g),0) AS carbs, COALESCE(SUM(fat_g),0) AS fat,
              COALESCE(SUM(fiber_g),0) AS fiber
       FROM meals WHERE user_id = ? AND date = ?`
    )
    .get(userId, date) as DailyTotals;
  return {
    kcal: Math.round(row.kcal),
    protein: Math.round(row.protein * 10) / 10,
    carbs: Math.round(row.carbs * 10) / 10,
    fat: Math.round(row.fat * 10) / 10,
    fiber: Math.round(row.fiber * 10) / 10,
  };
}

export function getWorkoutsByDate(userId: number, date: string): WorkoutRow[] {
  return getDb()
    .prepare("SELECT * FROM workouts WHERE user_id = ? AND date = ? ORDER BY id DESC")
    .all(userId, date) as WorkoutRow[];
}

export function getWorkoutsInRange(userId: number, from: string, to: string): WorkoutRow[] {
  return getDb()
    .prepare("SELECT * FROM workouts WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date DESC, id DESC")
    .all(userId, from, to) as WorkoutRow[];
}

export function getRecentWorkouts(userId: number, limit = 30): WorkoutRow[] {
  return getDb()
    .prepare("SELECT * FROM workouts WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT ?")
    .all(userId, limit) as WorkoutRow[];
}

export function getWaterByDate(userId: number, date: string): { totalMl: number; logs: WaterLogRow[] } {
  const db = getDb();
  const logs = db.prepare("SELECT * FROM water_logs WHERE user_id = ? AND date = ? ORDER BY id DESC").all(userId, date) as WaterLogRow[];
  const totalMl = logs.reduce((sum, l) => sum + l.amount_ml, 0);
  return { totalMl, logs };
}

export function getWeightLogs(userId: number, from?: string): WeightLogRow[] {
  const db = getDb();
  if (from) {
    return db.prepare("SELECT * FROM weight_logs WHERE user_id = ? AND date >= ? ORDER BY date ASC, id ASC").all(userId, from) as WeightLogRow[];
  }
  return db.prepare("SELECT * FROM weight_logs WHERE user_id = ? ORDER BY date ASC, id ASC").all(userId) as WeightLogRow[];
}

export function getLatestWeight(userId: number): number | null {
  const db = getDb();
  const row = db.prepare("SELECT weight_kg FROM weight_logs WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT 1").get(userId) as
    | { weight_kg: number }
    | undefined;
  if (row) return row.weight_kg;
  const user = db.prepare("SELECT weight_kg FROM users WHERE id = ?").get(userId) as { weight_kg: number | null } | undefined;
  return user?.weight_kg ?? null;
}

export function getTodayActivityCount(userId: number, date: string): number {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM meals WHERE user_id = ? AND date = ?) +
        (SELECT COUNT(*) FROM workouts WHERE user_id = ? AND date = ?) +
        (SELECT COUNT(*) FROM water_logs WHERE user_id = ? AND date = ?) AS n`
    )
    .get(userId, date, userId, date, userId, date) as { n: number };
  return row.n;
}

export function getActivityDates(userId: number, limitDays = 400): string[] {
  const db = getDb();
  const since = addDays(todayStr(), -limitDays);
  const rows = db
    .prepare(
      `SELECT DISTINCT date FROM (
        SELECT date FROM meals WHERE user_id = ? AND date >= ?
        UNION SELECT date FROM workouts WHERE user_id = ? AND date >= ?
        UNION SELECT date FROM water_logs WHERE user_id = ? AND date >= ?
      ) ORDER BY date DESC`
    )
    .all(userId, since, userId, since, userId, since) as { date: string }[];
  return rows.map((r) => r.date);
}

export type WearableDaily = {
  steps: number;
  activeKcal: number;
  restingHr: number | null;
  sleepMin: number | null;
  weightKg: number | null;
};

export function getWearableDaily(userId: number, date: string): WearableDaily {
  const row = getDb()
    .prepare(
      `SELECT COALESCE(SUM(steps),0) AS steps, COALESCE(SUM(active_kcal),0) AS activeKcal,
              MIN(resting_hr) AS restingHr, COALESCE(SUM(sleep_min),0) AS sleepMin, AVG(weight_kg) AS weightKg
       FROM wearable_records WHERE user_id = ? AND date = ?`
    )
    .get(userId, date) as { steps: number; activeKcal: number; restingHr: number | null; sleepMin: number; weightKg: number | null };
  return {
    steps: Math.round(row.steps),
    activeKcal: Math.round(row.activeKcal),
    restingHr: row.restingHr ?? null,
    sleepMin: row.sleepMin ? Math.round(row.sleepMin) : null,
    weightKg: row.weightKg ?? null,
  };
}

export function getWearableTotalsByDate(userId: number, from: string, to: string): Map<string, WearableDaily & { date: string }> {
  const rows = getDb()
    .prepare(
      `SELECT date, COALESCE(SUM(steps),0) AS steps, COALESCE(SUM(active_kcal),0) AS activeKcal,
              MIN(resting_hr) AS restingHr, COALESCE(SUM(sleep_min),0) AS sleepMin, AVG(weight_kg) AS weightKg
       FROM wearable_records WHERE user_id = ? AND date BETWEEN ? AND ? GROUP BY date`
    )
    .all(userId, from, to) as {
    date: string;
    steps: number;
    activeKcal: number;
    restingHr: number | null;
    sleepMin: number;
    weightKg: number | null;
  }[];
  const map = new Map<string, WearableDaily & { date: string }>();
  for (const r of rows) {
    map.set(r.date, {
      date: r.date,
      steps: Math.round(r.steps),
      activeKcal: Math.round(r.activeKcal),
      restingHr: r.restingHr ?? null,
      sleepMin: r.sleepMin ? Math.round(r.sleepMin) : null,
      weightKg: r.weightKg ?? null,
    });
  }
  return map;
}

export function getWearableRecords(userId: number, limit = 40) {
  return getDb()
    .prepare("SELECT * FROM wearable_records WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT ?")
    .all(userId, limit) as {
    id: number;
    user_id: number;
    source: string;
    date: string;
    steps: number | null;
    active_kcal: number | null;
    resting_hr: number | null;
    weight_kg: number | null;
    sleep_min: number | null;
    dedupe_key: string;
    created_at: string;
  }[];
}

export type UserGoals = {
  targetKcal: number;
  bmr: number | null;
  tdee: number | null;
  proteinTarget: number;
  carbsTarget: number;
  fatTarget: number;
  waterTargetMl: number;
  weeklyWorkoutTarget: number;
  goal: string | null;
  weightKg: number | null;
  targetWeightKg: number | null;
};

export function getUserGoals(user: SessionUser): UserGoals {
  const latestWeight = getLatestWeight(user.id) ?? user.weight_kg;
  let targetKcal = 2000;
  let bmr: number | null = null;
  let tdee: number | null = null;
  const waterTargetMl = user.water_target_ml ?? (latestWeight ? defaultWaterTargetMl(latestWeight) : 2500);
  if (user.onboarded && user.weight_kg && user.height_cm && user.age && user.sex && user.activity_level && user.goal) {
    const plan = calcCaloriePlan({
      weightKg: latestWeight ?? user.weight_kg,
      heightCm: user.height_cm,
      age: user.age,
      sex: user.sex,
      activity: user.activity_level,
      goal: user.goal,
      rateKgPerWeek: user.rate_kg_per_week ?? 0,
    });
    targetKcal = plan.targetKcal;
    bmr = plan.bmr;
    tdee = plan.tdee;
  }
  const macros = macroTargets(targetKcal, {
    protein: user.protein_pct || 30,
    carbs: user.carbs_pct || 40,
    fat: user.fat_pct || 30,
  });
  return {
    targetKcal,
    bmr,
    tdee,
    proteinTarget: macros.protein,
    carbsTarget: macros.carbs,
    fatTarget: macros.fat,
    waterTargetMl,
    weeklyWorkoutTarget: user.weekly_workout_target || 3,
    goal: user.goal,
    weightKg: latestWeight,
    targetWeightKg: user.target_weight_kg,
  };
}
