"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ACTIVITY_LEVELS,
  calcCaloriePlan,
  defaultWaterTargetMl,
  GOALS,
  MACRO_PRESETS,
  macroTargets,
  RATE_OPTIONS,
  type ActivityLevel,
  type Goal,
  type Sex,
} from "@/lib/health";
import { Icon } from "./icons";

export type ProfileInitial = {
  age: number | null;
  sex: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  activity_level: string | null;
  goal: string | null;
  rate_kg_per_week: number | null;
  macro_preset: string;
  protein_pct: number;
  carbs_pct: number;
  fat_pct: number;
  target_weight_kg: number | null;
  weekly_workout_target: number;
  water_target_ml: number;
};

const DEFAULT_RATE: Record<Goal, number> = { lose: 0.5, maintain: 0, gain: 0.25 };

export function ProfileForm({ initial, mode }: { initial: ProfileInitial; mode: "onboarding" | "settings" }) {
  const router = useRouter();
  const [age, setAge] = useState(initial.age != null ? String(initial.age) : "");
  const [sex, setSex] = useState<Sex>((initial.sex as Sex) ?? "female");
  const [height, setHeight] = useState(initial.height_cm != null ? String(initial.height_cm) : "");
  const [weight, setWeight] = useState(initial.weight_kg != null ? String(initial.weight_kg) : "");
  const [activity, setActivity] = useState<ActivityLevel>((initial.activity_level as ActivityLevel) ?? "moderate");
  const [goal, setGoal] = useState<Goal>((initial.goal as Goal) ?? "maintain");
  const [rate, setRate] = useState<number>(initial.rate_kg_per_week ?? DEFAULT_RATE[(initial.goal as Goal) ?? "maintain"]);
  const [preset, setPreset] = useState<string>(initial.macro_preset || "balanced");
  const [custom, setCustom] = useState({ protein: initial.protein_pct || 30, carbs: initial.carbs_pct || 40, fat: initial.fat_pct || 30 });
  const [targetWeight, setTargetWeight] = useState(initial.target_weight_kg != null ? String(initial.target_weight_kg) : "");
  const [weeklyTarget, setWeeklyTarget] = useState(String(initial.weekly_workout_target || 3));
  const [water, setWater] = useState(initial.water_target_ml ? String(initial.water_target_ml) : "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (mode !== "onboarding") return;
    try {
      const raw = window.sessionStorage.getItem("cadence-plan");
      if (!raw) return;
      const p = JSON.parse(raw) as Partial<Record<string, string | number>>;
      if (p.age) setAge(String(p.age));
      if (p.sex) setSex(p.sex as Sex);
      if (p.height) setHeight(String(p.height));
      if (p.weight) setWeight(String(p.weight));
      if (p.activity) setActivity(p.activity as ActivityLevel);
      if (p.goal) {
        const g = p.goal as Goal;
        setGoal(g);
        if (p.rate != null && RATE_OPTIONS[g].includes(Number(p.rate))) setRate(Number(p.rate));
        else setRate(DEFAULT_RATE[g]);
      }
      if (p.preset) setPreset(String(p.preset));
    } catch {
      // Ignore unreadable draft plan.
    }
  }, [mode]);

  function chooseGoal(g: Goal) {
    setGoal(g);
    if (!RATE_OPTIONS[g].includes(rate)) setRate(DEFAULT_RATE[g]);
  }

  const split = useMemo(() => {
    if (preset === "custom") return custom;
    const p = MACRO_PRESETS.find((x) => x.id === preset) ?? MACRO_PRESETS[0];
    return { protein: p.protein, carbs: p.carbs, fat: p.fat };
  }, [preset, custom]);

  const ageN = Number(age);
  const heightN = Number(height);
  const weightN = Number(weight);
  const validBase =
    Number.isFinite(ageN) && ageN >= 13 && ageN <= 110 &&
    Number.isFinite(heightN) && heightN >= 120 && heightN <= 250 &&
    Number.isFinite(weightN) && weightN >= 30 && weightN <= 350;

  const plan = validBase
    ? calcCaloriePlan({ weightKg: weightN, heightCm: heightN, age: ageN, sex, activity, goal, rateKgPerWeek: rate })
    : null;
  const macros = plan ? macroTargets(plan.targetKcal, split) : null;
  const waterDefault = validBase ? defaultWaterTargetMl(weightN) : 2500;
  const splitSum = split.protein + split.carbs + split.fat;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    if (!validBase) {
      setError("Enter an age (13–110), height (120–250 cm) and weight (30–350 kg).");
      return;
    }
    if (preset === "custom" && splitSum !== 100) {
      setError("Custom macro percentages must add up to 100%.");
      return;
    }
    const weeklyN = Number(weeklyTarget);
    if (!Number.isInteger(weeklyN) || weeklyN < 1 || weeklyN > 14) {
      setError("Weekly workout target must be between 1 and 14.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          age: ageN,
          sex,
          height_cm: heightN,
          weight_kg: weightN,
          activity_level: activity,
          goal,
          rate_kg_per_week: rate,
          macro_preset: preset,
          protein_pct: split.protein,
          carbs_pct: split.carbs,
          fat_pct: split.fat,
          target_weight_kg: targetWeight === "" ? null : Number(targetWeight),
          weekly_workout_target: weeklyN,
          water_target_ml: water === "" ? undefined : Number(water),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not save your plan.");
        return;
      }
      if (mode === "onboarding") {
        try {
          window.sessionStorage.removeItem("cadence-plan");
        } catch {
          // ignore
        }
        router.push("/dashboard");
        router.refresh();
      } else {
        setSaved(true);
        router.refresh();
      }
    } catch {
      setError("Network problem — check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="profile-grid" onSubmit={submit} noValidate>
      <div className="stack">
        <section className="card stack">
          <div>
            <div className="card-label">01 · About you</div>
            <h2 className="card-title" style={{ fontSize: 24, marginTop: 6 }}>Your body basics</h2>
            <p className="hint mt-1">Used for the Mifflin-St Jeor resting energy equation. Nothing here is shared with other members.</p>
          </div>
          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor="pf-age">Age</label>
              <div className="input-suffix">
                <input id="pf-age" className="input" type="number" inputMode="numeric" min={13} max={110} value={age} onChange={(e) => setAge(e.target.value)} placeholder="30" required />
                <span className="suffix">years</span>
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor="pf-sex">Sex used for the formula</label>
              <select id="pf-sex" className="select" value={sex} onChange={(e) => setSex(e.target.value as Sex)}>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="unspecified">Prefer not to say</option>
              </select>
              <span className="hint">Mifflin-St Jeor uses different constants; “prefer not to say” uses their midpoint.</span>
            </div>
            <div className="field">
              <label className="label" htmlFor="pf-height">Height</label>
              <div className="input-suffix">
                <input id="pf-height" className="input" type="number" inputMode="decimal" min={120} max={250} step="0.5" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="170" required />
                <span className="suffix">cm</span>
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor="pf-weight">Current weight</label>
              <div className="input-suffix">
                <input id="pf-weight" className="input" type="number" inputMode="decimal" min={30} max={350} step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="70" required />
                <span className="suffix">kg</span>
              </div>
              <span className="hint">Log regular weigh-ins on Progress; your latest weight drives targets and burn estimates.</span>
            </div>
          </div>
        </section>

        <section className="card stack">
          <div>
            <div className="card-label">02 · Movement & goal</div>
            <h2 className="card-title" style={{ fontSize: 24, marginTop: 6 }}>How active are you, and where are you headed?</h2>
          </div>
          <div className="field">
            <label className="label" htmlFor="pf-activity">Typical activity level</label>
            <select id="pf-activity" className="select" value={activity} onChange={(e) => setActivity(e.target.value as ActivityLevel)}>
              {ACTIVITY_LEVELS.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label} — {a.description}
                </option>
              ))}
            </select>
            <span className="hint">{ACTIVITY_LEVELS.find((a) => a.value === activity)?.description}. This multiplies your BMR by {ACTIVITY_LEVELS.find((a) => a.value === activity)?.factor}.</span>
          </div>
          <div className="field">
            <span className="label" id="pf-goal-label">Your goal</span>
            <div className="radio-cards" role="radiogroup" aria-labelledby="pf-goal-label">
              {GOALS.map((g) => (
                <label key={g.value} className="radio-card">
                  <input type="radio" name="goal" checked={goal === g.value} onChange={() => chooseGoal(g.value)} />
                  <span>
                    <b>{g.label}</b>
                    <small>{g.description}</small>
                  </span>
                </label>
              ))}
            </div>
          </div>
          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor="pf-rate">Pace</label>
              {goal === "maintain" ? (
                <input id="pf-rate" className="input" value="Maintenance — no weekly change" disabled readOnly />
              ) : (
                <select id="pf-rate" className="select" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
                  {RATE_OPTIONS[goal].map((r) => (
                    <option key={r} value={r}>
                      {r} kg per week {r === 1 ? "(aggressive)" : r === 0.25 ? "(gentle)" : ""}
                    </option>
                  ))}
                </select>
              )}
              <span className="hint">Uses about 7,700 kcal per kg of body weight. Deficits are capped at 25% and surpluses at 15% of maintenance.</span>
            </div>
            <div className="field">
              <label className="label" htmlFor="pf-target">Target weight <span className="muted">(optional)</span></label>
              <div className="input-suffix">
                <input id="pf-target" className="input" type="number" inputMode="decimal" min={30} max={350} step="0.1" value={targetWeight} onChange={(e) => setTargetWeight(e.target.value)} placeholder="65" />
                <span className="suffix">kg</span>
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor="pf-weekly">Workouts per week</label>
              <div className="input-suffix">
                <input id="pf-weekly" className="input" type="number" inputMode="numeric" min={1} max={14} value={weeklyTarget} onChange={(e) => setWeeklyTarget(e.target.value)} />
                <span className="suffix">sessions</span>
              </div>
            </div>
          </div>
        </section>

        <section className="card stack">
          <div>
            <div className="card-label">03 · Fuel & hydration</div>
            <h2 className="card-title" style={{ fontSize: 24, marginTop: 6 }}>Choose a macro split</h2>
          </div>
          <div className="preset-cards" role="radiogroup" aria-label="Macronutrient split">
            {MACRO_PRESETS.map((p) => (
              <label key={p.id} className="preset-card">
                <input type="radio" name="preset" checked={preset === p.id} onChange={() => setPreset(p.id)} />
                <span>
                  <b>{p.label}</b>
                  <em>
                    P {p.protein}% · C {p.carbs}% · F {p.fat}%
                  </em>
                  <small>{p.note}</small>
                </span>
              </label>
            ))}
            <label className="preset-card">
              <input type="radio" name="preset" checked={preset === "custom"} onChange={() => setPreset("custom")} />
              <span>
                <b>Custom</b>
                <em>Set your own percentages</em>
                <small>Each at least 10%, adding up to 100%</small>
              </span>
            </label>
          </div>
          {preset === "custom" ? (
            <div className="form-grid-3 keep-3">
              <div className="field">
                <label className="label" htmlFor="pf-pro">Protein %</label>
                <input id="pf-pro" className="input" type="number" min={10} max={80} value={custom.protein} onChange={(e) => setCustom({ ...custom, protein: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label className="label" htmlFor="pf-carb">Carbs %</label>
                <input id="pf-carb" className="input" type="number" min={10} max={80} value={custom.carbs} onChange={(e) => setCustom({ ...custom, carbs: Number(e.target.value) })} />
              </div>
              <div className="field">
                <label className="label" htmlFor="pf-fat">Fat %</label>
                <input id="pf-fat" className="input" type="number" min={10} max={80} value={custom.fat} onChange={(e) => setCustom({ ...custom, fat: Number(e.target.value) })} />
              </div>
              <div className={`small ${splitSum === 100 ? "muted" : ""}`} style={{ gridColumn: "1 / -1", color: splitSum === 100 ? undefined : "var(--red)", fontWeight: 600 }}>
                Total: {splitSum}% {splitSum === 100 ? "— looks good" : "— must equal 100%"}
              </div>
            </div>
          ) : null}
          <div className="field">
            <label className="label" htmlFor="pf-water">Daily water goal</label>
            <div className="input-suffix" style={{ maxWidth: 260 }}>
              <input id="pf-water" className="input" type="number" inputMode="numeric" min={500} max={8000} step={50} value={water} onChange={(e) => setWater(e.target.value)} placeholder={String(waterDefault)} />
              <span className="suffix">ml</span>
            </div>
            <span className="hint">Leave blank to use 35 ml per kg of body weight ({waterDefault} ml at your current weight).</span>
          </div>
        </section>

        {error ? (
          <div className="error-box" role="alert">
            {error}
          </div>
        ) : null}
        {saved ? (
          <div className="success-box" role="status">
            Plan saved. Your daily target is now {plan?.targetKcal} kcal.
          </div>
        ) : null}
        <div className="row wrap">
          <button className="btn btn-accent btn-lg" type="submit" disabled={saving}>
            <Icon name="check" size={18} />
            {saving ? "Saving…" : mode === "onboarding" ? "Build my plan" : "Save plan changes"}
          </button>
          {mode === "onboarding" ? <span className="hint">You can change any of this later in Settings.</span> : null}
        </div>
      </div>

      <aside className="plan-preview" aria-live="polite">
        <div className="card card-dark">
          <div className="card-label">Your daily target</div>
          <div className="plan-big">
            {plan ? plan.targetKcal.toLocaleString() : "—"}
            <small>kcal</small>
          </div>
          <p className="hero-message">
            {plan
              ? goal === "lose"
                ? `About ${Math.abs(plan.adjustmentKcal)} kcal below maintenance — a steady pace for losing fat.`
                : goal === "gain"
                ? `About ${plan.adjustmentKcal} kcal above maintenance to support muscle gain.`
                : "Set to match your estimated maintenance needs."
              : "Fill in your body basics to see your plan."}
          </p>
          <ul className="plan-list">
            <li><span className="muted">Maintenance (TDEE)</span><span className="num">{plan ? `${plan.tdee} kcal` : "—"}</span></li>
            <li><span className="muted">Resting rate (BMR)</span><span className="num">{plan ? `${plan.bmr} kcal` : "—"}</span></li>
            <li><span className="muted">Daily adjustment</span><span className="num">{plan ? `${plan.adjustmentKcal > 0 ? "+" : ""}${plan.adjustmentKcal} kcal` : "—"}</span></li>
            <li><span className="muted">Protein</span><span className="num">{macros ? `${macros.protein} g` : "—"}</span></li>
            <li><span className="muted">Carbs</span><span className="num">{macros ? `${macros.carbs} g` : "—"}</span></li>
            <li><span className="muted">Fat</span><span className="num">{macros ? `${macros.fat} g` : "—"}</span></li>
            <li><span className="muted">Water</span><span className="num">{water ? `${(Number(water) / 1000).toFixed(2)} L` : `${(waterDefault / 1000).toFixed(2)} L`}</span></li>
          </ul>
          {plan?.notes.map((note, i) => (
            <div key={i} className="warn-box tiny">{note}</div>
          ))}
        </div>
        <div className="card-soft small muted">
          <strong style={{ color: "var(--ink)" }}>How it works.</strong> BMR from Mifflin-St Jeor, multiplied by your activity factor, adjusted for your goal and capped for safety. Targets are educational estimates, not medical advice — check with a clinician before big changes, especially with a health condition, pregnancy or medications.
        </div>
      </aside>
    </form>
  );
}
