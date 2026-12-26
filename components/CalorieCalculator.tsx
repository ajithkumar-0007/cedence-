"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ACTIVITY_LEVELS,
  calcCaloriePlan,
  bmi,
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

export function CalorieCalculator() {
  const [age, setAge] = useState(30);
  const [sex, setSex] = useState<Sex>("female");
  const [height, setHeight] = useState(168);
  const [weight, setWeight] = useState(68);
  const [activity, setActivity] = useState<ActivityLevel>("moderate");
  const [goal, setGoal] = useState<Goal>("maintain");
  const [rate, setRate] = useState(0.5);
  const [presetId, setPresetId] = useState<string>("balanced");

  const safe = { age: clamp(age, 13, 110), height: clamp(height, 120, 250), weight: clamp(weight, 30, 350) };
  const effectiveRate = RATE_OPTIONS[goal].includes(rate) ? rate : RATE_OPTIONS[goal][0];
  const plan = calcCaloriePlan({
    weightKg: safe.weight,
    heightCm: safe.height,
    age: safe.age,
    sex,
    activity,
    goal,
    rateKgPerWeek: effectiveRate,
  });
  const preset = MACRO_PRESETS.find((p) => p.id === presetId) ?? MACRO_PRESETS[0];
  const macros = macroTargets(plan.targetKcal, preset);
  const water = defaultWaterTargetMl(safe.weight);
  const bmiInfo = bmi(safe.weight, safe.height);

  function savePlan() {
    try {
      window.sessionStorage.setItem(
        "cadence-plan",
        JSON.stringify({
          age: safe.age,
          sex,
          height: safe.height,
          weight: safe.weight,
          activity,
          goal,
          rate: effectiveRate,
          preset: presetId,
        })
      );
    } catch {
      // sessionStorage may be unavailable in private contexts.
    }
  }

  const goalText =
    goal === "lose"
      ? `${Math.abs(plan.adjustmentKcal)} kcal below maintenance`
      : goal === "gain"
      ? `${plan.adjustmentKcal} kcal above maintenance`
      : "Matches your estimated maintenance";

  return (
    <div className="calc-grid">
      <div className="stack">
        <div className="form-grid">
          <div className="field">
            <label className="label" htmlFor="calc-age">Age</label>
            <input id="calc-age" className="input" type="number" inputMode="numeric" min={13} max={110} value={age} onChange={(e) => setAge(Number(e.target.value))} />
          </div>
          <div className="field">
            <label className="label" htmlFor="calc-sex">Sex used for the formula</label>
            <select id="calc-sex" className="select" value={sex} onChange={(e) => setSex(e.target.value as Sex)}>
              <option value="female">Female</option>
              <option value="male">Male</option>
              <option value="unspecified">Prefer not to say</option>
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="calc-height">Height (cm)</label>
            <input id="calc-height" className="input" type="number" inputMode="decimal" min={120} max={250} value={height} onChange={(e) => setHeight(Number(e.target.value))} />
          </div>
          <div className="field">
            <label className="label" htmlFor="calc-weight">Weight (kg)</label>
            <input id="calc-weight" className="input" type="number" inputMode="decimal" min={30} max={350} step="0.1" value={weight} onChange={(e) => setWeight(Number(e.target.value))} />
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="calc-activity">Activity level</label>
          <select id="calc-activity" className="select" value={activity} onChange={(e) => setActivity(e.target.value as ActivityLevel)}>
            {ACTIVITY_LEVELS.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label} — {a.description}
              </option>
            ))}
          </select>
        </div>
        <div className="form-grid">
          <div className="field">
            <label className="label" htmlFor="calc-goal">Goal</label>
            <select id="calc-goal" className="select" value={goal} onChange={(e) => setGoal(e.target.value as Goal)}>
              {GOALS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="label" htmlFor="calc-rate">Pace (kg per week)</label>
            <select id="calc-rate" className="select" value={effectiveRate} onChange={(e) => setRate(Number(e.target.value))} disabled={goal === "maintain"}>
              {RATE_OPTIONS[goal].map((r) => (
                <option key={r} value={r}>
                  {r === 0 ? "No change" : `${r} kg / week`}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="calc-preset">Macro split</label>
          <select id="calc-preset" className="select" value={presetId} onChange={(e) => setPresetId(e.target.value)}>
            {MACRO_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} — {p.protein}% protein / {p.carbs}% carbs / {p.fat}% fat
              </option>
            ))}
          </select>
        </div>
        <p className="hint">
          Estimates use the Mifflin-St Jeor resting energy equation and standard activity multipliers. Your body weight is {bmiInfo.value} BMI ({bmiInfo.label.toLowerCase()}). This is a starting point, not a medical prescription.
        </p>
      </div>

      <div className="calc-result" aria-live="polite">
        <div>
          <div className="card-label" style={{ color: "#4a542a" }}>Estimated daily calories</div>
          <div className="plan-big">
            {plan.targetKcal.toLocaleString()}
            <small>kcal</small>
          </div>
        </div>
        <div className="strong">{goalText}</div>
        <ul className="plan-list">
          <li><span className="muted">Maintenance (TDEE)</span><span className="num">{plan.tdee} kcal</span></li>
          <li><span className="muted">Resting rate (BMR)</span><span className="num">{plan.bmr} kcal</span></li>
          <li><span className="muted">Protein {preset.protein}%</span><span className="num">{macros.protein} g</span></li>
          <li><span className="muted">Carbs {preset.carbs}%</span><span className="num">{macros.carbs} g</span></li>
          <li><span className="muted">Fat {preset.fat}%</span><span className="num">{macros.fat} g</span></li>
          <li><span className="muted">Water suggestion</span><span className="num">{(water / 1000).toFixed(1)} L</span></li>
        </ul>
        {plan.notes.map((n, i) => (
          <p key={i} className="small" style={{ fontWeight: 600 }}>
            {n}
          </p>
        ))}
        <Link href="/signup" className="btn btn-primary btn-block btn-lg" onClick={savePlan}>
          Start with this plan
          <Icon name="arrowRight" size={18} />
        </Link>
        <p className="tiny" style={{ color: "#4a542a" }}>
          Your numbers are carried into sign-up — you can adjust everything later.
        </p>
      </div>
    </div>
  );
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n) || n <= 0) return min;
  return Math.min(max, Math.max(min, n));
}
