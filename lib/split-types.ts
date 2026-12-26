export type MuscleGroupId =
  | "chest"
  | "back"
  | "shoulders"
  | "biceps"
  | "triceps"
  | "abs"
  | "quads"
  | "hamstrings"
  | "glutes"
  | "calves";

export const MUSCLE_GROUPS: { id: MuscleGroupId; label: string }[] = [
  { id: "chest", label: "Chest" },
  { id: "back", label: "Back" },
  { id: "shoulders", label: "Shoulders" },
  { id: "biceps", label: "Biceps" },
  { id: "triceps", label: "Triceps" },
  { id: "abs", label: "Abs" },
  { id: "quads", label: "Quads" },
  { id: "hamstrings", label: "Hamstrings" },
  { id: "glutes", label: "Glutes" },
  { id: "calves", label: "Calves" },
];

export const MUSCLE_GROUP_LABELS: Record<MuscleGroupId, string> = Object.fromEntries(
  MUSCLE_GROUPS.map((g) => [g.id, g.label])
) as Record<MuscleGroupId, string>;

export const MUSCLE_GROUP_MATCHERS: Record<MuscleGroupId, string[]> = {
  chest: ["Chest"],
  back: ["Lats", "Middle back", "Lower back"],
  shoulders: ["Shoulders", "Traps"],
  biceps: ["Biceps"],
  triceps: ["Triceps"],
  abs: ["Abdominals"],
  quads: ["Quadriceps"],
  hamstrings: ["Hamstrings"],
  glutes: ["Glutes"],
  calves: ["Calves"],
};

export const LIBRARY_MUSCLE_LABELS: Record<string, string> = {
  Chest: "Chest",
  Lats: "Lats",
  "Middle back": "Mid-back",
  "Lower back": "Lower back",
  Shoulders: "Shoulders",
  Traps: "Traps",
  Biceps: "Biceps",
  Triceps: "Triceps",
  Forearms: "Forearms",
  Abdominals: "Abs",
  Quadriceps: "Quads",
  Hamstrings: "Hamstrings",
  Glutes: "Glutes",
  Calves: "Calves",
  Neck: "Neck",
  Adductors: "Adductors",
  Abductors: "Abductors",
};

export type SplitExercise = {
  name: string;
  sets: number;
  reps: string;
  restSec: number;
  target: string;
  equipment: string;
  notes: string;
  libraryId: string | null;
  libraryName: string | null;
  image: string | null;
  level: "Beginner" | "Intermediate" | "Advanced" | null;
};

export type PoolExercise = {
  key: string;
  name: string;
  group: MuscleGroupId;
  sets: number;
  reps: string;
  restSec: number;
  target: string;
  targetMuscles: string[];
  equipment: string;
  notes: string;
  libraryId: string | null;
  libraryName: string | null;
  image: string | null;
  level: "Beginner" | "Intermediate" | "Advanced" | null;
};

export type SplitDay = {
  id: string;
  label: string;
  weekday: string;
  title: string;
  focus: string;
  durationMin: number;
  warmup: string;
  muscles: MuscleGroupId[];
  exercises: SplitExercise[];
};

export type WorkoutSplit = {
  id: string;
  name: string;
  tagline: string;
  daysPerWeek: number;
  level: string;
  goal: string;
  bestFor: string;
  description: string;
  coachTips: string[];
  days: SplitDay[];
};

export type MusclePools = Record<MuscleGroupId, PoolExercise[]>;

export type CustomSplitDayInput = {
  weekday: string;
  title: string;
  muscles: MuscleGroupId[];
};

export type CustomSplitData = {
  name: string;
  days: CustomSplitDayInput[];
};
