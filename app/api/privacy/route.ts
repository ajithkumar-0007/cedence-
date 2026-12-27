import { z } from "zod";
import { getDb } from "@/lib/db";
import { fail, ok, readJson, requireUser, sameOrigin } from "@/lib/http";

const Schema = z.object({
  discoverable: z.boolean(),
  share_workouts: z.boolean(),
  share_weight: z.boolean(),
  share_leaderboard: z.boolean(),
});

export async function PUT(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const body = await readJson(req);
  const parsed = Schema.safeParse(body ?? {});
  if (!parsed.success) return fail("Privacy settings must be on or off.");
  const d = parsed.data;
  const db = await getDb();
  await db.run(
    "UPDATE users SET discoverable = ?, share_workouts = ?, share_weight = ?, share_leaderboard = ? WHERE id = ?",
    d.discoverable ? 1 : 0,
    d.share_workouts ? 1 : 0,
    d.share_weight ? 1 : 0,
    d.share_leaderboard ? 1 : 0,
    auth.user.id
  );
  return ok({ ok: true });
}
