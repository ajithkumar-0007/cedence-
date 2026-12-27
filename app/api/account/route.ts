import { z } from "zod";
import { getDb } from "@/lib/db";
import { destroySession, verifyPassword } from "@/lib/auth";
import { fail, ok, readJson, requireUser, sameOrigin } from "@/lib/http";
import { deleteMealPhoto } from "@/lib/images";

const Schema = z.object({ password: z.string().min(1, "Enter your password to confirm.").max(200) });

export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const body = await readJson(req);
  const parsed = Schema.safeParse(body ?? {});
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Enter your password to confirm.");
  const db = await getDb();
  const row = await db.get<{ password_hash: string }>("SELECT password_hash FROM users WHERE id = ?", auth.user.id);
  if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
    return fail("Password is incorrect.", 403);
  }
  const photos = (await db.all<{ photo_path: string }>(
    "SELECT photo_path FROM meals WHERE user_id = ? AND photo_path IS NOT NULL",
    auth.user.id
  )) as { photo_path: string }[];
  await db.run("DELETE FROM users WHERE id = ?", auth.user.id);
  for (const p of photos) {
    const name = p.photo_path.split("/").pop() ?? "";
    if (/^[a-f0-9-]+\.(jpg|png|webp)$/.test(name)) {
      await deleteMealPhoto(name);
    }
  }
  await destroySession();
  return ok({ ok: true, deleted: true });
}
