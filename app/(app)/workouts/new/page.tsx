import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { WorkoutLogger, type LoggerExercise } from "@/components/WorkoutLogger";
import { Icon } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";
import { isYmd, todayStr } from "@/lib/dates";
import { getExercises } from "@/lib/exercises";
import { getLatestWeight } from "@/lib/queries";

export const metadata: Metadata = { title: "Log a workout" };

export default async function NewWorkoutPage({ searchParams }: { searchParams: Promise<{ date?: string; exercise?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");

  const params = await searchParams;
  const today = todayStr();
  const date = params.date && isYmd(params.date) && params.date <= today ? params.date : today;
  const exercises: LoggerExercise[] = getExercises().map((e) => ({
    id: e.id,
    name: e.name,
    category: e.category,
    equipment: e.equipment,
    met: e.met,
  }));
  const weightKg = (await getLatestWeight(user.id)) ?? user.weight_kg ?? 70;
  const defaultExerciseId = params.exercise && exercises.some((e) => e.id === params.exercise) ? params.exercise : null;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Training</div>
          <h1 className="page-title">Log a workout</h1>
          <p className="page-sub">
            Pick an exercise from the library or add any activity. Burn is estimated on the server from MET or your heart rate.
          </p>
        </div>
        <div className="head-actions">
          <Link href="/workouts" className="btn btn-ghost">
            <Icon name="chevronLeft" size={16} />
            Back to workouts
          </Link>
        </div>
      </div>

      <WorkoutLogger
        today={today}
        defaultDate={date}
        defaultExerciseId={defaultExerciseId}
        exercises={exercises}
        weightKg={weightKg}
        age={user.age}
        sex={user.sex ?? "unspecified"}
      />
    </div>
  );
}
