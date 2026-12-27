import { z } from "zod";
import { getDb } from "@/lib/db";
import { createSession, hashPassword, passwordProblem, stripPassword, UserRow } from "@/lib/auth";
import { clientKey, fail, ok, readJson, sameOrigin } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";

const SignupSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(60, "That name is too long."),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_]{3,20}$/, "Username must be 3–20 characters using letters, numbers or underscores."),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(200),
  password: z.string().min(1, "Enter a password.").max(200),
});

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const limit = rateLimit(`signup:${clientKey(req)}`, 12, 15 * 60 * 1000);
  if (!limit.ok) return fail("Too many attempts. Try again shortly.", 429, { retryAfterSec: limit.retryAfterSec });
  const body = await readJson(req);
  if (!body) return fail("Invalid request body.");
  const parsed = SignupSchema.safeParse(body);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the sign-up details.");
  const { name, username, email, password } = parsed.data;
  const pwProblem = passwordProblem(password);
  if (pwProblem) return fail(pwProblem);

  const db = await getDb();
  const existingEmail = await db.get<{ id: number }>("SELECT id FROM users WHERE lower(email) = ?", email.toLowerCase());
  if (existingEmail) return fail("An account with that email already exists. Sign in instead.", 409);
  const existingUsername = await db.get<{ id: number }>("SELECT id FROM users WHERE lower(username) = ?", username.toLowerCase());
  if (existingUsername) return fail("That username is taken. Pick another.", 409);

  const now = new Date().toISOString();
  const info = await db.run(
    "INSERT INTO users (email, username, name, password_hash, created_at) VALUES (?, ?, ?, ?, ?)",
    email.toLowerCase(),
    username,
    name,
    hashPassword(password),
    now
  );
  const user = await db.get<UserRow>("SELECT * FROM users WHERE id = ?", info.lastId);
  if (!user) return fail("Could not create your account. Try again.", 500);
  await createSession(user.id);
  return ok({ user: stripPassword(user) }, 201);
}
