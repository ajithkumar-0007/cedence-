import fs from "node:fs";
import path from "node:path";
import { Macros, scaleMacrosForGrams } from "./health";

export type FoodPortion = { label: string; grams: number };

export type Food = {
  slug: string;
  name: string;
  category: string;
  cuisine?: string;
  source?: string;
  fdcId: number | null;
  per100g: {
    kcal: number;
    protein: number | null;
    carbs: number | null;
    fat: number | null;
    fiber: number | null;
    sugars: number | null;
    saturatedFat: number | null;
    sodiumMg: number | null;
  };
  portions: FoodPortion[];
};

export const FOOD_CATEGORY_LABELS: Record<string, string> = {
  "alcoholic-drinks": "Alcoholic drinks",
  beverages: "Beverages",
  "bread-bakery": "Bread & bakery",
  "breakfast-cereals": "Breakfast cereals",
  cheese: "Cheese",
  "condiments-sauces": "Condiments & sauces",
  "eggs-dairy": "Eggs & dairy",
  "fats-oils": "Fats & oils",
  "fish-seafood": "Fish & seafood",
  fruits: "Fruits",
  "grains-pasta": "Grains & pasta",
  "herbs-spices": "Herbs & spices",
  "legumes-soy": "Legumes & soy",
  "meat-poultry": "Meat & poultry",
  "mixed-dishes": "Mixed dishes",
  "nuts-seeds": "Nuts & seeds",
  snacks: "Snacks",
  "sweets-desserts": "Sweets & desserts",
  vegetables: "Vegetables",
};

let cache: Food[] | null = null;

export function getFoods(): Food[] {
  if (!cache) {
    const usdaFile = path.join(process.cwd(), "content", "foods.json");
    const indiaFile = path.join(process.cwd(), "content", "foods-india.json");
    const usda = JSON.parse(fs.readFileSync(usdaFile, "utf8")) as Food[];
    const india = fs.existsSync(indiaFile) ? (JSON.parse(fs.readFileSync(indiaFile, "utf8")) as Food[]) : [];
    cache = [...india, ...usda];
  }
  return cache;
}

export function getFood(slug: string): Food | undefined {
  return getFoods().find((f) => f.slug === slug);
}

const STOP_WORDS = new Set(["and", "with", "the", "a", "an", "of", "or", "in", "style", "fresh", "raw"]);
const SYNONYMS: Record<string, string> = {
  egg: "egg",
  eggs: "egg",
  soda: "cola",
  coke: "cola",
  fries: "potato",
  chips: "potato",
  bread: "bread",
  toast: "bread",
  rice: "rice",
  chicken: "chicken",
  beef: "beef",
  pork: "pork",
  salmon: "salmon",
  tuna: "tuna",
  apple: "apple",
  banana: "banana",
  orange: "orange",
  milk: "milk",
  cheese: "cheese",
  pasta: "pasta",
  spaghetti: "spaghetti",
  oatmeal: "oats",
  oats: "oats",
  avocado: "avocado",
  salad: "salad",
  soup: "soup",
  pizza: "pizza",
  burger: "hamburger",
  beans: "beans",
  lentils: "lentils",
  tofu: "tofu",
  potato: "potato",
  tomato: "tomato",
  broccoli: "broccoli",
  spinach: "spinach",
  almond: "almond",
  almonds: "almond",
  peanut: "peanut",
  butter: "butter",
  coffee: "coffee",
  tea: "tea",
  juice: "juice",
  daal: "dal",
  dhal: "dal",
  roti: "roti",
  rotis: "roti",
  chapati: "roti",
  chapathi: "roti",
  phulka: "roti",
  parantha: "paratha",
  paranthas: "paratha",
  parathas: "paratha",
  dahi: "curd",
  yogurt: "curd",
  yoghurt: "curd",
  paneer: "paneer",
  idly: "idli",
  dosai: "dosa",
  vada: "vada",
  vadas: "vada",
  katori: "bowl",
  bowl: "bowl",
  plate: "plate",
  sabzi: "sabzi",
  subzi: "sabzi",
  bhaji: "bhaji",
  poha: "poha",
  pohe: "poha",
  upma: "upma",
  cheela: "chilla",
  mattar: "matar",
  biriyani: "biryani",
  pulav: "pulao",
  pulaav: "pulao",
  samosa: "samosa",
  samose: "samosa",
  namkeen: "namkeen",
  pakoda: "pakora",
  pakoras: "pakora",
  bhujia: "bhujia",
  ladoo: "ladoo",
  laddu: "ladoo",
  halwa: "halwa",
  mithai: "mithai",
  basmati: "basmati",
  ghee: "ghee",
  makkhan: "butter",
  malai: "cream",
};

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(text: string): string[] {
  return normalize(text)
    .split(" ")
    .map((t) => SYNONYMS[t] ?? t)
    .map((t) => (t.length > 4 && t.endsWith("es") && t !== "eggs" ? t.slice(0, -2) : t))
    .map((t) => (t.length > 3 && t.endsWith("s") && !t.endsWith("ss") ? t.slice(0, -1) : t))
    .filter((t) => t.length > 0 && !STOP_WORDS.has(t));
}

export function searchFoods(query: string, limit = 15): Food[] {
  const foods = getFoods();
  const q = normalize(query);
  if (!q) return [];
  const qTokens = tokens(query);
  if (!qTokens.length) return [];
  const scored: { food: Food; score: number }[] = [];
  for (const food of foods) {
    const name = normalize(food.name);
    const nameTokens = tokens(food.name);
    let score = 0;
    if (name === q) score += 200;
    else if (name.startsWith(q)) score += 100;
    else if (name.includes(q)) score += 70;
    let matched = 0;
    for (const qt of qTokens) {
      if (nameTokens.includes(qt)) {
        matched++;
        score += 20;
      } else if (nameTokens.some((nt) => nt.startsWith(qt) || (qt.length > 4 && nt.includes(qt)))) {
        matched++;
        score += 12;
      } else if (SYNONYMS[qt] && nameTokens.includes(SYNONYMS[qt])) {
        matched++;
        score += 10;
      }
    }
    if (matched === 0) continue;
    if (matched === qTokens.length) score += 30;
    else score -= (qTokens.length - matched) * 8;
    // Prefer everyday plain entries when scores tie.
    if (food.name.includes("(Raw)")) score -= 6;
    // Prefer Indian dishes among equally good matches (most users are in India).
    if (food.cuisine === "indian") score += 4;
    if (score > 0) scored.push({ food, score });
  }
  scored.sort((a, b) => b.score - a.score || a.food.name.length - b.food.name.length || a.food.name.localeCompare(b.food.name));
  return scored.slice(0, limit).map((s) => s.food);
}

export function matchFoodName(name: string): Food | null {
  const results = searchFoods(name, 1);
  return results[0] ?? null;
}

export function foodsForDishLabel(label: string): Food[] {
  const q = normalize(label);
  if (!q) return [];
  const exact = getFoods().find((f) => normalize(f.name) === q);
  if (exact) return [exact];
  const words = q.split(" ").filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  if (words.length > 1) {
    const perWord = words.map((w) => matchFoodName(w));
    if (perWord.every((f): f is Food => Boolean(f))) {
      const bySlug = new Map<string, Food>();
      for (const f of perWord) bySlug.set(f.slug, f);
      if (bySlug.size > 1) return [...bySlug.values()];
    }
  }
  const best = matchFoodName(label);
  return best ? [best] : [];
}

export function nutritionForFood(food: Food, grams: number): Macros {
  return roundMacros(scaleMacrosForGrams(food.per100g, Math.max(0, grams)));
}

function roundMacros(m: Macros): Macros {
  return {
    kcal: Math.round(m.kcal),
    protein: Math.round(m.protein * 10) / 10,
    carbs: Math.round(m.carbs * 10) / 10,
    fat: Math.round(m.fat * 10) / 10,
    fiber: Math.round(m.fiber * 10) / 10,
  };
}

const PREFERRED_PORTION =
  /^(1|one)\s+(large|medium|small|piece|slice|serving|container|cup|tbsp|tablespoon|bar|fillet|breast|egg|roll|pita|bagel|muffin|banana|apple|orange|biscuit|cookie|taco|burrito|sandwich|burger|bowl|plate)/i;

export function defaultPortion(food: Food): FoodPortion {
  if (!food.portions.length) return { label: "100 g", grams: 100 };
  const preferred = food.portions.find((p) => PREFERRED_PORTION.test(p.label));
  if (preferred) return preferred;
  const cup = food.portions.find((p) => /^1 cup/i.test(p.label));
  if (cup) return cup;
  return food.portions[0];
}

export const MAX_FOOD_GRAMS = 5000;
