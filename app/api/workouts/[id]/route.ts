import { getDb } from "@/lib/db";
import { fail, ok, requireUser, sameOrigin } from "@/lib/http";

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;
  const workoutId = Number(id);
  if (!Number.isInteger(workoutId) || workoutId <= 0) return fail("Invalid workout id.");
  const db = await getDb();
  const info = await db.run("DELETE FROM workouts WHERE id = ? AND user_id = ?", workoutId, auth.user.id);
  if (info.changes === 0) return fail("Workout not found.", 404);
  return ok({ ok: true });
}
