import { z } from "zod";
import { getDb } from "@/lib/db";
import { fail, ok, readJson, requireUser, sameOrigin } from "@/lib/http";
import { isYmd, todayStr } from "@/lib/dates";
import { getWeightLogs } from "@/lib/queries";

const Schema = z.object({
  weight_kg: z.coerce.number().min(30, "Weight should be between 30 and 350 kg.").max(350, "Weight should be between 30 and 350 kg."),
  date: z.string().optional(),
});

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const body = await readJson(req);
  const parsed = Schema.safeParse(body ?? {});
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Enter a valid weight.");
  const date = parsed.data.date ?? todayStr();
  if (!isYmd(date)) return fail("Use a valid date (YYYY-MM-DD).");
  if (date > todayStr()) return fail("You cannot log a weight for a future date.");
  const weight = Math.round(parsed.data.weight_kg * 10) / 10;
  const db = getDb();
  const now = new Date().toISOString();
  db.transaction(() => {
    db.prepare("INSERT INTO weight_logs (user_id, date, weight_kg, created_at) VALUES (?, ?, ?, ?)").run(auth.user.id, date, weight, now);
    db.prepare("UPDATE users SET weight_kg = ? WHERE id = ?").run(weight, auth.user.id);
  })();
  return ok({ weight_kg: weight, date, logs: getWeightLogs(auth.user.id).slice(-30) }, 201);
}

export async function GET() {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  return ok({ logs: getWeightLogs(auth.user.id) });
}
