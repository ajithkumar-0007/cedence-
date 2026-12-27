import { getDb } from "@/lib/db";
import { fail, ok, requireUser, sameOrigin } from "@/lib/http";

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;
  const logId = Number(id);
  if (!Number.isInteger(logId) || logId <= 0) return fail("Invalid water log id.");
  const db = await getDb();
  const info = await db.run("DELETE FROM water_logs WHERE id = ? AND user_id = ?", logId, auth.user.id);
  if (info.changes === 0) return fail("Water entry not found.", 404);
  return ok({ ok: true });
}
