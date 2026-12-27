import { ok, requireUser } from "@/lib/http";
import { searchUsers } from "@/lib/social";

export async function GET(req: Request) {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const q = (new URL(req.url).searchParams.get("q") ?? "").slice(0, 40);
  return ok({ users: await searchUsers(auth.user.id, q) });
}
