"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { estimateBurn, INTENSITY_FACTORS, type Intensity } from "@/lib/health";
import { Icon } from "./icons";

export function ExerciseLogPanel({
  exercise,
  weightKg,
  today,
}: {
  exercise: { id: string; name: string; met: number };
  weightKg: number | null;
  today: string;
}) {
  const router = useRouter();
  const [date, setDate] = useState(today);
  const [duration, setDuration] = useState("20");
  const [intensity, setIntensity] = useState<Intensity>("moderate");
  const [sets, setSets] = useState("");
  const [reps, setReps] = useState("");
  const [load, setLoad] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ kcal: number; formula: string } | null>(null);

  const minutes = Number(duration);
  const validMinutes = Number.isFinite(minutes) && minutes >= 1 && minutes <= 600;
  const weight = weightKg ?? 70;
  const estimate = validMinutes ? estimateBurn(exercise.met, weight, minutes, intensity) : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!validMinutes) {
      setError("Enter a duration between 1 and 600 minutes.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/workouts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          exercise_id: exercise.id,
          date,
          duration_min: Number(duration),
          intensity,
          sets: sets === "" ? null : Number(sets),
          reps: reps === "" ? null : Number(reps),
          weight_kg: load === "" ? null : Number(load),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not save the workout.");
        return;
      }
      setSaved({ kcal: data.kcal, formula: data.formula });
      router.refresh();
    } catch {
      setError("Network problem — check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="log-panel" onSubmit={submit}>
      <div className="row-between">
        <div>
          <div className="card-title">Log this exercise</div>
          <div className="hint">Burn is estimated from duration, intensity and your body weight{weightKg ? "" : " (70 kg placeholder until you add yours)"}.</div>
        </div>
      </div>
      {saved ? (
        <div className="success-box" role="status">
          <strong>Saved — about {saved.kcal} kcal burned.</strong>
          <div className="tiny mt-1">{saved.formula}</div>
          <div className="row wrap mt-2">
            <Link href="/workouts" className="btn btn-primary btn-sm">
              View workout log
            </Link>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSaved(null)}>
              Log another
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="form-grid">
            <div className="field">
              <label className="label" htmlFor="log-date">
                Date
              </label>
              <input id="log-date" className="input" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div className="field">
              <label className="label" htmlFor="log-duration">
                Duration (minutes)
              </label>
              <input id="log-duration" className="input" type="number" inputMode="numeric" min={1} max={600} value={duration} onChange={(e) => setDuration(e.target.value)} required />
            </div>
          </div>
          <div className="field">
            <span className="label" id="log-intensity-label">
              Intensity
            </span>
            <div className="seg" role="group" aria-labelledby="log-intensity-label">
              {(Object.keys(INTENSITY_FACTORS) as Intensity[]).map((key) => (
                <button key={key} type="button" aria-pressed={intensity === key} onClick={() => setIntensity(key)}>
                  {INTENSITY_FACTORS[key].label}
                </button>
              ))}
            </div>
            <span className="hint">{INTENSITY_FACTORS[intensity].description}</span>
          </div>
          <div className="form-grid-3 keep-3">
            <div className="field">
              <label className="label" htmlFor="log-sets">
                Sets <span className="muted">(optional)</span>
              </label>
              <input id="log-sets" className="input" type="number" inputMode="numeric" min={0} max={60} value={sets} onChange={(e) => setSets(e.target.value)} placeholder="3" />
            </div>
            <div className="field">
              <label className="label" htmlFor="log-reps">
                Reps <span className="muted">(optional)</span>
              </label>
              <input id="log-reps" className="input" type="number" inputMode="numeric" min={0} max={500} value={reps} onChange={(e) => setReps(e.target.value)} placeholder="10" />
            </div>
            <div className="field">
              <label className="label" htmlFor="log-load">
                Load kg <span className="muted">(optional)</span>
              </label>
              <input id="log-load" className="input" type="number" inputMode="decimal" min={0} max={1000} step="0.5" value={load} onChange={(e) => setLoad(e.target.value)} placeholder="20" />
            </div>
          </div>
          {error ? (
            <div className="error-box" role="alert">
              {error}
            </div>
          ) : null}
          <div className="row-between wrap">
            <div className="num">
              <span className="muted small">Estimated burn </span>
              <strong style={{ fontFamily: "var(--font-display)", fontSize: 22 }}>≈ {estimate} kcal</strong>
            </div>
            <button className="btn btn-accent" type="submit" disabled={saving}>
              <Icon name="check" size={18} />
              {saving ? "Saving…" : "Save workout"}
            </button>
          </div>
        </>
      )}
    </form>
  );
}
