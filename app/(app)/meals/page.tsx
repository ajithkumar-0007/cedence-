import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MealDeleteButton } from "@/components/MealDeleteButton";
import { ProgressRing } from "@/components/Ring";
import { Icon } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";
import { addDays, dateLabel, isYmd, todayStr } from "@/lib/dates";
import { getDailyTotals, getMealsByDate, getUserGoals } from "@/lib/queries";

export const metadata: Metadata = { title: "Meals" };

const MEAL_TYPES = [
  { id: "breakfast", label: "Breakfast", icon: "leaf" as const },
  { id: "lunch", label: "Lunch", icon: "utensils" as const },
  { id: "dinner", label: "Dinner", icon: "utensils" as const },
  { id: "snack", label: "Snack", icon: "flame" as const },
];

function timeLabel(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export default async function MealsPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");

  const params = await searchParams;
  const today = todayStr();
  const date = params.date && isYmd(params.date) && params.date <= today ? params.date : today;
  const prev = addDays(date, -1);
  const next = addDays(date, 1);
  const isToday = date === today;

  const goals = await getUserGoals(user);
  const meals = await getMealsByDate(user.id, date);
  const totals = await getDailyTotals(user.id, date);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Food diary</div>
          <h1 className="page-title">Meals</h1>
          <p className="page-sub">Everything you ate on {dateLabel(date, !isToday)}.</p>
        </div>
        <div className="head-actions">
          <Link href={`/meals/new?date=${date}`} className="btn btn-accent">
            <Icon name="plus" size={18} />
            Log meal
          </Link>
        </div>
      </div>

      <div className="day-nav" style={{ marginBottom: 18 }}>
        <Link href={`/meals?date=${prev}`} className="btn btn-ghost btn-sm" aria-label="Previous day">
          <Icon name="chevronLeft" size={16} />
          {dateLabel(prev)}
        </Link>
        <form className="date-form" action="/meals" method="get">
          <label className="sr-only" htmlFor="meals-date">
            Pick a date
          </label>
          <input id="meals-date" className="input" type="date" name="date" defaultValue={date} max={today} />
          <button type="submit" className="btn btn-soft btn-sm">
            View day
          </button>
        </form>
        {isToday ? (
          <span className="badge badge-lime">Today</span>
        ) : (
          <Link href={`/meals?date=${next}`} className="btn btn-ghost btn-sm" aria-label="Next day">
            {dateLabel(next)}
            <Icon name="chevronRight" size={16} />
          </Link>
        )}
        {!isToday ? (
          <Link href="/meals" className="btn-link small">
            Jump to today
          </Link>
        ) : null}
      </div>

      <section className="card" style={{ marginBottom: 18 }} aria-label="Day totals">
        <div className="day-summary">
          <div className="day-summary-ring">
            <ProgressRing value={totals.kcal} max={goals.targetKcal} size={156} stroke={13} label={`${totals.kcal} of ${goals.targetKcal} kcal eaten`}>
              <div className="ring-value">{totals.kcal.toLocaleString()}</div>
              <div className="ring-caption">of {goals.targetKcal.toLocaleString()}</div>
            </ProgressRing>
          </div>
          <div className="stack-sm">
            <div className="row-between wrap">
              <div>
                <div className="card-label">Daily target</div>
                <div className="card-title">
                  {goals.targetKcal - totals.kcal >= 0
                    ? `${(goals.targetKcal - totals.kcal).toLocaleString()} kcal remaining`
                    : `${Math.abs(goals.targetKcal - totals.kcal).toLocaleString()} kcal over target`}
                </div>
              </div>
              <span className="badge">{meals.length} {meals.length === 1 ? "meal" : "meals"}</span>
            </div>
            <div>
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
            <div className="tiny muted">Fiber: {Math.round(totals.fiber)} g</div>
          </div>
        </div>
      </section>

      {meals.length === 0 ? (
        <div className="card">
          <div className="empty">
            <b>Nothing logged on this day</b>
            Add a meal by photo, search, or building a plate from 461 foods.
            <div className="mt-2">
              <Link href={`/meals/new?date=${date}`} className="btn btn-accent btn-sm">
                <Icon name="plus" size={16} />
                Log a meal
              </Link>
            </div>
          </div>
        </div>
      ) : (
        MEAL_TYPES.map((type) => {
          const items = meals.filter((m) => m.meal_type === type.id);
          if (items.length === 0) return null;
          const groupKcal = items.reduce((n, m) => n + m.kcal, 0);
          return (
            <section key={type.id} style={{ marginBottom: 22 }}>
              <div className="row-between" style={{ marginBottom: 10 }}>
                <h2 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <Icon name={type.icon} size={18} />
                  {type.label}
                </h2>
                <span className="small muted">
                  {groupKcal.toLocaleString()} kcal ·{" "}
                  <Link href={`/meals/new?date=${date}&type=${type.id}`} className="btn-link">
                    Add {type.label.toLowerCase()}
                  </Link>
                </span>
              </div>
              {items.map((meal) => (
                <article key={meal.id} className="meal-card">
                  {meal.photo_path ? (
                    <span className="meal-thumb-link">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img className="meal-thumb" src={meal.photo_path} alt={`${meal.name} photo`} />
                    </span>
                  ) : (
                    <span className="meal-thumb-ph" aria-hidden="true">
                      <Icon name="utensils" size={28} />
                    </span>
                  )}
                  <div className="meal-main-col">
                    <div className="meal-title-row">
                      <div>
                        <div className="meal-name">{meal.name}</div>
                        <div className="tiny muted" style={{ marginTop: 3 }}>
                          {timeLabel(meal.created_at)}
                          {meal.cooking_method && meal.cooking_method !== "none" ? ` · cooked: ${meal.cooking_method.replace(/_/g, " ")}` : ""}
                        </div>
                      </div>
                      <div className="meal-kcal">{meal.kcal.toLocaleString()} kcal</div>
                    </div>
                    <div className="meal-macros">
                      Protein {Math.round(meal.protein_g)} g · Carbs {Math.round(meal.carbs_g)} g · Fat {Math.round(meal.fat_g)} g · Fiber {Math.round(meal.fiber_g)} g
                    </div>
                    {meal.notes ? <div className="small muted">{meal.notes}</div> : null}
                    <details className="meal-details">
                      <summary>
                        {meal.items.length} {meal.items.length === 1 ? "ingredient" : "ingredients"}
                      </summary>
                      <ul>
                        {meal.items.map((it) => (
                          <li key={it.id}>
                            <span>
                              {it.name}
                              {it.portion_label ? ` · ${it.portion_label}` : ""}
                            </span>
                            <span>
                              {it.grams} g · {it.kcal} kcal
                            </span>
                          </li>
                        ))}
                      </ul>
                    </details>
                    <div className="row-between">
                      <span />
                      <MealDeleteButton mealId={meal.id} mealName={meal.name} compact />
                    </div>
                  </div>
                </article>
              ))}
            </section>
          );
        })
      )}
    </div>
  );
}
