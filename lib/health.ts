export type Sex = "female" | "male" | "unspecified";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very_active";
export type Goal = "lose" | "maintain" | "gain";
export type Intensity = "light" | "moderate" | "vigorous";

export const ACTIVITY_LEVELS: { value: ActivityLevel; label: string; factor: number; description: string }[] = [
  { value: "sedentary", label: "Sedentary", factor: 1.2, description: "Desk job, little planned exercise" },
  { value: "light", label: "Lightly active", factor: 1.375, description: "Light exercise 1–3 days a week" },
  { value: "moderate", label: "Moderately active", factor: 1.55, description: "Moderate exercise 3–5 days a week" },
  { value: "active", label: "Very active", factor: 1.725, description: "Hard exercise 6–7 days a week" },
  { value: "very_active", label: "Athlete", factor: 1.9, description: "Physical job or twice-daily training" },
];

export const GOALS: { value: Goal; label: string; description: string }[] = [
  { value: "lose", label: "Lose fat", description: "A steady calorie deficit" },
  { value: "maintain", label: "Maintain", description: "Eat around your maintenance needs" },
  { value: "gain", label: "Gain muscle", description: "A controlled calorie surplus" },
];

export const RATE_OPTIONS: Record<Goal, number[]> = {
  lose: [0.25, 0.5, 0.75, 1],
  maintain: [0],
  gain: [0.25, 0.5],
};

export const MACRO_PRESETS = [
  { id: "balanced", label: "Balanced", protein: 30, carbs: 40, fat: 30, note: "A steady all-round split" },
  { id: "high-protein", label: "High protein", protein: 35, carbs: 35, fat: 30, note: "Extra protein for muscle repair and fullness" },
  { id: "endurance", label: "Endurance", protein: 25, carbs: 55, fat: 20, note: "More carbs to fuel long or frequent sessions" },
  { id: "low-carb", label: "Lower carb", protein: 35, carbs: 25, fat: 40, note: "Fewer carbs, more fat and protein" },
] as const;

export type MacroPresetId = (typeof MACRO_PRESETS)[number]["id"] | "custom";

export const INTENSITY_FACTORS: Record<Intensity, { factor: number; label: string; description: string }> = {
  light: { factor: 0.8, label: "Light", description: "Easy pace, could hold a conversation" },
  moderate: { factor: 1.0, label: "Moderate", description: "Steady effort, breathing harder" },
  vigorous: { factor: 1.25, label: "Vigorous", description: "Hard effort, short sentences only" },
};

export const COOKING_METHODS = [
  { id: "none", label: "No added fat", oilG: 0, note: "No extra oil counted" },
  { id: "steamed", label: "Steamed or boiled", oilG: 0, note: "No extra oil counted" },
  { id: "grilled", label: "Grilled", oilG: 2, note: "Light brush of oil" },
  { id: "baked", label: "Baked or roasted", oilG: 4, note: "Light oil for the tray" },
  { id: "stir-fried", label: "Stir-fried", oilG: 8, note: "Oil in the wok" },
  { id: "pan-fried", label: "Pan-fried", oilG: 7, note: "Oil in the pan" },
  { id: "deep-fried", label: "Deep-fried", oilG: 15, note: "Oil absorbed during frying" },
] as const;

export type CookingMethodId = (typeof COOKING_METHODS)[number]["id"];

const KCAL_PER_KG = 7700;
const OIL_KCAL_PER_G = 9;

export function roundTo10(n: number): number {
  return Math.round(n / 10) * 10;
}

export function calcBMR(input: { weightKg: number; heightCm: number; age: number; sex: Sex }): number {
  const base = 10 * input.weightKg + 6.25 * input.heightCm - 5 * input.age;
  if (input.sex === "male") return base + 5;
  if (input.sex === "female") return base - 161;
  // Midpoint of the two Mifflin-St Jeor sex constants when someone prefers not to say.
  return base - 78;
}

export function activityFactor(activity: ActivityLevel): number {
  return ACTIVITY_LEVELS.find((a) => a.value === activity)?.factor ?? 1.55;
}

export function calcCaloriePlan(input: {
  weightKg: number;
  heightCm: number;
  age: number;
  sex: Sex;
  activity: ActivityLevel;
  goal: Goal;
  rateKgPerWeek: number;
}): {
  bmr: number;
  tdee: number;
  targetKcal: number;
  adjustmentKcal: number;
  floored: boolean;
  notes: string[];
} {
  const notes: string[] = [];
  const bmr = calcBMR(input);
  const tdee = bmr * activityFactor(input.activity);
  const rate = Math.max(0, input.rateKgPerWeek);
  let adjustment = 0;
  let floored = false;

  if (input.goal === "lose") {
    const wanted = (rate * KCAL_PER_KG) / 7;
    const maxDeficit = tdee * 0.25;
    adjustment = -Math.min(wanted, maxDeficit);
    if (wanted > maxDeficit) {
      notes.push("Your deficit was capped at 25% of maintenance to keep it sustainable.");
    }
  } else if (input.goal === "gain") {
    const wanted = (rate * KCAL_PER_KG) / 7;
    const maxSurplus = tdee * 0.15;
    adjustment = Math.min(wanted, maxSurplus);
    if (wanted > maxSurplus) {
      notes.push("Your surplus was capped at 15% of maintenance to limit fat gain.");
    }
  }

  let target = tdee + adjustment;
  const floor = input.sex === "female" ? 1200 : input.sex === "male" ? 1500 : 1350;
  if (target < floor) {
    target = floor;
    floored = true;
    notes.push(`Your target was raised to the ${floor} kcal floor. Consider a slower rate of loss or a check-in with a health professional.`);
  }
  target = roundTo10(target);
  const finalAdjustment = Math.round(target - roundTo10(tdee));
  if (input.sex === "unspecified") {
    notes.push("Sex was set to “prefer not to say”, so BMR uses the midpoint of the female and male constants.");
  }
  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    targetKcal: target,
    adjustmentKcal: finalAdjustment,
    floored,
    notes,
  };
}

export function macroTargets(kcal: number, split: { protein: number; carbs: number; fat: number }): {
  protein: number;
  carbs: number;
  fat: number;
} {
  return {
    protein: Math.round((kcal * split.protein) / 100 / 4),
    carbs: Math.round((kcal * split.carbs) / 100 / 4),
    fat: Math.round((kcal * split.fat) / 100 / 9),
  };
}

export function defaultWaterTargetMl(weightKg: number): number {
  return Math.max(1500, Math.round((weightKg * 35) / 250) * 250);
}

export function estimateBurn(met: number, weightKg: number, minutes: number, intensity: Intensity = "moderate"): number {
  const factor = INTENSITY_FACTORS[intensity]?.factor ?? 1;
  const kcal = (met * factor * 3.5 * weightKg) / 200 * minutes;
  return Math.max(0, Math.round(kcal));
}

// Keytel et al. (2005) heart-rate energy expenditure, in kcal per minute.
export function burnFromHeartRate(avgHr: number, weightKg: number, age: number, sex: Sex): number {
  const hr = Math.min(220, Math.max(60, avgHr));
  if (sex === "female") {
    return Math.max(0, (-20.4022 + 0.4472 * hr - 0.1263 * weightKg + 0.074 * age) / 4.184);
  }
  const male = (-55.0969 + 0.6309 * hr + 0.1988 * weightKg + 0.2017 * age) / 4.184;
  if (sex === "male") return Math.max(0, male);
  const female = (-20.4022 + 0.4472 * hr - 0.1263 * weightKg + 0.074 * age) / 4.184;
  return Math.max(0, (male + female) / 2);
}

export function heartRateZone(bpm: number, age: number): { name: string; number: number } {
  const max = Math.max(120, 220 - age);
  const pct = bpm / max;
  if (pct < 0.6) return { name: "Rest / very light", number: 0 };
  if (pct < 0.7) return { name: "Zone 2 · easy", number: 2 };
  if (pct < 0.8) return { name: "Zone 3 · aerobic", number: 3 };
  if (pct < 0.9) return { name: "Zone 4 · threshold", number: 4 };
  return { name: "Zone 5 · max effort", number: 5 };
}

export function bmi(weightKg: number, heightCm: number): { value: number; label: string } {
  const h = heightCm / 100;
  const value = weightKg / (h * h);
  const rounded = Math.round(value * 10) / 10;
  let label = "Healthy range";
  if (rounded < 18.5) label = "Underweight range";
  else if (rounded >= 30) label = "Obesity range";
  else if (rounded >= 25) label = "Overweight range";
  return { value: rounded, label };
}

export type Macros = {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export function roundMacros(m: Macros): Macros {
  return {
    kcal: Math.round(m.kcal),
    protein: Math.round(m.protein * 10) / 10,
    carbs: Math.round(m.carbs * 10) / 10,
    fat: Math.round(m.fat * 10) / 10,
    fiber: Math.round(m.fiber * 10) / 10,
  };
}

export function emptyMacros(): Macros {
  return { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
}

export function addMacros(a: Macros, b: Macros): Macros {
  return {
    kcal: a.kcal + b.kcal,
    protein: a.protein + b.protein,
    carbs: a.carbs + b.carbs,
    fat: a.fat + b.fat,
    fiber: a.fiber + b.fiber,
  };
}

export function cookingAdjustment(methodId: string): { oilG: number; kcal: number; fat: number; label: string; note: string; id: string } {
  const m = COOKING_METHODS.find((x) => x.id === methodId) ?? COOKING_METHODS[0];
  return {
    id: m.id,
    label: m.label,
    note: m.note,
    oilG: m.oilG,
    kcal: m.oilG * OIL_KCAL_PER_G,
    fat: m.oilG,
  };
}

export function scaleMacrosForGrams(per100g: { kcal: number; protein: number | null; carbs: number | null; fat: number | null; fiber: number | null }, grams: number): Macros {
  const f = grams / 100;
  return {
    kcal: (per100g.kcal ?? 0) * f,
    protein: (per100g.protein ?? 0) * f,
    carbs: (per100g.carbs ?? 0) * f,
    fat: (per100g.fat ?? 0) * f,
    fiber: (per100g.fiber ?? 0) * f,
  };
}
