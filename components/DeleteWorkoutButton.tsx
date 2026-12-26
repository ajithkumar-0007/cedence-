"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "./icons";

export function DeleteWorkoutButton({ workoutId, name }: { workoutId: number; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/workouts/${workoutId}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not delete the workout.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network problem — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="row">
      <button type="button" className="btn-icon" onClick={remove} disabled={busy} aria-label={`Delete workout ${name}`} title="Delete workout">
        <Icon name="trash" size={17} />
      </button>
      {error ? (
        <span className="error-box" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
