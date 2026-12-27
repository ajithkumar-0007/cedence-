import { getDb } from "@/lib/db";
import { ok } from "@/lib/http";

export async function GET() {
  const db = await getDb();
  const row = await db.get<{ exercisesReady: number }>("SELECT COUNT(*) AS exercisesReady FROM sqlite_master WHERE type='table'");
  return ok({ ok: true, database: (row?.exercisesReady ?? 0) > 0 });
}
