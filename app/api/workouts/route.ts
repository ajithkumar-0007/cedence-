import { z } from "zod";
import { getDb } from "@/lib/db";
import { fail, ok, readJson, requireUser, sameOrigin } from "@/lib/http";
import { isYmd, todayStr } from "@/lib/dates";
import { getExercise } from "@/lib/exercises";
import { burnFromHeartRate, estimateBurn, INTENSITY_FACTORS } from "@/lib/health";
import { getLatestWeight, getWorkoutsInRange } from "@/lib/queries";

const nullableNum = (min: number, max: number) =>
  z.preprocess((v) => (v === "" || v === undefined ? null : v), z.union([z.coerce.number().min(min).max(max), z.null()])).optional();
const nullableInt = (min: number, max: number) =>
  z.preprocess((v) => (v === "" || v === undefined ? null : v), z.union([z.coerce.number().int().min(min).max(max), z.null()])).optional();

const Schema = z.object({
  date: z.string().optional(),
  exercise_id: z.string().max(120).nullable().optional(),
  name: z.string().trim().max(80).optional(),
  category: z.enum(["strength", "cardio", "flexibility"]).optional(),
  duration_min: z.coerce.number().int().min(1, "Duration must be at least 1 minute.").max(600, "Duration must be 600 minutes or less."),
  intensity: z.enum(["light", "moderate", "vigorous"]).default("moderate"),
  sets: nullableInt(0, 60),
  reps: nullableInt(0, 500),
  weight_kg: nullableNum(0, 1000),
  avg_hr: nullableInt(40, 230),
  notes: z.string().trim().max(300).optional().nullable(),
});

const FALLBACK_MET: Record<string, number> = { strength: 5, cardio: 7, flexibility: 2.3 };

export async function GET(req: Request) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const url = new URL(req.url);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 30) || 30));
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to") ?? todayStr();
  if (from) {
    if (!isYmd(from) || !isYmd(to)) return fail("Use valid dates (YYYY-MM-DD).");
    return ok({ workouts: await getWorkoutsInRange(auth.user.id, from, to) });
  }
  const db = await getDb();
  const rows = await db.all<Record<string, unknown>>(
    "SELECT * FROM workouts WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT ?",
    auth.user.id,
    limit
  );
  return ok({ workouts: rows });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const body = await readJson(req);
  const parsed = Schema.safeParse(body ?? {});
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the workout details.");
  const d = parsed.data;
  const date = d.date ?? todayStr();
  if (!isYmd(date)) return fail("Use a valid date (YYYY-MM-DD).");
  if (date > todayStr()) return fail("You cannot log a workout for a future date.");

  let name: string;
  let category: string;
  let met: number;
  let exerciseId: string | null = null;
  if (d.exercise_id) {
    const ex = getExercise(d.exercise_id);
    if (!ex) return fail("That exercise was not found in the library.");
    exerciseId = ex.id;
    name = ex.name;
    category = ex.category;
    met = ex.met;
  } else {
    name = (d.name ?? "").trim();
    if (!name) return fail("Give the activity a name.");
    category = d.category ?? "strength";
    met = FALLBACK_MET[category] ?? 5;
  }

  const weight = (await getLatestWeight(auth.user.id)) ?? 70;
  let kcal: number;
  let method: "heart-rate" | "met";
  if (d.avg_hr && auth.user.age) {
    kcal = Math.round(burnFromHeartRate(d.avg_hr, weight, auth.user.age, auth.user.sex ?? "unspecified") * d.duration_min);
    method = "heart-rate";
  } else {
    kcal = estimateBurn(met, weight, d.duration_min, d.intensity);
    method = "met";
  }

  const db = await getDb();
  const info = await db.run(
    `INSERT INTO workouts (user_id, date, exercise_id, name, category, duration_min, intensity, sets, reps, weight_kg, kcal_burned, avg_hr, notes, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', ?)`,
    auth.user.id,
    date,
    exerciseId,
    name,
    category,
    d.duration_min,
    d.intensity,
    d.sets ?? null,
    d.reps ?? null,
    d.weight_kg ?? null,
    kcal,
    d.avg_hr ?? null,
    d.notes || null,
    new Date().toISOString()
  );
  const workout = await db.get<Record<string, unknown>>("SELECT * FROM workouts WHERE id = ?", info.lastId);
  return ok(
    {
      workout,
      kcal,
      burnMethod: method,
      intensityFactor: INTENSITY_FACTORS[d.intensity].factor,
      weightUsedKg: weight,
      formula:
        method === "heart-rate"
          ? "Keytel heart-rate energy equation × duration"
          : `MET ${met} × ${INTENSITY_FACTORS[d.intensity].factor} × 3.5 × ${weight} kg ÷ 200 × ${d.duration_min} min`,
    },
    201
  );
}
