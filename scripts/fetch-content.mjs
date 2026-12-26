// Rebuilds content/exercises.json, content/foods.json and public/exercises/* images
// from two public-domain sources:
//   - yuhonas/free-exercise-db (Unlicense)
//   - DavidArthur2/food-nutrition-dataset (CC0, USDA FoodData Central values)
import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const EX_DB_URL = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json";
const EX_IMG_BASE = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises";
const FOOD_DB_URL = "https://raw.githubusercontent.com/DavidArthur2/food-nutrition-dataset/main/foods.json";

const SELECTED = [
  // Strength
  "Barbell Bench Press - Medium Grip",
  "Dumbbell Bench Press",
  "Close-Grip Barbell Bench Press",
  "Dumbbell Flyes",
  "Pushups",
  "Push-Ups With Feet Elevated",
  "Chin-Up",
  "Pullups",
  "Wide-Grip Lat Pulldown",
  "Bent Over Barbell Row",
  "Seated Cable Rows",
  "Face Pull",
  "Reverse Flyes",
  "Barbell Shoulder Press",
  "Dumbbell Shoulder Press",
  "Arnold Dumbbell Press",
  "Side Lateral Raise",
  "Front Dumbbell Raise",
  "Barbell Deadlift",
  "Romanian Deadlift",
  "Barbell Full Squat",
  "Bodyweight Squat",
  "Goblet Squat",
  "Leg Press",
  "Leg Extensions",
  "Lying Leg Curls",
  "Dumbbell Lunges",
  "Bodyweight Walking Lunge",
  "Split Squat with Dumbbells",
  "Standing Calf Raises",
  "Barbell Hip Thrust",
  "Butt Lift (Bridge)",
  "Dips - Triceps Version",
  "Bench Dips",
  "Triceps Pushdown - Rope Attachment",
  "Cable Rope Overhead Triceps Extension",
  "Tricep Dumbbell Kickback",
  "Barbell Curl",
  "Dumbbell Bicep Curl",
  "Hammer Curls",
  "Preacher Curl",
  "Plank",
  "Crunches",
  "Hanging Leg Raise",
  "Reverse Crunch",
  "Russian Twist",
  "Air Bike",
  "Dead Bug",
  "Hyperextensions (Back Extensions)",
  "Barbell Shrug",
  "Good Morning",
  "Clean and Press",
  "One-Arm Kettlebell Swings",
  // Cardio & conditioning
  "Running, Outdoor",
  "Running, Treadmill",
  "Walking, Outdoor",
  "Walking, Treadmill",
  "Jogging, Treadmill",
  "Bicycling",
  "Bicycling, Stationary",
  "Rowing, Stationary",
  "Elliptical Trainer",
  "Stairmaster",
  "Jumping Jacks",
  "Rope Jumping",
  "High Knees",
  "Butt Kicks",
  "Burpees",
  "Mountain Climbers",
  "Box Jump (Multiple Response)",
  "Hiking",
  "Swimming, Freestyle",
  "Shadow Boxing",
  "Skating",
  "Sprints",
  "Shuttle Runs",
  "Fan Bike",
  "Plyo Push-up",
  "Lateral Bound",
  // Flexibility
  "Hamstring Stretch",
  "Seated Floor Hamstring Stretch",
  "Seated Hamstring",
  "Standing Hamstring and Calf Stretch",
  "Quad Stretch",
  "Kneeling Hip Flexor",
  "Standing Hip Flexors",
  "Standing Elevated Quad Stretch",
  "Standing Hip Circles",
  "Knee Circles",
  "Ankle Circles",
  "Shoulder Circles",
  "Arm Circles",
  "Chest And Front Of Shoulder Stretch",
  "Upper Back Stretch",
  "Round The World Shoulder Stretch",
  "Child's Pose",
  "Cat Stretch",
  "Seated Spinal Twist",
  "Torso Rotation",
  "Adductor/Groin",
  "Side Neck Stretch",
  "Chin To Chest Stretch",
  "Triceps Stretch",
  "Wrist Circles",
  "Calf Stretch Hands Against Wall",
  "IT Band and Glute Stretch",
];

const MET_BY_NAME = {
  "Walking, Outdoor": 3.5,
  "Walking, Treadmill": 3.5,
  Hiking: 5.3,
  "Jogging, Treadmill": 7.0,
  "Running, Outdoor": 9.0,
  "Running, Treadmill": 8.3,
  Sprints: 11,
  "Shuttle Runs": 11,
  Bicycling: 7.5,
  "Bicycling, Stationary": 7.0,
  "Fan Bike": 8.0,
  "Elliptical Trainer": 5.0,
  Stairmaster: 6.0,
  "Rowing, Stationary": 7.0,
  "Swimming, Freestyle": 8.3,
  "Rope Jumping": 11.8,
  "Jumping Jacks": 8.0,
  "High Knees": 8.0,
  "Butt Kicks": 8.0,
  Burpees: 8.0,
  "Mountain Climbers": 8.0,
  "Box Jump (Multiple Response)": 8.0,
  "Plyo Push-up": 8.0,
  "Lateral Bound": 8.0,
  "Shadow Boxing": 7.8,
  Skating: 7.0,
};

const EQUIPMENT_LABELS = {
  "body only": "Bodyweight",
  other: "Other",
  machine: "Machine",
  barbell: "Barbell",
  dumbbell: "Dumbbell",
  cable: "Cable",
  "exercise ball": "Exercise ball",
  "e-z curl bar": "EZ curl bar",
  "medicine ball": "Medicine ball",
  kettlebell: "Kettlebell",
  bands: "Resistance bands",
  "foam roll": "Foam roller",
  none: "None",
};

const LEVEL_LABELS = { beginner: "Beginner", intermediate: "Intermediate", expert: "Advanced" };

function appCategory(raw) {
  if (raw === "stretching") return "flexibility";
  if (raw === "cardio" || raw === "plyometrics") return "cardio";
  return "strength";
}

function metFor(ex) {
  if (MET_BY_NAME[ex.name] != null) return MET_BY_NAME[ex.name];
  const cat = appCategory(ex.category);
  if (cat === "flexibility") return 2.3;
  if (cat === "cardio") return 7.0;
  return ex.mechanic === "isolation" ? 3.5 : 5.0;
}

function muscleLabel(m) {
  const map = {
    abdominals: "Abdominals",
    abductors: "Abductors",
    adductors: "Adductors",
    biceps: "Biceps",
    calves: "Calves",
    chest: "Chest",
    forearms: "Forearms",
    glutes: "Glutes",
    hamstrings: "Hamstrings",
    lats: "Lats",
    "lower back": "Lower back",
    "middle back": "Middle back",
    neck: "Neck",
    quadriceps: "Quadriceps",
    shoulders: "Shoulders",
    traps: "Traps",
    triceps: "Triceps",
  };
  return map[m] ?? m[0].toUpperCase() + m.slice(1);
}

async function download(url, file) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url} -> ${res.status}`);
  await fs.writeFile(file, Buffer.from(await res.arrayBuffer()));
}

async function buildExercises() {
  const raw = await (await fetch(EX_DB_URL)).json();
  const byName = new Map(raw.map((e) => [e.name, e]));
  const out = [];
  const missing = [];
  await fs.mkdir(path.join(ROOT, "public/exercises"), { recursive: true });
  for (const name of SELECTED) {
    const ex = byName.get(name);
    if (!ex) {
      missing.push(name);
      continue;
    }
    const dir = path.join(ROOT, "public/exercises", ex.id);
    await fs.mkdir(dir, { recursive: true });
    const images = [];
    for (let i = 0; i < ex.images.length; i++) {
      const target = path.join(dir, `${i}.jpg`);
      try {
        await fs.access(target);
      } catch {
        await download(`${EX_IMG_BASE}/${ex.images[i]}`, target);
      }
      images.push(`/exercises/${ex.id}/${i}.jpg`);
    }
    out.push({
      id: ex.id,
      name: ex.name,
      category: appCategory(ex.category),
      rawCategory: ex.category,
      level: LEVEL_LABELS[ex.level] ?? ex.level,
      mechanic: ex.mechanic,
      force: ex.force,
      equipment: EQUIPMENT_LABELS[ex.equipment] ?? ex.equipment,
      primaryMuscles: ex.primaryMuscles.map(muscleLabel),
      secondaryMuscles: (ex.secondaryMuscles ?? []).map(muscleLabel),
      instructions: ex.instructions,
      images,
      met: metFor(ex),
      videoSearch: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${ex.name} exercise proper form tutorial`)}`,
    });
  }
  if (missing.length) throw new Error(`Exercises not found in dataset: ${missing.join(", ")}`);
  await fs.mkdir(path.join(ROOT, "content"), { recursive: true });
  await fs.writeFile(path.join(ROOT, "content/exercises.json"), JSON.stringify(out, null, 1));
  console.log(`exercises: ${out.length} written (${out.filter((e) => e.category === "strength").length} strength, ${out.filter((e) => e.category === "cardio").length} cardio, ${out.filter((e) => e.category === "flexibility").length} flexibility)`);
}

async function buildFoods() {
  const raw = await (await fetch(FOOD_DB_URL)).json();
  const out = raw
    .map((f) => ({
      slug: f.slug,
      name: f.name,
      category: f.category,
      fdcId: f.fdcId,
      per100g: {
        kcal: f.per100g.energyKcal,
        protein: f.per100g.proteinG,
        carbs: f.per100g.carbsG,
        fat: f.per100g.fatG,
        fiber: f.per100g.fiberG,
        sugars: f.per100g.sugarsG,
        saturatedFat: f.per100g.saturatedFatG,
        sodiumMg: f.per100g.sodiumMg,
      },
      portions: f.portions.map((p) => ({ label: p.label, grams: p.grams })),
    }))
    .filter((f) => f.per100g.kcal != null)
    .sort((a, b) => a.name.localeCompare(b.name));
  await fs.mkdir(path.join(ROOT, "content"), { recursive: true });
  await fs.writeFile(path.join(ROOT, "content/foods.json"), JSON.stringify(out));
  await fs.writeFile(
    path.join(ROOT, "content/SOURCES.json"),
    JSON.stringify(
      {
        exercises: {
          source: "https://github.com/yuhonas/free-exercise-db",
          license: "The Unlicense (public domain)",
          images: "public/exercises",
        },
        foods: {
          source: "https://github.com/DavidArthur2/food-nutrition-dataset",
          upstream: "USDA FoodData Central (Foundation Foods, SR Legacy, FNDDS)",
          license: "CC0 1.0 Universal",
          note: "Macronutrient and energy values per 100 g, unchanged from the dataset.",
        },
      },
      null,
      2
    )
  );
  console.log(`foods: ${out.length} written, ${out.reduce((n, f) => n + f.portions.length, 0)} portions`);
}

await buildExercises();
await buildFoods();
