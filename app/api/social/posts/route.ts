import { z } from "zod";
import { getDb } from "@/lib/db";
import { fail, ok, readJson, requireUser, sameOrigin } from "@/lib/http";

const Schema = z.object({ content: z.string().trim().min(1, "Write something to share.").max(280, "Keep it to 280 characters.") });

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const parsed = Schema.safeParse((await readJson(req)) ?? {});
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check your post.");
  const info = getDb()
    .prepare("INSERT INTO posts (user_id, content, created_at) VALUES (?, ?, ?)")
    .run(auth.user.id, parsed.data.content, new Date().toISOString());
  return ok({ ok: true, id: Number(info.lastInsertRowid) }, 201);
}
