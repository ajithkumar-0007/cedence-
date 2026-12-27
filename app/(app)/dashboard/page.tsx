import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProgressRing } from "@/components/Ring";
import { WaterWidget } from "@/components/WaterWidget";
import { WeightLogForm } from "@/components/WeightLogForm";
import { Icon, type IconName } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";
import { getAnalytics, getWeeklySummary } from "@/lib/coach";
import { longDateLabel, todayStr, weekdayNarrow } from "@/lib/dates";
import {
  getDailyTotals,
  getLatestWeight,
  getMealsByDate,
  getWaterByDate,
  getWearableDaily,
  getWorkoutsByDate,
  getUserGoals,
} from "@/lib/queries";

export const metadata: Metadata = { title: "Today" };

const MEAL_TYPE_LABEL: Record<string, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

const INSIGHT_ICON: Record<string, IconName> = {
  positive: "circleCheck",
  tip: "sparkles",
  warn: "alert",
  neutral: "info",
};

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");

  const today = todayStr();
  const [goals, totals, meals, workouts, water, latestWeightRow, wearable, analytics, weekly] = await Promise.all([
    getUserGoals(user),
    getDailyTotals(user.id, today),
    getMealsByDate(user.id, today),
    getWorkoutsByDate(user.id, today),
    getWaterByDate(user.id, today),
    getLatestWeight(user.id),
    getWearableDaily(user.id, today),
    getAnalytics(user, 7),
    getWeeklySummary(user.id),
  ]);
  const latestWeight = latestWeightRow ?? user.weight_kg;

  const burned = workouts.reduce((n, w) => n + w.kcal_burned, 0);
  const workoutMinutes = workouts.reduce((n, w) => n + w.duration_min, 0);
  const remaining = goals.targetKcal - totals.kcal + burned;
  const maxWeekKcal = Math.max(goals.targetKcal, ...analytics.daily.map((d) => d.kcalIn), 1);

  const heroMessage =
    meals.length === 0 && workouts.length === 0
      ? "Nothing logged yet today. Start with a meal or a quick session — small steps add up."
      : remaining < -150
        ? `${Math.abs(Math.round(remaining))} kcal above your target so far. A walk or a lighter next meal balances it out.`
        : remaining > 300 && totals.kcal > 0
          ? `${Math.round(remaining)} kcal still available today. Aim for a protein-rich meal to close the gap.`
          : "You are on track with your calorie target today. Keep hydration and movement steady.";

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">{longDateLabel(today)}</div>
          <h1 className="page-title">Good to see you, {user.name.split(" ")[0]}.</h1>
          <p className="page-sub">Your day at a glance — fuel, movement, hydration and the next best step.</p>
        </div>
        <div className="head-actions">
          <Link href="/meals/new" className="btn btn-accent">
            <Icon name="camera" size={18} />
            Log meal
          </Link>
          <Link href="/workouts/new" className="btn btn-ghost">
            <Icon name="dumbbell" size={18} />
            Log workout
          </Link>
        </div>
      </div>

      <div className="dash-top">
        <section className="card card-dark dash-hero" aria-label="Calories today">
          <ProgressRing value={Math.max(0, totals.kcal)} max={goals.targetKcal} size={176} stroke={14} label={`${totals.kcal} of ${goals.targetKcal} kcal eaten today`}>
            <div className="ring-value">{Math.max(0, Math.round(remaining)).toLocaleString()}</div>
            <div className="ring-caption">kcal left</div>
          </ProgressRing>
          <div className="dash-hero-copy">
            <div>
              <div className="card-label">Today&apos;s energy</div>
              <div className="hero-message">{heroMessage}</div>
            </div>
            <div className="dash-hero-stats">
              <div className="hero-stat">
                <b>{totals.kcal.toLocaleString()}</b>
                <span>Eaten</span>
              </div>
              <div className="hero-stat">
                <b>{burned.toLocaleString()}</b>
                <span>Burned</span>
              </div>
              <div className="hero-stat">
                <b>{goals.targetKcal.toLocaleString()}</b>
                <span>Target</span>
              </div>
            </div>
          </div>
        </section>

        <div className="dash-side">
          <section className="card">
            <WaterWidget date={today} totalMl={water.totalMl} targetMl={goals.waterTargetMl} lastLogId={water.logs.length ? water.logs[water.logs.length - 1].id : null} />
          </section>
          <section className="card">
            <div className="row-between">
              <div>
                <div className="card-label">Body weight</div>
                <div className="stat-value">
                  {latestWeight != null ? `${latestWeight.toFixed(1)} kg` : "—"}
                </div>
              </div>
              <Link href="/progress" className="btn-link small">
                Progress
              </Link>
            </div>
            <div className="mt-2">
              <WeightLogForm today={today} latestKg={latestWeight} />
            </div>
          </section>
        </div>
      </div>

      <div className="dash-grid">
        <div className="stack">
          <section className="card">
            <div className="row-between">
              <div>
                <div className="card-label">Meals</div>
                <h2 className="card-title">Today&apos;s food</h2>
              </div>
              <Link href="/meals" className="btn btn-soft btn-sm">
                View diary
              </Link>
            </div>
            {meals.length === 0 ? (
              <div className="empty">
                <b>No meals logged yet</b>
                Snap a photo or build a plate from the food database.
                <div className="mt-2">
                  <Link href="/meals/new" className="btn btn-accent btn-sm">
                    <Icon name="plus" size={16} />
                    Add first meal
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-2">
                {meals.map((m) => (
                  <Link key={m.id} href={`/meals?date=${today}`} className="meal-mini" style={{ color: "inherit" }}>
                    {m.photo_path ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img className="meal-mini-img" src={m.photo_path} alt={`${m.name} photo`} width={48} height={48} />
                    ) : (
                      <span className="meal-mini-icon" aria-hidden="true">
                        <Icon name="utensils" size={20} />
                      </span>
                    )}
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="meal-mini-name">{m.name}</div>
                      <div className="meal-mini-sub">
                        {MEAL_TYPE_LABEL[m.meal_type] ?? m.meal_type} · P {Math.round(m.protein_g)}g · C {Math.round(m.carbs_g)}g · F {Math.round(m.fat_g)}g
                      </div>
                    </div>
                    <span className="meal-mini-kcal">{m.kcal} kcal</span>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <div className="row-between">
              <div>
                <div className="card-label">Last 7 days</div>
                <h2 className="card-title">Calories eaten</h2>
              </div>
              <span className="tiny muted">Target {goals.targetKcal.toLocaleString()} kcal</span>
            </div>
            <div className="week-bars" role="img" aria-label="Calories eaten over the last seven days">
              {analytics.daily.map((d) => {
                const h = d.kcalIn > 0 ? Math.max(6, Math.round((d.kcalIn / maxWeekKcal) * 100)) : 0;
                return (
                  <div key={d.date} className="week-bar" title={`${d.date}: ${d.kcalIn} kcal`}>
                    <div className="week-bar-track">
                      <div className={`week-bar-fill${d.date === today ? " today" : ""}`} style={{ height: `${h}%` }} />
                    </div>
                    <span className="week-bar-label">{weekdayNarrow(d.date)}</span>
                  </div>
                );
              })}
            </div>
            <div className="row-between mt-2 wrap">
              <span className="tiny muted">{analytics.loggedMealDays} of 7 days logged</span>
              <Link href="/progress" className="btn-link small">
                Full progress
              </Link>
            </div>
          </section>

          <section className="card">
            <div className="row-between">
              <div>
                <div className="card-label">Movement</div>
                <h2 className="card-title">Today&apos;s workouts</h2>
              </div>
              <Link href="/workouts" className="btn btn-soft btn-sm">
                Workout log
              </Link>
            </div>
            {workouts.length === 0 ? (
              <div className="empty">
                <b>No workout logged yet</b>
                {workoutMinutes === 0 ? "Choose from 434 exercises with form guides or log any activity." : ""}
                <div className="mt-2">
                  <Link href="/workouts/new" className="btn btn-accent btn-sm">
                    <Icon name="plus" size={16} />
                    Log workout
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-2">
                {workouts.map((w) => (
                  <div key={w.id} className="workout-row">
                    <span className="workout-icon" aria-hidden="true">
                      <Icon name="dumbbell" size={20} />
                    </span>
                    <div className="grow">
                      <div className="strong">{w.name}</div>
                      <div className="tiny muted">
                        {w.duration_min} min · {w.intensity}
                        {w.avg_hr ? ` · ${w.avg_hr} bpm avg` : ""}
                      </div>
                    </div>
                    <span className="meal-mini-kcal">{w.kcal_burned} kcal</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <div className="stack">
          <section className="card">
            <div className="card-label">Macros today</div>
            <div className="mt-2">
              {[
                { name: "Protein", value: totals.protein, target: goals.proteinTarget, cls: "" },
                { name: "Carbs", value: totals.carbs, target: goals.carbsTarget, cls: "amber" },
                { name: "Fat", value: totals.fat, target: goals.fatTarget, cls: "violet" },
              ].map((m) => (
                <div key={m.name} className="macro-row">
                  <span className="macro-name">{m.name}</span>
                  <div className="meter thin" aria-hidden="true">
                    <span className={m.cls || undefined} style={{ width: `${m.target > 0 ? Math.min(100, Math.round((m.value / m.target) * 100)) : 0}%` }} />
                  </div>
                  <span className="macro-val">
                    {Math.round(m.value)} / {Math.round(m.target)} g
                  </span>
                </div>
              ))}
            </div>
            <div className="tiny muted mt-2">Fiber today: {Math.round(totals.fiber)} g</div>
          </section>

          <section className="card">
            <div className="row-between">
              <div>
                <div className="card-label">Coach</div>
                <h2 className="card-title">Insights</h2>
              </div>
              <span className="badge badge-lime">
                <Icon name="flame" size={13} />
                {analytics.streak} day streak
              </span>
            </div>
            <div className="mt-2">
              {analytics.insights.slice(0, 3).map((ins, i) => (
                <div key={i} className={`insight ${ins.tone}`}>
                  <span className="insight-icon" aria-hidden="true">
                    <Icon name={INSIGHT_ICON[ins.tone] ?? "info"} size={16} />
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
            <div className="card-label">This week</div>
            <h2 className="card-title">Activity summary</h2>
            <div className="stat-row mt-2">
              <div className="stat">
                <div className="stat-value">{weekly.workouts}</div>
                <div className="stat-label">Workouts</div>
              </div>
              <div className="stat">
                <div className="stat-value">{weekly.minutes}</div>
                <div className="stat-label">Minutes</div>
              </div>
              <div className="stat">
                <div className="stat-value">{weekly.kcal}</div>
                <div className="stat-label">kcal burned</div>
              </div>
              <div className="stat">
                <div className="stat-value">
                  {weekly.activeDays}/{goals.weeklyWorkoutTarget}
                </div>
                <div className="stat-label">Active days</div>
              </div>
            </div>
          </section>

          {wearable.steps != null || wearable.activeKcal != null || wearable.restingHr != null || wearable.sleepMin != null ? (
            <section className="card">
              <div className="row-between">
                <div>
                  <div className="card-label">Synced today</div>
                  <h2 className="card-title">From wearables</h2>
                </div>
                <Link href="/wearables" className="btn-link small">
                  Import
                </Link>
              </div>
              <div className="wear-tiles mt-2">
                <div className="wear-tile">
                  <b>{wearable.steps != null ? wearable.steps.toLocaleString() : "—"}</b>
                  <span>Steps</span>
                </div>
                <div className="wear-tile">
                  <b>{wearable.activeKcal != null ? `${Math.round(wearable.activeKcal)}` : "—"}</b>
                  <span>Active kcal</span>
                </div>
                <div className="wear-tile">
                  <b>{wearable.restingHr != null ? `${wearable.restingHr}` : "—"}</b>
                  <span>Resting bpm</span>
                </div>
                <div className="wear-tile">
                  <b>{wearable.sleepMin != null ? `${Math.floor(wearable.sleepMin / 60)}h ${wearable.sleepMin % 60}m` : "—"}</b>
                  <span>Sleep</span>
                </div>
              </div>
            </section>
          ) : (
            <section className="card">
              <div className="card-label">Devices</div>
              <h2 className="card-title">Connect your tracker</h2>
              <p className="small muted mt-1">Import steps, sleep, resting heart rate and workouts from a CSV, JSON or Apple Health export, or use a Bluetooth heart-rate strap.</p>
              <Link href="/wearables" className="btn btn-soft btn-sm mt-2">
                <Icon name="watch" size={16} />
                Open wearables
              </Link>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
