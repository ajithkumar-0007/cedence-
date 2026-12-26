"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "./icons";

export type PrivacyValues = {
  discoverable: boolean;
  share_workouts: boolean;
  share_weight: boolean;
  share_leaderboard: boolean;
};

const TOGGLES: { key: keyof PrivacyValues; label: string; description: string }[] = [
  {
    key: "discoverable",
    label: "Let others find me",
    description: "Your name and username appear in friend search. Turn this off to stay private.",
  },
  {
    key: "share_workouts",
    label: "Share workouts with friends",
    description: "Friends see your weekly workout count, active days and minutes on their friends list.",
  },
  {
    key: "share_weight",
    label: "Share weight with friends",
    description: "Friends can see your latest weight and recent change.",
  },
  {
    key: "share_leaderboard",
    label: "Appear on challenge leaderboards",
    description: "Your name shows next to your progress in challenges you join.",
  },
];

export function PrivacyForm({ initial }: { initial: PrivacyValues }) {
  const router = useRouter();
  const [values, setValues] = useState<PrivacyValues>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function save(next: PrivacyValues) {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch("/api/privacy", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(next),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Could not save privacy settings.");
        setValues(values);
        return;
      }
      setValues(next);
      setSaved(true);
      router.refresh();
    } catch {
      setError("Network problem — check your connection and try again.");
      setValues(values);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack-sm">
      {TOGGLES.map((t) => (
        <div key={t.key} className="toggle-row">
          <div>
            <label className="strong" htmlFor={`privacy-${t.key}`}>
              {t.label}
            </label>
            <div className="tiny muted">{t.description}</div>
          </div>
          <input
            id={`privacy-${t.key}`}
            className="switch"
            type="checkbox"
            role="switch"
            checked={values[t.key]}
            disabled={busy}
            onChange={(e) => {
              const next = { ...values, [t.key]: e.target.checked };
              setValues(next);
              save(next);
            }}
          />
        </div>
      ))}
      {saved ? (
        <div className="success-box" role="status">
          Privacy settings saved.
        </div>
      ) : null}
      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : null}
    </div>
  );
}

export function DeleteAccountForm({ username }: { username: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!password) {
      setError("Enter your password to confirm.");
      return;
    }
    if (!window.confirm("Delete your account and all health logs? This cannot be undone.")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Could not delete the account.");
        return;
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network problem — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="stack-sm">
      <div className="field">
        <label className="label" htmlFor="delete-password">
          Confirm your password
        </label>
        <input
          id="delete-password"
          className="input"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder={`Password for @${username}`}
          disabled={busy}
          required
        />
      </div>
      <div>
        <button type="submit" className="btn btn-danger-solid" disabled={busy}>
          <Icon name="trash" size={15} />
          {busy ? "Deleting…" : "Delete my account"}
        </button>
      </div>
      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : null}
    </form>
  );
}
