import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalorieChart, TrainingBars, WeightLine } from "@/components/Charts";
import { WeightLogForm } from "@/components/WeightLogForm";
import { Icon } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";
import { getAnalytics } from "@/lib/coach";
import { todayStr } from "@/lib/dates";
import { getLatestWeight, getWeightLogs } from "@/lib/queries";

export const metadata: Metadata = { title: "Progress" };

const RANGES = [7, 30, 90] as const;

export default async function ProgressPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");

  const params = await searchParams;
  const range = RANGES.find((r) => String(r) === params.range) ?? 30;
  const today = todayStr();
  const analytics = await getAnalytics(user, range);
  const latestWeight = (await getLatestWeight(user.id)) ?? user.weight_kg;
  const weightLogs = (await getWeightLogs(user.id)).slice().reverse().slice(0, 12);

  const avgNet = analytics.avg.kcalIn - analytics.totals.kcalOut / range;
  const weightChange = analytics.weightChange;

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Trends</div>
          <h1 className="page-title">Progress</h1>
          <p className="page-sub">Calories, weight, hydration and training over the last {range} days.</p>
        </div>
        <div className="head-actions">
          <div className="range-tabs" role="tablist" aria-label="Date range">
            {RANGES.map((r) => (
              <Link key={r} href={`/progress?range=${r}`} role="tab" aria-selected={range === r} className={`range-tab${range === r ? " active" : ""}`}>
                {r} days
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="stat-grid" style={{ marginBottom: 18 }}>
        <div className="card stat-card">
          <div className="card-label">Avg daily intake</div>
          <div className="stat-value">{analytics.avg.kcalIn.toLocaleString()}</div>
          <div className="tiny muted">
            Target {analytics.goals.targetKcal.toLocaleString()} kcal · net {Math.round(avgNet).toLocaleString()}/day
          </div>
        </div>
        <div className="card stat-card">
          <div className="card-label">Avg protein</div>
          <div className="stat-value">{Math.round(analytics.avg.protein)} g</div>
          <div className="tiny muted">Target {analytics.goals.proteinTarget} g per day</div>
        </div>
        <div className="card stat-card">
          <div className="card-label">Avg water</div>
          <div className="stat-value">{(analytics.avg.waterMl / 1000).toFixed(1)} L</div>
          <div className="tiny muted">Target {(analytics.goals.waterTargetMl / 1000).toFixed(1)} L per day</div>
        </div>
        <div className="card stat-card">
          <div className="card-label">Weight change</div>
          <div className="stat-value">
            {weightChange == null ? "—" : `${weightChange > 0 ? "+" : ""}${weightChange.toFixed(1)} kg`}
          </div>
          <div className="tiny muted">
            {weightLogs.length > 0 ? `Latest ${weightLogs[0].weight_kg.toFixed(1)} kg` : "No weight logs yet"}
          </div>
        </div>
      </div>

      <div className="stack">
        <section className="card">
          <div className="row-between wrap">
            <div>
              <div className="card-label">Energy balance</div>
              <h2 className="card-title">Calories in vs out</h2>
            </div>
            <span className="small muted">
              {analytics.loggedMealDays} meal days · {analytics.loggedWorkoutDays} workout days · streak {analytics.streak}
            </span>
          </div>
          <div className="mt-2">
            <CalorieChart daily={analytics.daily} target={analytics.goals.targetKcal} />
          </div>
        </section>

        <div className="builder-grid">
          <section className="card">
            <div className="row-between wrap">
              <div>
                <div className="card-label">Body weight</div>
                <h2 className="card-title">Weight trend</h2>
              </div>
              {analytics.goals.targetWeightKg != null ? (
                <span className="badge">Goal {analytics.goals.targetWeightKg.toFixed(1)} kg</span>
              ) : null}
            </div>
            <div className="mt-2">
              <WeightLine series={analytics.weightSeries} targetKg={analytics.goals.targetWeightKg} />
            </div>
          </section>

          <section className="card">
            <div className="card-label">Training load</div>
            <h2 className="card-title">Minutes per week</h2>
            <div className="mt-2">
              <TrainingBars buckets={analytics.workoutBuckets} />
            </div>
            <div className="row-between mt-2">
              <span className="tiny muted">
                {analytics.totals.workouts} workouts · {analytics.totals.workoutMinutes} min total
              </span>
              <Link href="/workouts/new" className="btn-link small">
                Log a workout
              </Link>
            </div>
          </section>
        </div>

        <div className="builder-grid">
          <section className="card">
            <div className="card-label">Coach</div>
            <h2 className="card-title">What the numbers say</h2>
            <div className="insights-list mt-2">
              {analytics.insights.map((ins, i) => (
                <div key={i} className={`insight ${ins.tone}`}>
                  <span className="insight-icon" aria-hidden="true">
                    <Icon name={ins.tone === "positive" ? "circleCheck" : ins.tone === "warn" ? "alert" : ins.tone === "tip" ? "sparkles" : "info"} size={16} />
                  </span>
                  <div>
                    <div className="insight-title">{ins.title}</div>
                    <div className="insight-body">{ins.body}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-label">Quick log</div>
            <h2 className="card-title">Add today&apos;s weight</h2>
            <div className="mt-2">
              <WeightLogForm today={today} latestKg={latestWeight} showDate />
            </div>
            <p className="hint" style={{ marginTop: 8 }}>
              Weigh in at the same time of day for the smoothest trend. Your latest entry is used for calorie estimates and burn calculations.
            </p>
          </section>
        </div>

        <section className="card">
          <div className="row-between wrap">
            <div>
              <div className="card-label">History</div>
              <h2 className="card-title">Recent weight entries</h2>
            </div>
            <Link href="/meals" className="btn-link small">
              Open food diary
            </Link>
          </div>
          {weightLogs.length === 0 ? (
            <div className="empty" style={{ marginTop: 12 }}>
              <b>No weight logs yet</b>
              Add your weight above to start tracking.
            </div>
          ) : (
            <div className="table-wrap mt-2">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Weight</th>
                    <th>Change</th>
                  </tr>
                </thead>
                <tbody>
                  {weightLogs.map((log, i) => {
                    const prev = weightLogs[i + 1];
                    const diff = prev ? log.weight_kg - prev.weight_kg : null;
                    return (
                      <tr key={log.id}>
                        <td>{log.date}</td>
                        <td>{log.weight_kg.toFixed(1)} kg</td>
                        <td>{diff == null ? "—" : `${diff > 0 ? "+" : ""}${diff.toFixed(1)} kg`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
