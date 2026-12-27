import crypto from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { getDb } from "./db";

export const SESSION_COOKIE = "cadence_session";
const SESSION_DAYS = 30;

export type UserRow = {
  id: number;
  email: string;
  username: string;
  name: string;
  password_hash: string;
  age: number | null;
  sex: "female" | "male" | "unspecified" | null;
  height_cm: number | null;
  weight_kg: number | null;
  activity_level: "sedentary" | "light" | "moderate" | "active" | "very_active" | null;
  goal: "lose" | "maintain" | "gain" | null;
  rate_kg_per_week: number | null;
  macro_preset: string;
  protein_pct: number;
  carbs_pct: number;
  fat_pct: number;
  target_weight_kg: number | null;
  weekly_workout_target: number;
  water_target_ml: number;
  onboarded: number;
  discoverable: number;
  share_workouts: number;
  share_weight: number;
  share_leaderboard: number;
  created_at: string;
};

export type SessionUser = Omit<UserRow, "password_hash">;

export function stripPassword(row: UserRow): SessionUser {
  const { password_hash: _ignored, ...rest } = row;
  return rest;
}

const PBKDF2_ITERATIONS = 100_000;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.pbkdf2Sync(password, salt, PBKDF2_ITERATIONS, 64, "sha256").toString("hex");
  return `pbkdf2$${PBKDF2_ITERATIONS}$${salt}$${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  try {
    if (parts[0] === "pbkdf2" && parts.length === 4) {
      const [, iterations, salt, hash] = parts;
      const derived = crypto.pbkdf2Sync(password, salt, Number(iterations), 64, "sha256");
      const expected = Buffer.from(hash, "hex");
      return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
    }
    if (parts[0] === "scrypt" && parts.length === 3) {
      // Legacy local accounts only; never used for hashes created on Cloudflare.
      const [, salt, hash] = parts;
      const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
      const expected = Buffer.from(hash, "hex");
      return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
    }
    return false;
  } catch {
    return false;
  }
}

export function passwordProblem(password: string): string | null {
  if (password.length < 8) return "Use at least 8 characters.";
  if (password.length > 200) return "That password is too long.";
  return null;
}

function sessionId(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: number): Promise<void> {
  const db = await getDb();
  const token = crypto.randomBytes(32).toString("hex");
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  await db.run("DELETE FROM sessions WHERE expires_at < ?", now.toISOString());
  await db.run("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
    sessionId(token),
    userId,
    expires.toISOString(),
    now.toISOString()
  );
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "1" || process.env.CADENCE_RUNTIME === "cloudflare",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.run("DELETE FROM sessions WHERE id = ?", sessionId(token));
  }
  jar.delete(SESSION_COOKIE);
}

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const row = await db
    .get<UserRow>(
      `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id = ? AND s.expires_at > ?`,
      sessionId(token),
      new Date().toISOString()
    );
  return row ? stripPassword(row) : null;
});

export async function userCount(): Promise<number> {
  const db = await getDb();
  const row = await db.get<{ n: number }>("SELECT COUNT(*) AS n FROM users");
  return row?.n ?? 0;
}
