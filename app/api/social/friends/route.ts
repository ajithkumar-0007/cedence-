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
  const db = getDb();

  if (action === "request") {
    let target: { id: number; discoverable: number } | undefined;
    if (body.username) {
      target = db.prepare("SELECT id, discoverable FROM users WHERE lower(username) = ?").get(String(body.username).toLowerCase()) as typeof target;
    } else if (body.userId != null) {
      target = db.prepare("SELECT id, discoverable FROM users WHERE id = ?").get(Number(body.userId)) as typeof target;
    }
    if (!target || !target.discoverable) return fail("That person could not be found. They may have turned off discovery.", 404);
    if (target.id === me) return fail("You cannot add yourself.");
    const rel = getRelation(me, target.id) as PairRow | null;
    if (rel?.status === "accepted") return ok({ ok: true, message: "You are already friends." });
    if (rel?.status === "pending" && rel.requester_id === me) return ok({ ok: true, message: "Request already sent." });
    if (rel?.status === "pending" && rel.addressee_id === me) {
      db.prepare("UPDATE friendships SET status = 'accepted', responded_at = ? WHERE id = ?").run(new Date().toISOString(), rel.id);
      return ok({ ok: true, message: "They had already requested you — you are now friends." });
    }
    db.prepare("INSERT INTO friendships (requester_id, addressee_id, status, created_at) VALUES (?, ?, 'pending', ?)").run(me, target.id, new Date().toISOString());
    return ok({ ok: true, message: "Friend request sent." });
  }

  if (action === "accept" || action === "decline") {
    const requestId = Number(body.requestId);
    if (!Number.isInteger(requestId)) return fail("Invalid request.");
    const row = db.prepare("SELECT * FROM friendships WHERE id = ? AND addressee_id = ? AND status = 'pending'").get(requestId, me) as PairRow | undefined;
    if (!row) return fail("That request is no longer available.", 404);
    if (action === "accept") {
      db.prepare("UPDATE friendships SET status = 'accepted', responded_at = ? WHERE id = ?").run(new Date().toISOString(), requestId);
      return ok({ ok: true, message: "Friend request accepted." });
    }
    db.prepare("DELETE FROM friendships WHERE id = ?").run(requestId);
    return ok({ ok: true, message: "Request declined." });
  }

  if (action === "cancel") {
    const requestId = Number(body.requestId);
    const row = db.prepare("SELECT * FROM friendships WHERE id = ? AND requester_id = ? AND status = 'pending'").get(requestId, me) as PairRow | undefined;
    if (!row) return fail("That request is no longer available.", 404);
    db.prepare("DELETE FROM friendships WHERE id = ?").run(requestId);
    return ok({ ok: true, message: "Request cancelled." });
  }

  if (action === "remove") {
    const userId = Number(body.userId);
    if (!Number.isInteger(userId)) return fail("Invalid user.");
    db.prepare(
      "DELETE FROM friendships WHERE status = 'accepted' AND ((requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?))"
    ).run(me, userId, userId, me);
    return ok({ ok: true, message: "Friend removed." });
  }

  return fail("Unknown action.");
}
