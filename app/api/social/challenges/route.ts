import { fail, ok, readJson, requireUser, sameOrigin } from "@/lib/http";
import { joinChallenge, leaveChallenge } from "@/lib/social";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const body = await readJson(req);
  const challengeId = Number(body?.challengeId);
  const action = String(body?.action ?? "");
  if (!Number.isInteger(challengeId) || challengeId <= 0) return fail("Invalid challenge.");
  if (action === "join") {
    const error = await joinChallenge(auth.user.id, challengeId);
    if (error) return fail(error);
    return ok({ ok: true, message: "You joined the challenge." });
  }
  if (action === "leave") {
    await leaveChallenge(auth.user.id, challengeId);
    return ok({ ok: true, message: "You left the challenge." });
  }
  return fail("Unknown action.");
}
