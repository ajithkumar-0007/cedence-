import { CustomFoodSchema, createCustomFood, listCustomFoods } from "@/lib/custom-foods";
import { fail, ok, readJson, requireUser, sameOrigin } from "@/lib/http";

export async function GET() {
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  return ok({ foods: await listCustomFoods(auth.user.id) });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;
  const body = await readJson(req);
  const parsed = CustomFoodSchema.safeParse(body ?? {});
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check your food details.");
  const result = await createCustomFood(auth.user.id, parsed.data);
  if ("error" in result) return fail(result.error);
  return ok({ food: result.food }, 201);
}
