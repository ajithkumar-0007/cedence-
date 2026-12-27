import { z } from "zod";
import { getDb } from "@/lib/db";
import { getCurrentUser, UserRow } from "@/lib/auth";
import { fail, ok, readJson, requireUser, sameOrigin } from "@/lib/http";
import { ACTIVITY_LEVELS, defaultWaterTargetMl, GOALS, MACRO_PRESETS, RATE_OPTIONS } from "@/lib/health";
import { todayStr, isYmd } from "@/lib/dates";

const Schema = z.object({
  age: z.coerce.number().int().min(13, "Age must be between 13 and 110.").max(110, "Age must be between 13 and 110."),
  sex: z.enum(["female", "male", "unspecified"]),
  height_cm: z.coerce.number().min(120, "Height should be between 120 and 250 cm.").max(250, "Height should be between 120 and 250 cm."),
  weight_kg: z.coerce.number().min(30, "Weight should be between 30 and 350 kg.").max(350, "Weight should be between 30 and 350 kg."),
  activity_level: z.enum(["sedentary", "light", "moderate", "active", "very_active"]),
  goal: z.enum(["lose", "maintain", "gain"]),
  rate_kg_per_week: z.coerce.number().min(0).max(1.5),
  macro_preset: z.string().min(1).max(30),
  protein_pct: z.coerce.number().int().min(0).max(100),
  carbs_pct: z.coerce.number().int().min(0).max(100),
  fat_pct: z.coerce.number().int().min(0).max(100),
  target_weight_kg: z.union([z.coerce.number().min(30).max(350), z.null(), z.literal("")]).optional(),
  weekly_workout_target: z.coerce.number().int().min(1).max(14),
  water_target_ml: z.coerce.number().int().min(500).max(8000).optional(),
});

export async function PUT(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const body = await readJson(req);
  if (!body) return fail("Invalid request body.");
  const parsed = Schema.safeParse(body);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check your profile details.");
  const data = parsed.data;

  if (!RATE_OPTIONS[data.goal].includes(data.rate_kg_per_week)) {
    return fail("Choose a supported weekly rate for your goal.");
  }

  let split = { protein: data.protein_pct, carbs: data.carbs_pct, fat: data.fat_pct };
  if (data.macro_preset !== "custom") {
    const preset = MACRO_PRESETS.find((p) => p.id === data.macro_preset);
    if (!preset) return fail("Unknown macro preset.");
    split = { protein: preset.protein, carbs: preset.carbs, fat: preset.fat };
  } else {
    if (split.protein + split.carbs + split.fat !== 100) return fail("Custom macro percentages must add up to 100%.");
    if (Math.min(split.protein, split.carbs, split.fat) < 10) return fail("Give each macronutrient at least 10%.");
  }

  const targetWeight = data.target_weight_kg === "" || data.target_weight_kg == null ? null : Math.round(data.target_weight_kg * 10) / 10;
  const waterTarget = data.water_target_ml && data.water_target_ml > 0 ? data.water_target_ml : defaultWaterTargetMl(data.weight_kg);
  const db = await getDb();
  const now = new Date().toISOString();
  const weight = Math.round(data.weight_kg * 10) / 10;
  await db.run(
    `UPDATE users SET age = ?, sex = ?, height_cm = ?, weight_kg = ?, activity_level = ?, goal = ?,
      rate_kg_per_week = ?, macro_preset = ?, protein_pct = ?, carbs_pct = ?, fat_pct = ?,
      target_weight_kg = ?, weekly_workout_target = ?, water_target_ml = ?, onboarded = 1
     WHERE id = ?`,
    data.age,
    data.sex,
    data.height_cm,
    weight,
    data.activity_level,
    data.goal,
    data.rate_kg_per_week,
    data.macro_preset,
    split.protein,
    split.carbs,
    split.fat,
    targetWeight,
    data.weekly_workout_target,
    waterTarget,
    auth.user.id
  );
  const weightCount = (await db.get<{ n: number }>("SELECT COUNT(*) AS n FROM weight_logs WHERE user_id = ?", auth.user.id))?.n ?? 0;
  if (weightCount === 0) {
    await db.run("INSERT INTO weight_logs (user_id, date, weight_kg, created_at) VALUES (?, ?, ?, ?)", auth.user.id, todayStr(), weight, now);
  }
  const user = await db.get<UserRow>("SELECT * FROM users WHERE id = ?", auth.user.id);
  if (!user) return fail("Account not found.", 404);
  const { password_hash: _ignored, ...safe } = user;
  return ok({ user: safe });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return fail("Not signed in.", 401);
  return ok({
    user,
    options: { activity: ACTIVITY_LEVELS, goals: GOALS, presets: MACRO_PRESETS, rates: RATE_OPTIONS },
    today: todayStr(),
    validDates: isYmd(todayStr()),
  });
}
