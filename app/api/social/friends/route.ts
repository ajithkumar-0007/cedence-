import { getDb } from "@/lib/db";
import { fail, ok, readJson, requireUser, sameOrigin } from "@/lib/http";
import { getRelation } from "@/lib/social";

type PairRow = { id: number; requester_id: number; addressee_id: number; status: string };

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const body = await readJson(req);
  if (!body) return fail("Invalid request body.");
  const me = auth.user.id;
  const action = String(body.action ?? "");
  const db = await getDb();

  if (action === "request") {
    let target: { id: number; discoverable: number } | undefined;
    if (body.username) {
      target = await db.get<{ id: number; discoverable: number }>("SELECT id, discoverable FROM users WHERE lower(username) = ?", String(body.username).toLowerCase());
    } else if (body.userId != null) {
      target = await db.get<{ id: number; discoverable: number }>("SELECT id, discoverable FROM users WHERE id = ?", Number(body.userId));
    }
    if (!target || !target.discoverable) return fail("That person could not be found. They may have turned off discovery.", 404);
    if (target.id === me) return fail("You cannot add yourself.");
    const rel = await getRelation(me, target.id);
    if (rel?.status === "accepted") return ok({ ok: true, message: "You are already friends." });
    if (rel?.status === "pending" && rel.requester_id === me) return ok({ ok: true, message: "Request already sent." });
    if (rel?.status === "pending" && rel.addressee_id === me) {
      await db.run("UPDATE friendships SET status = 'accepted', responded_at = ? WHERE id = ?", new Date().toISOString(), rel.id);
      return ok({ ok: true, message: "They had already requested you — you are now friends." });
    }
    await db.run("INSERT INTO friendships (requester_id, addressee_id, status, created_at) VALUES (?, ?, 'pending', ?)", me, target.id, new Date().toISOString());
    return ok({ ok: true, message: "Friend request sent." });
  }

  if (action === "accept" || action === "decline") {
    const requestId = Number(body.requestId);
    if (!Number.isInteger(requestId)) return fail("Invalid request.");
    const row = await db.get<PairRow>("SELECT * FROM friendships WHERE id = ? AND addressee_id = ? AND status = 'pending'", requestId, me);
    if (!row) return fail("That request is no longer available.", 404);
    if (action === "accept") {
      await db.run("UPDATE friendships SET status = 'accepted', responded_at = ? WHERE id = ?", new Date().toISOString(), requestId);
      return ok({ ok: true, message: "Friend request accepted." });
    }
    await db.run("DELETE FROM friendships WHERE id = ?", requestId);
    return ok({ ok: true, message: "Request declined." });
  }

  if (action === "cancel") {
    const requestId = Number(body.requestId);
    const row = await db.get<PairRow>("SELECT * FROM friendships WHERE id = ? AND requester_id = ? AND status = 'pending'", requestId, me);
    if (!row) return fail("That request is no longer available.", 404);
    await db.run("DELETE FROM friendships WHERE id = ?", requestId);
    return ok({ ok: true, message: "Request cancelled." });
  }

  if (action === "remove") {
    const userId = Number(body.userId);
    if (!Number.isInteger(userId)) return fail("Invalid user.");
    await db.run(
      "DELETE FROM friendships WHERE status = 'accepted' AND ((requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?))",
      me,
      userId,
      userId,
      me
    );
    return ok({ ok: true, message: "Friend removed." });
  }

  return fail("Unknown action.");
}
