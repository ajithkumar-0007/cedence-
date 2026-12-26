"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "./icons";

export function WeightLogForm({
  today,
  latestKg,
  showDate = false,
}: {
  today: string;
  latestKg: number | null;
  showDate?: boolean;
}) {
  const router = useRouter();
  const [weight, setWeight] = useState(latestKg != null ? String(Math.round(latestKg * 10) / 10) : "");
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    const value = Number(weight);
    if (!Number.isFinite(value) || value < 30 || value > 350) {
      setError("Enter a weight between 30 and 350 kg.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/weight", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ weight_kg: value, date: date || today }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not save your weight.");
        return;
      }
      setSaved(true);
      router.refresh();
    } catch {
      setError("Network problem — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack-sm" onSubmit={submit}>
      <div className="weight-form">
        <div className="field">
          <label className="label" htmlFor={showDate ? "weight-kg-full" : "weight-kg"}>
            Weight (kg)
          </label>
          <input
            id={showDate ? "weight-kg-full" : "weight-kg"}
            className="input"
            type="number"
            inputMode="decimal"
            min={30}
            max={350}
            step="0.1"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            placeholder="70.0"
            required
            disabled={busy}
          />
        </div>
        {showDate ? (
          <div className="field">
            <label className="label" htmlFor="weight-date">
              Date
            </label>
            <input id="weight-date" className="input" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required disabled={busy} />
          </div>
        ) : null}
        <button className="btn btn-primary" type="submit" disabled={busy}>
          <Icon name="scale" size={16} />
          {busy ? "Saving…" : "Log weight"}
        </button>
      </div>
      {saved ? (
        <div className="success-box" role="status">
          Weight saved.
        </div>
      ) : null}
      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : null}
    </form>
  );
}
