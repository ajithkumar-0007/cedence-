import { analyzeMealImage, visionConfigured, visionModel } from "@/lib/vision";
import { fail, ok, readJson, requireUser, sameOrigin } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { decodeImageDataUrl } from "@/lib/images";
import { defaultPortion, matchFoodName, nutritionForFood, searchFoods } from "@/lib/foods";
import { cookingAdjustment } from "@/lib/health";

function slimFood(food: ReturnType<typeof matchFoodName>) {
  if (!food) return null;
  const portion = defaultPortion(food);
  return {
    slug: food.slug,
    name: food.name,
    per100g: food.per100g,
    portions: food.portions,
    defaultPortion: portion,
  };
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("Request blocked: origin mismatch.", 403);
  const auth = await requireUser();
  if ("response" in auth) return auth.response;

  if (!visionConfigured()) {
    return ok({
      aiAvailable: false,
      reason:
        "Photo recognition is not available on this server yet. You can still attach the photo and pick foods below.",
    });
  }

  const limit = rateLimit(`vision:${auth.user.id}`, 12, 60_000);
  if (!limit.ok) return fail("Too many photo analyses in a minute. Wait a moment and try again.", 429, { retryAfterSec: limit.retryAfterSec });

  const body = await readJson(req);
  const imageDataUrl = typeof body?.imageDataUrl === "string" ? body.imageDataUrl : "";
  if (!imageDataUrl) return fail("Add a meal photo first.");
  const decoded = decodeImageDataUrl(imageDataUrl);
  if ("error" in decoded) return fail(decoded.error);

  const result = await analyzeMealImage(imageDataUrl);
  if (!result.ok) return ok({ aiAvailable: true, error: result.error });

  const items = result.result.items.map((it) => {
    const grams = Math.min(4000, Math.max(1, Math.round(it.grams)));
    const food = matchFoodName(it.food);
    const nutrition = food ? nutritionForFood(food, grams) : null;
    return {
      label: it.food,
      grams,
      portion: it.portion,
      confidence: it.confidence,
      match: slimFood(food)
        ? {
            ...slimFood(food)!,
            nutrition,
          }
        : null,
      suggestions: searchFoods(it.food, 4).map((f) => slimFood(f)),
    };
  });

  const adj = cookingAdjustment("none");
  return ok({
    aiAvailable: true,
    model: result.model ?? visionModel(),
    dishName: result.result.dishName,
    notes: result.result.notes,
    items,
    oilHint: adj,
  });
}
