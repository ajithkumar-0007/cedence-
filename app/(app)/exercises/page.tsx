import type { Metadata } from "next";
import Link from "next/link";
import { ExerciseLibrary } from "@/components/ExerciseLibrary";
import { SplitRecommender } from "@/components/SplitRecommender";
import { Icon } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";
import { listCustomSplits } from "@/lib/custom-splits";
import { getExercises } from "@/lib/exercises";
import { getMusclePools, getWorkoutSplits } from "@/lib/splits";

export const metadata: Metadata = { title: "Training" };

export default async function ExercisesPage() {
  const exercises = getExercises();
  const splits = getWorkoutSplits();
  const pools = getMusclePools();
  const user = await getCurrentUser();
  const customSplits = user ? await listCustomSplits(user.id) : [];
  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1 className="page-title">Training</h1>
          <p className="page-sub">Get a recommended workout split, or browse 434 movements including 57 advanced lifts with start and finish photos, step-by-step form cues, muscle targets and energy estimates.</p>
        </div>
        <div className="head-actions">
          <Link href="/workouts" className="btn btn-ghost">
            <Icon name="clock" size={18} />
            Workout log
          </Link>
          <Link href="/workouts/new" className="btn btn-accent">
            <Icon name="plus" size={18} />
            Log workout
          </Link>
        </div>
      </div>
      <SplitRecommender splits={splits} pools={pools} customSplits={customSplits} />
      <div className="spl-head" style={{ marginTop: 8 }}>
        <div>
          <div className="eyebrow">Exercise library</div>
          <h2 className="spl-title">Find an exercise</h2>
        </div>
      </div>
      <ExerciseLibrary exercises={exercises} />
    </div>
  );
}
