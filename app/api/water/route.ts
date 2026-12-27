import { z } from "zod";
import { getDb } from "@/lib/db";
import { fail, ok, readJson, requireUser, sameOrigin } from "@/lib/http";
import { isYmd, todayStr } from "@/lib/dates";
import { getWaterByDate } from "@/lib/queries";

const Schema = z.object({
  amount_ml: z.coerce.number().int().min(50, "Minimum is 50 ml.").max(3000, "Maximum per entry is 3,000 ml."),
  date: z.string().optional(),
});

export async function GET(req: Request) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const url = new URL(req.url);
  const date = url.searchParams.get("date") ?? todayStr();
  if (!isYmd(date)) return fail("Use a valid date (YYYY-MM-DD).");
  return ok({ date, ...(await getWaterByDate(auth.user.id, date)) });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const parsed = Schema.safeParse((await readJson(req)) ?? {});
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Enter an amount in ml.");
  const date = parsed.data.date ?? todayStr();
  if (!isYmd(date)) return fail("Use a valid date (YYYY-MM-DD).");
  if (date > todayStr()) return fail("You cannot log water for a future date.");
  const db = await getDb();
  const info = await db.run(
    "INSERT INTO water_logs (user_id, date, amount_ml, created_at) VALUES (?, ?, ?, ?)",
    auth.user.id,
    date,
    parsed.data.amount_ml,
    new Date().toISOString()
  );
  const { totalMl } = await getWaterByDate(auth.user.id, date);
  return ok({ logId: info.lastId, totalMl, date }, 201);
}
