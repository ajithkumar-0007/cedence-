import { destroySession } from "@/lib/auth";
import { fail, ok, sameOrigin } from "@/lib/http";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  await destroySession();
  return ok({ ok: true });
}
