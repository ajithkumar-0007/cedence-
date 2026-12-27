import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DeleteWorkoutButton } from "@/components/DeleteWorkoutButton";
import { Icon, type IconName } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";
import { getWeeklySummary } from "@/lib/coach";
import { addDays, dateLabel, todayStr } from "@/lib/dates";
import { getWorkoutsInRange, getUserGoals, type WorkoutRow } from "@/lib/queries";

export const metadata: Metadata = { title: "Workouts" };

const CATEGORY_ICON: Record<string, IconName> = {
  strength: "dumbbell",
  cardio: "run",
  flexibility: "stretch",
};

const INTENSITY_LABEL: Record<string, string> = {
  light: "Light",
  moderate: "Moderate",
  vigorous: "Vigorous",
};

function groupByDate(workouts: WorkoutRow[]) {
  const map = new Map<string, WorkoutRow[]>();
  for (const w of workouts) {
    const list = map.get(w.date) ?? [];
    list.push(w);
    map.set(w.date, list);
  }
  return Array.from(map.entries());
}

export default async function WorkoutsPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");

  const params = await searchParams;
  const today = todayStr();
  const goals = await getUserGoals(user);
  const weekly = await getWeeklySummary(user.id);
  const workouts = await getWorkoutsInRange(user.id, addDays(today, -59), today);
  const grouped = groupByDate(workouts);

  const totalMinutes = workouts.reduce((n, w) => n + w.duration_min, 0);
  const totalKcal = workouts.reduce((n, w) => n + w.kcal_burned, 0);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Training</div>
          <h1 className="page-title">Workouts</h1>
          <p className="page-sub">Your last 60 days of sessions — estimated calories use your logged weight, age and heart rate when available.</p>
        </div>
        <div className="head-actions">
          <Link href="/exercises" className="btn btn-ghost">
            <Icon name="search" size={17} />
            Exercise library
          </Link>
          <Link href="/workouts/new" className="btn btn-accent">
            <Icon name="plus" size={18} />
            Log workout
          </Link>
        </div>
      </div>

      {params.saved === "1" ? (
        <div className="success-box" role="status" style={{ marginBottom: 16 }}>
          Workout saved. Nice work — it&apos;s counted in today&apos;s energy balance.
        </div>
      ) : null}

      <div className="stat-grid" style={{ marginBottom: 18 }}>
        <div className="card stat-card">
          <div className="card-label">This week</div>
          <div className="stat-value">
            {weekly.workouts} <span className="small muted">session{weekly.workouts === 1 ? "" : "s"}</span>
          </div>
          <div className="tiny muted">{goals.weeklyWorkoutTarget} weekly target</div>
        </div>
        <div className="card stat-card">
          <div className="card-label">Active days</div>
          <div className="stat-value">
            {weekly.activeDays}/{goals.weeklyWorkoutTarget}
          </div>
          <div className="meter thin" aria-hidden="true" style={{ marginTop: 8 }}>
            <span style={{ width: `${Math.min(100, Math.round((weekly.activeDays / Math.max(1, goals.weeklyWorkoutTarget)) * 100))}%` }} />
          </div>
        </div>
        <div className="card stat-card">
          <div className="card-label">Minutes moved</div>
          <div className="stat-value">{weekly.minutes}</div>
          <div className="tiny muted">{totalMinutes} min in 60 days</div>
        </div>
        <div className="card stat-card">
          <div className="card-label">Calories burned</div>
          <div className="stat-value">{weekly.kcal.toLocaleString()}</div>
          <div className="tiny muted">{totalKcal.toLocaleString()} kcal in 60 days</div>
        </div>
      </div>

      <div className="profile-grid">
        <div>
          {grouped.length === 0 ? (
            <div className="card">
              <div className="empty">
                <b>No workouts logged yet</b>
                Log a session from the 434-exercise library or add any custom activity.
                <div className="mt-2">
                  <Link href="/workouts/new" className="btn btn-accent btn-sm">
                    <Icon name="plus" size={16} />
                    Log your first workout
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            grouped.map(([date, items]) => {
              const dayMinutes = items.reduce((n, w) => n + w.duration_min, 0);
              const dayKcal = items.reduce((n, w) => n + w.kcal_burned, 0);
              return (
                <section key={date} style={{ marginBottom: 18 }}>
                  <div className="workout-date-head">
                    {dateLabel(date, date.slice(0, 4) !== today.slice(0, 4))}
                    {date === today ? " · Today" : ""} · {dayMinutes} min · {dayKcal} kcal
                  </div>
                  <div className="card">
                    {items.map((w) => (
                      <div key={w.id} className="workout-row">
                        <span className="workout-icon" aria-hidden="true">
                          <Icon name={CATEGORY_ICON[w.category] ?? "dumbbell"} size={20} />
                        </span>
                        <div className="grow" style={{ minWidth: 0 }}>
                          <div className="strong">
                            {w.exercise_id ? (
                              <Link href={`/exercises/${w.exercise_id}`} className="btn-link" style={{ fontSize: "inherit", fontWeight: 650, color: "var(--ink)" }}>
                                {w.name}
                              </Link>
                            ) : (
                              w.name
                            )}
                          </div>
                          <div className="tiny muted">
                            {w.duration_min} min · {INTENSITY_LABEL[w.intensity] ?? w.intensity}
                            {w.sets != null && w.reps != null ? ` · ${w.sets} × ${w.reps}` : ""}
                            {w.weight_kg != null ? ` @ ${w.weight_kg} kg` : ""}
                            {w.avg_hr != null ? ` · ${w.avg_hr} bpm avg` : ""}
                            {w.source !== "manual" ? ` · ${w.source}` : ""}
                          </div>
                          {w.notes ? <div className="small muted" style={{ marginTop: 2 }}>{w.notes}</div> : null}
                        </div>
                        <span className="meal-mini-kcal">{w.kcal_burned} kcal</span>
                        <DeleteWorkoutButton workoutId={w.id} name={w.name} />
                      </div>
                    ))}
                  </div>
                </section>
              );
            })
          )}
        </div>

        <aside className="stack">
          <section className="card">
            <div className="card-label">Next step</div>
            <h2 className="card-title">Find something to move</h2>
            <p className="small muted mt-1">
              Browse strength, cardio and flexibility exercises with step-by-step instructions and photos, then log the session in seconds.
            </p>
            <Link href="/exercises" className="btn btn-soft btn-block mt-2">
              <Icon name="dumbbell" size={16} />
              Open exercise library
            </Link>
            <Link href="/progress" className="btn btn-ghost btn-block" style={{ marginTop: 8 }}>
              <Icon name="chart" size={16} />
              View training trends
            </Link>
          </section>
          <section className="card card-soft">
            <div className="card-label">How burn is estimated</div>
            <p className="small muted mt-1">
              With an average heart rate, Cadence uses the Keytel equation with your age, sex and weight. Otherwise it uses the exercise&apos;s MET value, your intensity choice and your latest logged weight.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
