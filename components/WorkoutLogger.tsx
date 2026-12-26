"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { burnFromHeartRate, estimateBurn, INTENSITY_FACTORS, type Intensity } from "@/lib/health";
import { HeartRateMonitor } from "./HeartRateMonitor";
import { Icon } from "./icons";

export type LoggerExercise = {
  id: string;
  name: string;
  category: "strength" | "cardio" | "flexibility";
  equipment: string;
  met: number;
};

type Category = "strength" | "cardio" | "flexibility";

const CATEGORY_LABEL: Record<Category, string> = {
  strength: "Strength",
  cardio: "Cardio",
  flexibility: "Flexibility",
};

const FALLBACK_MET: Record<Category, number> = { strength: 5, cardio: 7, flexibility: 2.3 };

export function WorkoutLogger({
  today,
  defaultDate,
  defaultExerciseId,
  exercises,
  weightKg,
  age,
  sex,
}: {
  today: string;
  defaultDate: string;
  defaultExerciseId: string | null;
  exercises: LoggerExercise[];
  weightKg: number;
  age: number | null;
  sex: "female" | "male" | "unspecified";
}) {
  const router = useRouter();
  const initial = defaultExerciseId ? exercises.find((e) => e.id === defaultExerciseId) ?? null : null;

  const [mode, setMode] = useState<"library" | "custom">(initial ? "library" : "library");
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | Category>("all");
  const [selected, setSelected] = useState<LoggerExercise | null>(initial);

  const [customName, setCustomName] = useState("");
  const [customCategory, setCustomCategory] = useState<Category>("cardio");

  const [date, setDate] = useState(defaultDate);
  const [duration, setDuration] = useState("30");
  const [intensity, setIntensity] = useState<Intensity>("moderate");
  const [sets, setSets] = useState("");
  const [reps, setReps] = useState("");
  const [weight, setWeight] = useState("");
  const [avgHr, setAvgHr] = useState("");
  const [notes, setNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises
      .filter((e) => (categoryFilter === "all" ? true : e.category === categoryFilter))
      .filter((e) => {
        if (!q) return true;
        return e.name.toLowerCase().includes(q) || e.equipment.toLowerCase().includes(q);
      })
      .slice(0, 40);
  }, [exercises, query, categoryFilter]);

  const minutes = Number(duration);
  const validMinutes = Number.isFinite(minutes) && minutes >= 1 && minutes <= 600;
  const hrNum = avgHr.trim() === "" ? null : Number(avgHr);
  const validHr = hrNum == null || (Number.isFinite(hrNum) && hrNum >= 40 && hrNum <= 230);

  const activeCategory: Category = mode === "library" ? selected?.category ?? "cardio" : customCategory;
  const activeMet = mode === "library" ? selected?.met ?? FALLBACK_MET[activeCategory] : FALLBACK_MET[activeCategory];
  const usesHr = hrNum != null && validHr && age != null;
  let previewKcal = 0;
  if (validMinutes) {
    if (usesHr && hrNum != null && age != null) {
      previewKcal = Math.round(burnFromHeartRate(hrNum, weightKg, age, sex) * minutes);
    } else {
      previewKcal = estimateBurn(activeMet, weightKg, minutes, intensity);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === "library" && !selected) {
      setError("Pick an exercise from the library, or switch to a custom activity.");
      return;
    }
    if (mode === "custom" && customName.trim().length < 2) {
      setError("Give the activity a name (at least 2 characters).");
      return;
    }
    if (!validMinutes) {
      setError("Enter a duration between 1 and 600 minutes.");
      return;
    }
    if (!validHr) {
      setError("Average heart rate must be between 40 and 230 bpm, or left blank.");
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        date,
        duration_min: Math.round(minutes),
        intensity,
        notes: notes.trim() || null,
        avg_hr: hrNum != null ? Math.round(hrNum) : null,
        sets: sets.trim() === "" ? null : Number(sets),
        reps: reps.trim() === "" ? null : Number(reps),
        weight_kg: weight.trim() === "" ? null : Number(weight),
      };
      if (mode === "library" && selected) {
        payload.exercise_id = selected.id;
      } else {
        payload.name = customName.trim();
        payload.category = customCategory;
      }
      const res = await fetch("/api/workouts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Could not save the workout.");
        return;
      }
      router.push("/workouts?saved=1");
      router.refresh();
    } catch {
      setError("Network problem — check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="builder-grid" onSubmit={submit}>
      <div className="builder-col">
        <section className="card log-panel">
          <div>
            <div className="card-label">Activity</div>
            <h2 className="card-title">What did you do?</h2>
          </div>
          <div className="chip-row" role="tablist" aria-label="Activity source">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "library"}
              className={`chip${mode === "library" ? " active" : ""}`}
              onClick={() => setMode("library")}
            >
              From exercise library
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "custom"}
              className={`chip${mode === "custom" ? " active" : ""}`}
              onClick={() => setMode("custom")}
            >
              Custom activity
            </button>
          </div>

          {mode === "library" ? (
            <>
              <div className="form-grid">
                <div className="field">
                  <label className="label" htmlFor="workout-search">
                    Search exercises
                  </label>
                  <input
                    id="workout-search"
                    className="input"
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="e.g. squat, row, run, stretch"
                    autoComplete="off"
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor="workout-category">
                    Category
                  </label>
                  <select
                    id="workout-category"
                    className="select"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value as "all" | Category)}
                  >
                    <option value="all">All categories</option>
                    <option value="strength">Strength</option>
                    <option value="cardio">Cardio</option>
                    <option value="flexibility">Flexibility</option>
                  </select>
                </div>
              </div>

              <div className="food-search-results" role="listbox" aria-label="Exercise results">
                {filtered.length === 0 ? (
                  <div className="empty">
                    <b>No exercises match</b>
                    Try a different word or switch to a custom activity.
                  </div>
                ) : (
                  filtered.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      role="option"
                      aria-selected={selected?.id === ex.id}
                      className="search-result"
                      style={selected?.id === ex.id ? { background: "var(--lime-soft)" } : undefined}
                      onClick={() => setSelected(ex)}
                    >
                      <span>
                        <span className="search-result-name">{ex.name}</span>
                        <span className="search-result-meta" style={{ display: "block" }}>
                          {CATEGORY_LABEL[ex.category]} · {ex.equipment} · MET {ex.met}
                        </span>
                      </span>
                      {selected?.id === ex.id ? <Icon name="check" size={17} /> : null}
                    </button>
                  ))
                )}
              </div>

              {selected ? (
                <div className="portion-picker">
                  <div className="row-between wrap">
                    <div>
                      <div className="strong">{selected.name}</div>
                      <div className="tiny muted">
                        {CATEGORY_LABEL[selected.category]} · {selected.equipment}
                      </div>
                    </div>
                    <Link href={`/exercises/${selected.id}`} className="btn btn-soft btn-sm">
                      Form guide
                      <Icon name="arrowRight" size={15} />
                    </Link>
                  </div>
                </div>
              ) : (
                <p className="hint">Pick an exercise to use its MET value, or check the form guide for instructions.</p>
              )}
            </>
          ) : (
            <div className="form-grid">
              <div className="field">
                <label className="label" htmlFor="custom-name">
                  Activity name
                </label>
                <input
                  id="custom-name"
                  className="input"
                  type="text"
                  maxLength={80}
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g. Cycling commute, Yoga class, Football"
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="custom-category">
                  Category
                </label>
                <select id="custom-category" className="select" value={customCategory} onChange={(e) => setCustomCategory(e.target.value as Category)}>
                  <option value="cardio">Cardio</option>
                  <option value="strength">Strength</option>
                  <option value="flexibility">Flexibility</option>
                </select>
              </div>
            </div>
          )}
        </section>

        <section className="card log-panel">
          <div>
            <div className="card-label">Session details</div>
            <h2 className="card-title">Duration and effort</h2>
          </div>
          <div className="form-grid-3">
            <div className="field">
              <label className="label" htmlFor="workout-date">
                Date
              </label>
              <input id="workout-date" className="input" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div className="field">
              <label className="label" htmlFor="workout-duration">
                Duration (minutes)
              </label>
              <input
                id="workout-duration"
                className="input"
                type="number"
                inputMode="numeric"
                min={1}
                max={600}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label className="label" htmlFor="workout-hr">
                Avg heart rate (bpm, optional)
              </label>
              <input
                id="workout-hr"
                className="input"
                type="number"
                inputMode="numeric"
                min={40}
                max={230}
                value={avgHr}
                onChange={(e) => setAvgHr(e.target.value)}
                placeholder="e.g. 132"
              />
            </div>
          </div>

          <div className="field">
            <span className="label">Intensity</span>
            <div className="radio-cards" role="radiogroup" aria-label="Intensity">
              {(Object.keys(INTENSITY_FACTORS) as Intensity[]).map((key) => (
                <label key={key} className="radio-card">
                  <input type="radio" name="intensity" value={key} checked={intensity === key} onChange={() => setIntensity(key)} />
                  <span>
                    <b>{INTENSITY_FACTORS[key].label}</b>
                    <small>{INTENSITY_FACTORS[key].description}</small>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-grid-3">
            <div className="field">
              <label className="label" htmlFor="workout-sets">
                Sets (optional)
              </label>
              <input id="workout-sets" className="input" type="number" inputMode="numeric" min={0} max={60} value={sets} onChange={(e) => setSets(e.target.value)} placeholder="3" />
            </div>
            <div className="field">
              <label className="label" htmlFor="workout-reps">
                Reps (optional)
              </label>
              <input id="workout-reps" className="input" type="number" inputMode="numeric" min={0} max={500} value={reps} onChange={(e) => setReps(e.target.value)} placeholder="10" />
            </div>
            <div className="field">
              <label className="label" htmlFor="workout-weight">
                Weight (kg, optional)
              </label>
              <input id="workout-weight" className="input" type="number" inputMode="decimal" min={0} max={1000} step="0.5" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="20" />
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="workout-notes">
              Notes (optional)
            </label>
            <textarea
              id="workout-notes"
              className="textarea"
              maxLength={300}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="How it felt, route, class name…"
            />
          </div>

          <div className="burn-preview" aria-live="polite">
            <div>
              <div className="card-label" style={{ color: "var(--text-on-dark-muted)" }}>
                Estimated burn
              </div>
              <div className="tiny" style={{ color: "var(--text-on-dark-muted)" }}>
                {usesHr ? "Keytel heart-rate equation" : `MET ${activeMet} × intensity factor`} · {weightKg} kg
              </div>
            </div>
            <b>{validMinutes ? `${previewKcal} kcal` : "—"}</b>
          </div>
        </section>
      </div>

      <aside className="builder-col">
        <section className="card">
          <div className="card-label">Heart rate</div>
          <div style={{ marginTop: 10 }}>
            <HeartRateMonitor
              age={age}
              compact
              onAverage={(avg) => setAvgHr(String(avg))}
            />
          </div>
        </section>

        <section className="card card-soft">
          <div className="card-label">Summary</div>
          <div className="stack-sm" style={{ marginTop: 10, fontSize: 13 }}>
            <div className="row-between">
              <span className="muted">Activity</span>
              <strong style={{ textAlign: "right" }}>
                {mode === "library" ? selected?.name ?? "Not selected" : customName.trim() || "Custom activity"}
              </strong>
            </div>
            <div className="row-between">
              <span className="muted">Duration</span>
              <strong>{validMinutes ? `${Math.round(minutes)} min` : "—"}</strong>
            </div>
            <div className="row-between">
              <span className="muted">Intensity</span>
              <strong>{INTENSITY_FACTORS[intensity].label}</strong>
            </div>
            <div className="row-between">
              <span className="muted">Est. calories</span>
              <strong>{validMinutes ? `${previewKcal} kcal` : "—"}</strong>
            </div>
          </div>
          <button type="submit" className="btn btn-primary btn-block btn-lg" style={{ marginTop: 16 }} disabled={saving}>
            {saving ? "Saving workout…" : "Save workout"}
            {!saving ? <Icon name="check" size={18} /> : null}
          </button>
          {error ? (
            <div className="error-box" role="alert" style={{ marginTop: 10 }}>
              {error}
            </div>
          ) : null}
          <p className="hint" style={{ marginTop: 10 }}>
            Calories are recalculated on the server with your latest logged weight. Sets, reps and weight are optional — useful for tracking strength progress.
          </p>
        </section>
      </aside>
    </form>
  );
}
