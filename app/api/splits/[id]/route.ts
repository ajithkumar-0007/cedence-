import { CustomSplitSchema, deleteCustomSplit, updateCustomSplit } from "@/lib/custom-splits";
import { fail, ok, readJson, requireUser, sameOrigin } from "@/lib/http";

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;
  if (!id.startsWith("custom-")) return fail("You can only edit splits you created.");
  const parsed = CustomSplitSchema.safeParse((await readJson(req)) ?? {});
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check your split details.");
  const result = await updateCustomSplit(auth.user.id, id, parsed.data);
  if ("error" in result) return fail(result.error, result.status);
  return ok({ split: result.split });
}

export async function DELETE(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const { id } = await ctx.params;
  if (!id.startsWith("custom-")) return fail("You can only delete splits you created.");
  if (!(await deleteCustomSplit(auth.user.id, id))) return fail("Custom split not found.", 404);
  return ok({ ok: true });
}
