import { getDb } from "@/lib/db";
import { ok } from "@/lib/http";

export async function GET() {
  const row = getDb().prepare("SELECT COUNT(*) AS exercisesReady FROM sqlite_master").get() as { exercisesReady: number };
  return ok({ ok: true, database: row.exercisesReady > 0 });
}
