import { z } from "zod";
import { getDb } from "@/lib/db";
import { createSession, stripPassword, UserRow, verifyPassword } from "@/lib/auth";
import { clientKey, fail, ok, readJson, sameOrigin } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

const SigninSchema = z.object({
  identifier: z.string().trim().min(1, "Enter your email or username.").max(200),
  password: z.string().min(1, "Enter your password.").max(200),
});

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const limit = rateLimit(`signin:${clientKey(req)}`, 20, 15 * 60 * 1000);
  if (!limit.ok) return fail("Too many attempts. Try again shortly.", 429, { retryAfterSec: limit.retryAfterSec });
  const body = await readJson(req);
  if (!body) return fail("Invalid request body.");
  const parsed = SigninSchema.safeParse(body);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check your details.");
  const identifier = parsed.data.identifier.toLowerCase();
  const user = getDb()
    .prepare("SELECT * FROM users WHERE lower(email) = ? OR lower(username) = ?")
    .get(identifier, identifier) as UserRow | undefined;
  if (!user || !verifyPassword(parsed.data.password, user.password_hash)) {
    return fail("Email, username or password is incorrect.", 401);
  }
  await createSession(user.id);
  return ok({ user: stripPassword(user) });
}
