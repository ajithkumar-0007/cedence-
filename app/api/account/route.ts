import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { getDb, uploadsDir } from "@/lib/db";
import { destroySession, verifyPassword } from "@/lib/auth";
import { fail, ok, readJson, requireUser, sameOrigin } from "@/lib/http";

const Schema = z.object({ password: z.string().min(1, "Enter your password to confirm.").max(200) });

export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const body = await readJson(req);
  const parsed = Schema.safeParse(body ?? {});
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Enter your password to confirm.");
  const db = getDb();
  const row = db.prepare("SELECT password_hash FROM users WHERE id = ?").get(auth.user.id) as { password_hash: string } | undefined;
  if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
    return fail("Password is incorrect.", 403);
  }
  const photos = db.prepare("SELECT photo_path FROM meals WHERE user_id = ? AND photo_path IS NOT NULL").all(auth.user.id) as { photo_path: string }[];
  db.prepare("DELETE FROM users WHERE id = ?").run(auth.user.id);
  const dir = uploadsDir();
  for (const p of photos) {
    const name = path.basename(p.photo_path);
    if (/^[a-f0-9-]+\.(jpg|png|webp)$/.test(name)) {
      try {
        fs.unlinkSync(path.join(dir, name));
      } catch {
        // File already gone.
      }
    }
  }
  await destroySession();
  return ok({ ok: true, deleted: true });
}
