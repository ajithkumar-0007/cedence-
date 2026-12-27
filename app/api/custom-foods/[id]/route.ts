import { deleteCustomFood } from "@/lib/custom-foods";
import { fail, ok, requireUser, sameOrigin } from "@/lib/http";

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  if (!(await deleteCustomFood(auth.user.id, `custom:${id}`))) return fail("That food was not found.", 404);
  return ok({ deleted: true });
}
