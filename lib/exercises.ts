import exercisesJson from "@/content/exercises.json";
import exercisesExtraJson from "@/content/exercises-extra.json";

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

const baseExercises = exercisesJson as unknown as Exercise[];
const extraExercises = exercisesExtraJson as unknown as Exercise[];
const seenExerciseIds = new Set(baseExercises.map((e) => e.id));
const allExercises: Exercise[] = [
  ...baseExercises,
  ...extraExercises.filter((e) => !seenExerciseIds.has(e.id)),
];

export function getExercises(): Exercise[] {
  return allExercises;
}

export function getExercise(id: string): Exercise | undefined {
  return getExercises().find((e) => e.id === id);
}

export const CATEGORY_LABELS: Record<ExerciseCategory, string> = {
  strength: "Strength",
  cardio: "Cardio",
  flexibility: "Flexibility",
};
