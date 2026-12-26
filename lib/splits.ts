import fs from "node:fs";
import path from "node:path";
import { getExercises, type Exercise } from "./exercises";
import {
  MUSCLE_GROUP_LABELS,
  MUSCLE_GROUPS,
  LIBRARY_MUSCLE_LABELS,
  type MuscleGroupId,
  type MusclePools,
  type PoolExercise,
  type SplitDay,
  type SplitExercise,
  type WorkoutSplit,
} from "./split-types";

export type {
  MuscleGroupId,
  MusclePools,
  PoolExercise,
  SplitDay,
  SplitExercise,
  WorkoutSplit,
};

type RawPoolEntry = {
  name: string;
  sets: number;
  reps: string;
  restSec: number;
  notes: string;
  target?: string;
  equipment?: string;
};

type PoolsFile = {
  pools: Record<MuscleGroupId, RawPoolEntry[]>;
  dayMuscles: Record<string, MuscleGroupId[]>;
};

let cache: WorkoutSplit[] | null = null;
let poolCache: MusclePools | null = null;

function normalizeName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function targetLabels(lib: Exercise): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of [...lib.primaryMuscles, ...lib.secondaryMuscles]) {
    const label = LIBRARY_MUSCLE_LABELS[m] ?? m;
    if (!seen.has(label)) {
      seen.add(label);
      out.push(label);
    }
  }
  return out;
}

function readPoolsFile(): PoolsFile {
  const file = path.join(process.cwd(), "content", "gym-pools.json");
  return JSON.parse(fs.readFileSync(file, "utf8")) as PoolsFile;
}

export function getWorkoutSplits(): WorkoutSplit[] {
  if (!cache) {
    const file = path.join(process.cwd(), "content", "workout-splits.json");
    const raw = JSON.parse(fs.readFileSync(file, "utf8")) as { splits: WorkoutSplit[] };
    const { dayMuscles } = readPoolsFile();
    const exercises = getExercises();
    const byName = new Map(exercises.map((e) => [normalizeName(e.name), e]));
    cache = raw.splits
      .filter((split) => split.id !== "home-3")
      .map((split) => ({
        ...split,
        days: split.days.map((day) => ({
          ...day,
          muscles: dayMuscles[`${split.id}:${day.id}`] ?? [],
          exercises: day.exercises.map((ex) => {
            const lib = byName.get(normalizeName(ex.name));
            return {
              ...ex,
              libraryId: lib?.id ?? null,
              libraryName: lib?.name ?? null,
              image: lib?.images[0] ?? null,
              level: lib?.level ?? null,
            };
          }),
        })),
      }));
  }
  return cache;
}

export function getMusclePools(): MusclePools {
  if (!poolCache) {
    const raw = readPoolsFile();
    const exercises = getExercises();
    const byName = new Map(exercises.map((e) => [normalizeName(e.name), e]));
    const pools = {} as MusclePools;
    for (const { id: group, label } of MUSCLE_GROUPS) {
      pools[group] = (raw.pools[group] ?? []).map((entry) => {
        const lib = byName.get(normalizeName(entry.name)) ?? null;
        const targetMuscles = lib ? targetLabels(lib) : [];
        const target = entry.target ?? (targetMuscles.length ? targetMuscles.join(", ") : label);
        if (!targetMuscles.length) targetMuscles.push(target);
        return {
          key: `${group}|${entry.name}`,
          name: entry.name,
          group,
          sets: entry.sets,
          reps: entry.reps,
          restSec: entry.restSec,
          target,
          targetMuscles,
          equipment: entry.equipment ?? lib?.equipment ?? "Machine",
          notes: entry.notes,
          libraryId: lib?.id ?? null,
          libraryName: lib?.name ?? null,
          image: lib?.images[0] ?? null,
          level: lib?.level ?? null,
        };
      });
    }
    poolCache = pools;
  }
  return poolCache;
}

export function muscleGroupLabel(id: MuscleGroupId): string {
  return MUSCLE_GROUP_LABELS[id];
}
