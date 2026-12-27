import { getDb } from "@/lib/db";
import { fail, ok, requireUser, sameOrigin } from "@/lib/http";
import { deleteMealPhoto } from "@/lib/images";

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;
  const mealId = Number(id);
  if (!Number.isInteger(mealId) || mealId <= 0) return fail("Invalid meal id.");
  const db = await getDb();
  const meal = await db.get<{ id: number; photo_path: string | null }>(
    "SELECT id, photo_path FROM meals WHERE id = ? AND user_id = ?",
    mealId,
    auth.user.id
  );
  if (!meal) return fail("Meal not found.", 404);
  await db.run("DELETE FROM meals WHERE id = ?", mealId);
  if (meal.photo_path) {
    const name = meal.photo_path.split("/").pop() ?? "";
    if (/^[a-f0-9-]+\.(jpg|png|webp)$/.test(name)) {
      await deleteMealPhoto(name);
    }
  }
  return ok({ ok: true });
}
