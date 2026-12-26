"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Icon } from "./icons";

type ImportResponse = {
  ok?: boolean;
  error?: string;
  source?: string;
  format?: string;
  importedDays?: number;
  skippedDays?: number;
  workoutsAdded?: number;
  weightsAdded?: number;
  totalDaysInFile?: number;
  workoutsInFile?: number;
  warnings?: string[];
  sample?: { date: string; steps: number | null; activeKcal: number | null; restingHr: number | null; sleepMin: number | null; weightKg: number | null }[];
};

export function WearableImport({ hasRecords }: { hasRecords: boolean }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResponse | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    if (!file) {
      setError("Choose a CSV, JSON or Apple Health export.xml file first.");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError("That file is larger than 25 MB. Trim the export or split it by month.");
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/wearables", { method: "POST", body: form });
      const data: ImportResponse = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(typeof data.error === "string" ? data.error : "Could not import that file.");
        return;
      }
      setResult(data);
      if (inputRef.current) inputRef.current.value = "";
      setFile(null);
      router.refresh();
    } catch {
      setError("Network problem — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function removeAll() {
    if (!window.confirm("Remove all imported wearable records? Imported workouts and weight entries stay in your logs.")) return;
    setRemoving(true);
    setError(null);
    try {
      const res = await fetch("/api/wearables", { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not remove imported data.");
        return;
      }
      setResult(null);
      router.refresh();
    } catch {
      setError("Network problem — check your connection and try again.");
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className="stack-sm">
      <form onSubmit={submit}>
        <label className={`dropzone${busy ? " busy" : ""}`} htmlFor="wearable-file">
          <span className="dropzone-icon" aria-hidden="true">
            <Icon name="upload" size={26} />
          </span>
          <span>
            <b>{file ? file.name : "Choose a tracker export file"}</b>
            <span className="tiny muted" style={{ display: "block", marginTop: 3 }}>
              CSV, JSON or Apple Health export.xml · up to 25 MB
            </span>
          </span>
          <input
            ref={inputRef}
            id="wearable-file"
            type="file"
            accept=".csv,.json,.xml,text/csv,application/json,text/xml,application/xml"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setError(null);
            }}
          />
        </label>
        <div className="row wrap" style={{ marginTop: 10 }}>
          <button type="submit" className="btn btn-primary" disabled={busy || !file}>
            <Icon name="upload" size={16} />
            {busy ? "Importing…" : "Import data"}
          </button>
          {hasRecords ? (
            <button type="button" className="btn btn-danger" disabled={removing} onClick={removeAll}>
              <Icon name="trash" size={15} />
              {removing ? "Removing…" : "Remove imported data"}
            </button>
          ) : null}
        </div>
      </form>

      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : null}

      {result?.ok ? (
        <div className="import-result" role="status">
          <div className="strong">
            Imported {result.importedDays} {result.importedDays === 1 ? "day" : "days"} from {result.source ?? "your file"}
            {result.skippedDays ? ` · ${result.skippedDays} already present skipped` : ""}
          </div>
          <div className="small muted" style={{ marginTop: 4 }}>
            {result.workoutsAdded ?? 0} workouts and {result.weightsAdded ?? 0} weight entries added
            {result.totalDaysInFile != null ? ` · ${result.totalDaysInFile} daily rows in file` : ""}
            {result.workoutsInFile != null ? ` · ${result.workoutsInFile} workout rows in file` : ""}
          </div>
          {(result.warnings ?? []).length > 0 ? (
            <ul className="format-list" style={{ marginTop: 8 }}>
              {(result.warnings ?? []).map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          ) : null}
          {(result.sample ?? []).length > 0 ? (
            <div className="table-wrap" style={{ marginTop: 10 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Steps</th>
                    <th>Active kcal</th>
                    <th>Resting HR</th>
                    <th>Sleep</th>
                    <th>Weight</th>
                  </tr>
                </thead>
                <tbody>
                  {(result.sample ?? []).map((s) => (
                    <tr key={s.date}>
                      <td>{s.date}</td>
                      <td>{s.steps ?? "—"}</td>
                      <td>{s.activeKcal ?? "—"}</td>
                      <td>{s.restingHr ?? "—"}</td>
                      <td>{s.sleepMin != null ? `${Math.round(s.sleepMin / 60)}h ${s.sleepMin % 60}m` : "—"}</td>
                      <td>{s.weightKg != null ? `${s.weightKg.toFixed(1)} kg` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
