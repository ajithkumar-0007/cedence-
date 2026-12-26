"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "./icons";

const QUICK_AMOUNTS = [250, 500, 750];

export function WaterWidget({
  date,
  totalMl,
  targetMl,
  lastLogId,
}: {
  date: string;
  totalMl: number;
  targetMl: number;
  lastLogId: number | null;
}) {
  const router = useRouter();
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pct = targetMl > 0 ? Math.min(100, Math.round((totalMl / targetMl) * 100)) : 0;
  const remaining = Math.max(0, targetMl - totalMl);

  async function add(amount: number, entryDate = date) {
    setError(null);
    if (!Number.isFinite(amount) || amount < 50 || amount > 3000) {
      setError("Enter an amount between 50 and 3,000 ml.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/water", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ amount_ml: Math.round(amount), date: entryDate }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not save water.");
        return;
      }
      setCustom("");
      router.refresh();
    } catch {
      setError("Network problem — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function undo() {
    if (!lastLogId) return;
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/water/${lastLogId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not remove the last entry.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network problem — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function submitCustom(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(custom);
    if (custom.trim() === "" || !Number.isFinite(amount)) {
      setError("Enter an amount between 50 and 3,000 ml.");
      return;
    }
    add(amount);
  }

  return (
    <div className="stack-sm">
      <div className="row-between">
        <div className="card-label">Hydration</div>
        <span className="badge badge-blue">
          <Icon name="droplet" size={13} />
          {pct}%
        </span>
      </div>
      <div>
        <span className="water-amount">{totalMl.toLocaleString()}</span>
        <span className="muted small"> / {targetMl.toLocaleString()} ml</span>
      </div>
      <div className="meter blue" role="progressbar" aria-valuemin={0} aria-valuemax={targetMl} aria-valuenow={Math.min(totalMl, targetMl)} aria-label="Water progress">
        <span style={{ width: `${pct}%` }} />
      </div>
      <div className="tiny muted">{remaining > 0 ? `${remaining.toLocaleString()} ml to your goal` : "Daily water goal reached"}</div>
      <div className="chip-row">
        {QUICK_AMOUNTS.map((ml) => (
          <button key={ml} type="button" className="chip" disabled={busy} onClick={() => add(ml, date)}>
            +{ml} ml
          </button>
        ))}
      </div>
      <form className="weight-form" onSubmit={submitCustom}>
        <div className="field">
          <label className="label" htmlFor="water-custom">
            Custom amount (ml)
          </label>
          <input
            id="water-custom"
            className="input"
            type="number"
            inputMode="numeric"
            min={50}
            max={3000}
            step={50}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="330"
            disabled={busy}
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          <Icon name="plus" size={16} />
          Add
        </button>
      </form>
      {lastLogId ? (
        <button type="button" className="btn-link tiny" disabled={busy} onClick={undo}>
          Undo last entry
        </button>
      ) : null}
      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : null}
    </div>
  );
}
