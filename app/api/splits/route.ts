import { CustomSplitSchema, createCustomSplit, listCustomSplits } from "@/lib/custom-splits";
import { fail, ok, readJson, requireUser, sameOrigin } from "@/lib/http";

export async function GET() {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  return ok({ splits: await listCustomSplits(auth.user.id) });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const parsed = CustomSplitSchema.safeParse((await readJson(req)) ?? {});
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check your split details.");
  const result = await createCustomSplit(auth.user.id, parsed.data);
  if ("error" in result) return fail(result.error);
  return ok({ split: result.split }, 201);
}
