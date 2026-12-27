import { getDb } from "@/lib/db";
import { fail, ok, requireUser, sameOrigin } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { parseHealthFile } from "@/lib/importers";
import { getWearableRecords } from "@/lib/queries";

const MAX_BYTES = 25 * 1024 * 1024;

export async function GET() {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const records = await getWearableRecords(auth.user.id, 100);
  return ok({ records, count: records.length });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const limit = rateLimit(`wearable:${auth.user.id}`, 20, 60_000);
  if (!limit.ok) return fail("Too many imports in a minute. Try again shortly.", 429, { retryAfterSec: limit.retryAfterSec });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return fail("Upload the file as a form upload (field name: file).");
  }
  const file = form.get("file");
  if (!file || typeof file === "string") return fail("Attach a CSV, JSON or Apple Health export.xml file.");
  if (file.size === 0) return fail("That file is empty.");
  if (file.size > MAX_BYTES) return fail("That file is larger than 25 MB. Trim the export or split it by month.");
  const content = await file.text();

  let parsed;
  try {
    parsed = parseHealthFile(file.name || "import.csv", content);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Could not read that file.", 422);
  }

  const db = await getDb();
  const uid = auth.user.id;
  const now = new Date().toISOString();
  let importedDays = 0;
  let skippedDays = 0;
  let workoutsAdded = 0;
  let weightsAdded = 0;

  for (const d of parsed.daily) {
    const info = await db.run(
      `INSERT OR IGNORE INTO wearable_records (user_id, source, date, steps, active_kcal, resting_hr, weight_kg, sleep_min, dedupe_key, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      uid, d.source, d.date, d.steps, d.activeKcal, d.restingHr, d.weightKg, d.sleepMin, `${d.source}:daily:${d.date}`, now
    );
    if (info.changes > 0) {
      importedDays++;
      if (d.weightKg != null) {
        const exists = await db.get<{ x: number }>("SELECT 1 AS x FROM weight_logs WHERE user_id = ? AND date = ?", uid, d.date);
        if (!exists) {
          await db.run("INSERT INTO weight_logs (user_id, date, weight_kg, created_at) VALUES (?, ?, ?, ?)", uid, d.date, d.weightKg, now);
          weightsAdded++;
        }
      }
    } else {
      skippedDays++;
    }
  }
  const keyCounts = new Map<string, number>();
  for (const w of parsed.workouts) {
    const base = `${w.source}:workout:${w.date}:${w.name}:${w.durationMin}:${w.kcal}`;
    const idx = keyCounts.get(base) ?? 0;
    keyCounts.set(base, idx + 1);
    const info = await db.run(
      `INSERT OR IGNORE INTO workouts (user_id, date, exercise_id, name, category, duration_min, intensity, kcal_burned, avg_hr, notes, source, external_id, created_at)
       VALUES (?, ?, NULL, ?, ?, ?, 'moderate', ?, ?, ?, ?, ?, ?)`,
      uid, w.date, w.name, w.category, w.durationMin, w.kcal, w.avgHr, `Imported from ${w.source}`, w.source, `${base}:${idx}`, now
    );
    if (info.changes > 0) workoutsAdded++;
  }

  if (weightsAdded > 0) {
    const latest = await db.get<{ weight_kg: number }>(
      "SELECT weight_kg FROM weight_logs WHERE user_id = ? ORDER BY date DESC, id DESC LIMIT 1",
      uid
    );
    if (latest) await db.run("UPDATE users SET weight_kg = ? WHERE id = ?", latest.weight_kg, uid);
  }

  return ok({
    ok: true,
    source: parsed.source,
    format: parsed.format,
    importedDays,
    skippedDays,
    workoutsAdded,
    weightsAdded,
    totalDaysInFile: parsed.daily.length,
    workoutsInFile: parsed.workouts.length,
    warnings: parsed.warnings,
    sample: parsed.daily.slice(0, 5),
  });
}

export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const db = await getDb();
  const info = await db.run("DELETE FROM wearable_records WHERE user_id = ?", auth.user.id);
  return ok({ ok: true, removed: info.changes });
}
