import { getCurrentUser } from "@/lib/auth";
import { searchCustomFoods } from "@/lib/custom-foods";
import { searchFoods } from "@/lib/foods";
import { ok } from "@/lib/http";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").slice(0, 80);
  const user = await getCurrentUser();
  const custom = user ? await searchCustomFoods(user.id, q) : [];
  const foods = [...custom, ...searchFoods(q, 12)].map((f) => ({
    slug: f.slug,
    name: f.name,
    category: f.category,
    per100g: f.per100g,
    portions: f.portions,
  }));
  return ok({ foods });
}
