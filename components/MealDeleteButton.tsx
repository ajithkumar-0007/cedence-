"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "./icons";

export function MealDeleteButton({ mealId, mealName, compact = false }: { mealId: number; mealName: string; compact?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!window.confirm(`Delete “${mealName}” from your log?`)) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/meals/${mealId}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Could not delete the meal.");
        return;
      }
      router.refresh();
    } catch {
      setError("Network problem — try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span style={{ display: "inline-flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
      <button
        type="button"
        className={compact ? "icon-btn" : "btn btn-ghost btn-sm"}
        onClick={remove}
        disabled={busy}
        aria-label={`Delete ${mealName}`}
        title="Delete meal"
      >
        <Icon name="trash" size={15} />
        {!compact && <span>{busy ? "Deleting…" : "Delete"}</span>}
      </button>
      {error && <span className="error-box" role="alert">{error}</span>}
    </span>
  );
}
