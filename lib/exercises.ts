import fs from "node:fs";
import path from "node:path";

export type ExerciseCategory = "strength" | "cardio" | "flexibility";

export type Exercise = {
  id: string;
  name: string;
  category: ExerciseCategory;
  rawCategory: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  mechanic: string | null;
  force: string | null;
  equipment: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  images: string[];
  met: number;
  videoSearch: string;
};

let cache: Exercise[] | null = null;

export function getExercises(): Exercise[] {
  if (!cache) {
    const baseFile = path.join(process.cwd(), "content", "exercises.json");
    const extraFile = path.join(process.cwd(), "content", "exercises-extra.json");
    const base = JSON.parse(fs.readFileSync(baseFile, "utf8")) as Exercise[];
    const extra = fs.existsSync(extraFile) ? (JSON.parse(fs.readFileSync(extraFile, "utf8")) as Exercise[]) : [];
    const seen = new Set(base.map((e) => e.id));
    cache = [...base, ...extra.filter((e) => !seen.has(e.id))];
  }
  return cache;
}

export function getExercise(id: string): Exercise | undefined {
  return getExercises().find((e) => e.id === id);
}

export const CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  strength: "Strength",
  cardio: "Cardio",
  flexibility: "Flexibility",
};
