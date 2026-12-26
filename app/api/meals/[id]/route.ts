import fs from "node:fs";
import path from "node:path";
import { getDb, uploadsDir } from "@/lib/db";
import { fail, ok, requireUser, sameOrigin } from "@/lib/http";

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;
  const mealId = Number(id);
  if (!Number.isInteger(mealId) || mealId <= 0) return fail("Invalid meal id.");
  const db = getDb();
  const meal = db.prepare("SELECT id, photo_path FROM meals WHERE id = ? AND user_id = ?").get(mealId, auth.user.id) as
    | { id: number; photo_path: string | null }
    | undefined;
  if (!meal) return fail("Meal not found.", 404);
  db.prepare("DELETE FROM meals WHERE id = ?").run(mealId);
  if (meal.photo_path) {
    const name = path.basename(meal.photo_path);
    if (/^[a-f0-9-]+\.(jpg|png|webp)$/.test(name)) {
      try {
        fs.unlinkSync(path.join(uploadsDir(), name));
      } catch {
        // already removed
      }
    }
  }
  return ok({ ok: true });
}
