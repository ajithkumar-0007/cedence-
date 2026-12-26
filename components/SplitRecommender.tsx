"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  MUSCLE_GROUP_LABELS,
  MUSCLE_GROUPS,
  type MuscleGroupId,
  type MusclePools,
  type PoolExercise,
  type SplitDay,
  type WorkoutSplit,
} from "@/lib/split-types";
import { Icon } from "./icons";

const STORAGE_KEY = "cadence:workout-split";
const PLAN_KEY = "cadence:split-plan-v1";
const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

type DraftDay = {
  key: string;
  weekday: string;
  title: string;
  muscles: MuscleGroupId[];
};

function newDraftDay(): DraftDay {
  return {
    key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    weekday: "",
    title: "",
    muscles: [],
  };
}

function autoDayTitle(muscles: MuscleGroupId[]): string {
  return MUSCLE_GROUPS.map((g) => g.id)
    .filter((id) => muscles.includes(id))
    .map((id) => MUSCLE_GROUP_LABELS[id])
    .join(" + ");
}

function daysPerWeekLabel(days: number): string {
  return `${days} ${days === 1 ? "day" : "days"} / week`;
}

type CustomExercise = {
  id: string;
  group: MuscleGroupId;
  name: string;
  sets: number;
  reps: string;
  restSec: number;
  notes: string;
};

type DayPlan = {
  banned?: string[];
  picks?: Record<string, string[]>;
  custom?: CustomExercise[];
};

type PlanStore = {
  start?: string;
  days?: Record<string, DayPlan>;
};

type SelectedRow =
  | { kind: "pool"; group: MuscleGroupId; exercise: PoolExercise }
  | { kind: "custom"; group: MuscleGroupId; exercise: CustomExercise };

function parseReps(reps: string): number | null {
  const match = reps.match(/\d+/);
  if (!match) return null;
  const value = Number(match[0]);
  return Number.isFinite(value) ? Math.min(500, Math.max(0, value)) : null;
}

function exerciseMinutes(ex: { sets: number; restSec: number }): number {
  return Math.max(3, Math.round((ex.sets * (45 + ex.restSec)) / 60));
}

function localDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function dayNumber(dateStr: string): number | null {
  const parts = dateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  return Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / 86_400_000);
}

function defaultPickCount(groupCount: number): number {
  if (groupCount <= 1) return 5;
  if (groupCount === 2) return 4;
  if (groupCount === 3) return 3;
  if (groupCount <= 5) return 2;
  return 1;
}

export function SplitRecommender({
  splits,
  pools,
  customSplits: initialCustomSplits = [],
}: {
  splits: WorkoutSplit[];
  pools: MusclePools;
  customSplits?: WorkoutSplit[];
}) {
  const router = useRouter();
  const [splitId, setSplitId] = useState(splits[0]?.id ?? "");
  const [dayId, setDayId] = useState(splits[0]?.days[0]?.id ?? "");
  const [hydrated, setHydrated] = useState(false);
  const [plan, setPlan] = useState<PlanStore>({});
  const [today, setToday] = useState("");
  const [viewWeek, setViewWeek] = useState<number | null>(null);
  const [muscleFilter, setMuscleFilter] = useState<"all" | MuscleGroupId>("all");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [customSplits, setCustomSplits] = useState<WorkoutSplit[]>(initialCustomSplits);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftDays, setDraftDays] = useState<DraftDay[]>([]);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [editorSaving, setEditorSaving] = useState(false);
  const [splitBusy, setSplitBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [customForm, setCustomForm] = useState({
    group: "" as MuscleGroupId | "",
    name: "",
    sets: "3",
    reps: "8–12",
    restSec: "60",
    notes: "",
  });

  const knownSplitsRef = useRef<WorkoutSplit[] | null>(null);
  if (!knownSplitsRef.current) knownSplitsRef.current = [...splits, ...initialCustomSplits];

  const allSplits = useMemo(() => [...splits, ...customSplits], [splits, customSplits]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      const match = knownSplitsRef.current?.find((s) => s.id === saved);
      if (match) {
        setSplitId(match.id);
        setDayId(match.days[0]?.id ?? "");
      }
    } catch {
      // localStorage unavailable; keep the default split.
    }
    let loaded: PlanStore = {};
    try {
      const raw = window.localStorage.getItem(PLAN_KEY);
      if (raw) loaded = JSON.parse(raw) as PlanStore;
    } catch {
      loaded = {};
    }
    const day = localDateString();
    if (!loaded.start) loaded = { ...loaded, start: day };
    setPlan(loaded);
    setToday(day);
    setHydrated(true);
  }, [splits]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, splitId);
    } catch {
      // Ignore storage failures.
    }
  }, [splitId, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
    } catch {
      // Ignore storage failures.
    }
  }, [plan, hydrated]);

  const split = allSplits.find((s) => s.id === splitId) ?? allSplits[0];
  const day: SplitDay | undefined = split?.days.find((d) => d.id === dayId) ?? split?.days[0];

  const currentWeek = useMemo(() => {
    if (!today || !plan.start) return 1;
    const a = dayNumber(today);
    const b = dayNumber(plan.start);
    if (a === null || b === null) return 1;
    return Math.max(1, Math.floor((a - b) / 7) + 1);
  }, [today, plan.start]);

  const week = viewWeek ?? currentWeek;
  const activeFilter: "all" | MuscleGroupId =
    muscleFilter !== "all" && day?.muscles.includes(muscleFilter) ? muscleFilter : "all";

  if (!split || !day) return null;

  const dayKey = `${split.id}:${day.id}`;
  const dayPlan: DayPlan = plan.days?.[dayKey] ?? {};
  const banned = new Set(dayPlan.banned ?? []);
  const customs = dayPlan.custom ?? [];
  const groups = day.muscles;
  const visibleGroups = activeFilter === "all" ? groups : [activeFilter];
  const pickCount = defaultPickCount(groups.length);

  function visiblePool(group: MuscleGroupId): PoolExercise[] {
    return (pools[group] ?? []).filter((ex) => !banned.has(ex.key));
  }

  function selectedForGroup(group: MuscleGroupId, weekNumber: number): PoolExercise[] {
    const pool = visiblePool(group);
    if (!pool.length) return [];
    const stored = dayPlan.picks?.[`${group}:${weekNumber}`];
    if (stored) {
      return stored
        .map((name) => pool.find((ex) => ex.name === name))
        .filter((ex): ex is PoolExercise => Boolean(ex));
    }
    const start = (weekNumber - 1) % pool.length;
    const count = Math.min(pickCount, pool.length);
    return Array.from({ length: count }, (_, i) => pool[(start + i) % pool.length]);
  }

  function customForGroup(group: MuscleGroupId): CustomExercise[] {
    return customs.filter((ex) => ex.group === group);
  }

  const rowsByGroup = visibleGroups.map((group) => {
    const poolRows: SelectedRow[] = selectedForGroup(group, week).map((exercise) => ({
      kind: "pool" as const,
      group,
      exercise,
    }));
    const customRows: SelectedRow[] = customForGroup(group).map((exercise) => ({
      kind: "custom" as const,
      group,
      exercise,
    }));
    return { group, rows: [...poolRows, ...customRows] };
  });

  const allSelectedRows = groups.flatMap((group) => [
    ...selectedForGroup(group, week).map((exercise) => ({ kind: "pool" as const, group, exercise })),
    ...customForGroup(group).map((exercise) => ({ kind: "custom" as const, group, exercise })),
  ]);
  const estimatedMinutes = allSelectedRows.length
    ? Math.max(
        15,
        allSelectedRows.reduce((sum, row) => sum + exerciseMinutes(row.exercise), 0)
      )
    : day.durationMin;

  const hiddenKeys = dayPlan.banned ?? [];
  const hiddenItems = hiddenKeys
    .map((key) => {
      const [group, ...rest] = key.split("|");
      const name = rest.join("|");
      const found = (pools[group as MuscleGroupId] ?? []).find((ex) => ex.key === key);
      return found ? { key, group: group as MuscleGroupId, name } : null;
    })
    .filter((item): item is { key: string; group: MuscleGroupId; name: string } => Boolean(item));

  function updateDayPlan(updater: (prev: DayPlan) => DayPlan) {
    setPlan((prev) => {
      const days = { ...(prev.days ?? {}) };
      days[dayKey] = updater(days[dayKey] ?? {});
      return { ...prev, start: prev.start ?? localDateString(), days };
    });
  }

  function setGroupPicks(group: MuscleGroupId, names: string[]) {
    updateDayPlan((prev) => ({
      ...prev,
      picks: { ...(prev.picks ?? {}), [`${group}:${week}`]: names },
    }));
  }

  function currentNames(group: MuscleGroupId): string[] {
    return selectedForGroup(group, week).map((ex) => ex.name);
  }

  function togglePoolExercise(group: MuscleGroupId, name: string) {
    const names = currentNames(group);
    const next = names.includes(name) ? names.filter((n) => n !== name) : [...names, name];
    setGroupPicks(group, next);
    setSaveError(null);
  }

  function removeSelectedRow(row: SelectedRow) {
    if (row.kind === "custom") {
      updateDayPlan((prev) => ({
        ...prev,
        custom: (prev.custom ?? []).filter((ex) => ex.id !== row.exercise.id),
      }));
    } else {
      setGroupPicks(
        row.group,
        currentNames(row.group).filter((n) => n !== row.exercise.name)
      );
    }
    setSaveError(null);
  }

  function hidePoolExercise(group: MuscleGroupId, key: string) {
    updateDayPlan((prev) => ({
      ...prev,
      banned: Array.from(new Set([...(prev.banned ?? []), key])),
    }));
    setGroupPicks(
      group,
      currentNames(group).filter((n) => `${group}|${n}` !== key)
    );
    setSaveError(null);
  }

  function restoreHidden(key: string) {
    updateDayPlan((prev) => ({
      ...prev,
      banned: (prev.banned ?? []).filter((k) => k !== key),
    }));
  }

  function chooseSplit(id: string) {
    const next = allSplits.find((s) => s.id === id);
    if (!next) return;
    setSplitId(next.id);
    setDayId(next.days[0]?.id ?? "");
    setMuscleFilter("all");
    setSaveError(null);
    setConfirmDelete(false);
  }

  function openCreateEditor() {
    setEditingId(null);
    setDraftName("");
    setDraftDays([newDraftDay()]);
    setEditorError(null);
    setEditorOpen(true);
  }

  function openEditEditor() {
    if (!split || !split.id.startsWith("custom-")) return;
    setEditingId(split.id);
    setDraftName(split.name);
    setDraftDays(
      split.days.map((d) => ({
        key: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        weekday: WEEKDAYS.includes(d.weekday) ? d.weekday : "",
        title: d.title === autoDayTitle(d.muscles) ? "" : d.title,
        muscles: [...d.muscles],
      }))
    );
    setEditorError(null);
    setEditorOpen(true);
  }

  function closeEditor() {
    setEditorOpen(false);
    setEditingId(null);
    setEditorError(null);
  }

  function addDraftDay() {
    setDraftDays((prev) => (prev.length >= 7 ? prev : [...prev, newDraftDay()]));
  }

  function removeDraftDay(key: string) {
    setDraftDays((prev) => (prev.length <= 1 ? prev : prev.filter((d) => d.key !== key)));
  }

  function updateDraftDay(key: string, patch: Partial<Pick<DraftDay, "weekday" | "title">>) {
    setDraftDays((prev) => prev.map((d) => (d.key === key ? { ...d, ...patch } : d)));
  }

  function toggleDraftMuscle(key: string, group: MuscleGroupId) {
    setDraftDays((prev) =>
      prev.map((d) =>
        d.key !== key
          ? d
          : {
              ...d,
              muscles: d.muscles.includes(group)
                ? d.muscles.filter((g) => g !== group)
                : [...d.muscles, group],
            }
      )
    );
    setEditorError(null);
  }

  async function saveSplit() {
    if (editorSaving) return;
    const name = draftName.trim();
    if (!name) {
      setEditorError("Give your split a name.");
      return;
    }
    if (!draftDays.length) {
      setEditorError("Add at least one training day.");
      return;
    }
    for (let i = 0; i < draftDays.length; i++) {
      if (!draftDays[i].muscles.length) {
        setEditorError(`Pick at least one muscle for day ${i + 1}.`);
        return;
      }
    }
    setEditorSaving(true);
    setEditorError(null);
    try {
      const payload = {
        name,
        days: draftDays.map((d) => ({
          weekday: d.weekday,
          title: d.title.trim(),
          muscles: MUSCLE_GROUPS.map((g) => g.id).filter((id) => d.muscles.includes(id)),
        })),
      };
      const res = await fetch(
        editingId ? `/api/splits/${encodeURIComponent(editingId)}` : "/api/splits",
        {
          method: editingId ? "PUT" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = (await res.json().catch(() => null)) as
        | { split?: WorkoutSplit; error?: string }
        | null;
      if (!res.ok || !data?.split) throw new Error(data?.error ?? "Could not save your split.");
      const saved = data.split;
      setCustomSplits((prev) =>
        editingId ? prev.map((s) => (s.id === saved.id ? saved : s)) : [...prev, saved]
      );
      setEditorOpen(false);
      setEditingId(null);
      setSplitId(saved.id);
      setDayId(saved.days[0]?.id ?? "");
      setMuscleFilter("all");
      setSaveError(null);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : "Could not save your split.");
    } finally {
      setEditorSaving(false);
    }
  }

  async function removeCustomSplit() {
    if (!split || !split.id.startsWith("custom-") || splitBusy) return;
    setSplitBusy(true);
    setSaveError(null);
    setConfirmDelete(false);
    try {
      const res = await fetch(`/api/splits/${encodeURIComponent(split.id)}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error ?? "Could not delete this split.");
      }
      const removedId = split.id;
      setCustomSplits((prev) => prev.filter((s) => s.id !== removedId));
      if (splitId === removedId) {
        const fallback = splits[0];
        setSplitId(fallback?.id ?? "");
        setDayId(fallback?.days[0]?.id ?? "");
        setMuscleFilter("all");
      }
      if (editingId === removedId) {
        setEditorOpen(false);
        setEditingId(null);
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Could not delete this split.");
    } finally {
      setSplitBusy(false);
    }
  }

  function addCustomExercise() {
    const name = customForm.name.trim();
    const fallbackGroup = activeFilter !== "all" ? activeFilter : groups[0];
    const group = (groups.includes(customForm.group as MuscleGroupId)
      ? customForm.group
      : fallbackGroup) as MuscleGroupId;
    if (!name || !group) {
      setSaveError("Add an exercise name first.");
      return;
    }
    const sets = Math.min(20, Math.max(1, Number(customForm.sets) || 3));
    const restSec = Math.min(600, Math.max(0, Number(customForm.restSec) || 60));
    const reps = customForm.reps.trim() || "8–12";
    const custom: CustomExercise = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      group,
      name: name.slice(0, 80),
      sets,
      reps: reps.slice(0, 24),
      restSec,
      notes: customForm.notes.trim().slice(0, 240),
    };
    updateDayPlan((prev) => ({ ...prev, custom: [...(prev.custom ?? []), custom] }));
    setCustomForm((prev) => ({ ...prev, name: "", notes: "", group }));
    setSaveError(null);
  }

  async function logWorkout() {
    if (!split || !day || saving) return;
    if (!allSelectedRows.length) {
      setSaveError("Select at least one exercise before logging.");
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      for (const row of allSelectedRows) {
        const ex = row.exercise;
        const note =
          row.kind === "custom"
            ? ex.notes || `Targets ${MUSCLE_GROUP_LABELS[row.group]}.`
            : ex.notes;
        const payload = {
          exercise_id: "libraryId" in ex ? ex.libraryId ?? undefined : undefined,
          name: ex.name,
          category: "strength",
          duration_min: exerciseMinutes(ex),
          intensity: "moderate",
          sets: ex.sets,
          reps: parseReps(ex.reps),
          notes: `${split.name} · ${day.title} · Week ${week}: ${note}`.slice(0, 300),
        };
        const res = await fetch("/api/workouts", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(data?.error ?? "Could not save this workout.");
        }
      }
      router.push("/workouts?saved=1");
      router.refresh();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Could not save this workout.");
    } finally {
      setSaving(false);
    }
  }

  const customGroup = (
    groups.includes(customForm.group as MuscleGroupId)
      ? customForm.group
      : activeFilter !== "all"
        ? activeFilter
        : groups[0] ?? ""
  ) as MuscleGroupId | "";

  return (
    <section className="spl-zone" aria-labelledby="splits-title">
      <div className="spl-head">
        <div>
          <div className="eyebrow">
            <Icon name="sparkles" size={14} />
            AI split coach
          </div>
          <h2 id="splits-title" className="spl-title">
            Recommended workout splits
          </h2>
          <p className="spl-sub">
            Gym-based plans that rotate every week. Every day shows which muscle each movement targets, with a pool of 8–10 gym exercises per muscle group to pick from.
          </p>
        </div>
      </div>

      <div className="spl-grid">
        {allSplits.map((s) => {
          const active = s.id === split.id;
          const isCustom = s.id.startsWith("custom-");
          return (
            <button
              key={s.id}
              type="button"
              className={`spl-card${active ? " active" : ""}`}
              aria-pressed={active}
              onClick={() => chooseSplit(s.id)}
            >
              <span className="spl-card-top">
                <span className="spl-card-name">{s.name}</span>
                {active ? (
                  <span className="badge badge-lime">Following</span>
                ) : isCustom ? (
                  <span className="badge badge-violet">Custom</span>
                ) : null}
              </span>
              <span className="spl-card-tag">{s.tagline}</span>
              <span className="spl-card-meta">
                <span>{daysPerWeekLabel(s.daysPerWeek)}</span>
                <span aria-hidden="true">·</span>
                <span>{s.level}</span>
              </span>
              <span className="spl-card-for">{s.bestFor}</span>
            </button>
          );
        })}
        <button
          type="button"
          className={`spl-card spl-card-new${editorOpen && !editingId ? " active" : ""}`}
          onClick={openCreateEditor}
        >
          <span className="spl-card-top">
            <span className="spl-card-name">
              <Icon name="plus" size={15} /> Create your own split
            </span>
          </span>
          <span className="spl-card-tag">
            Pick your training days and muscle groups, then choose exercises for each day.
          </span>
        </button>
      </div>

      {editorOpen ? (
        <div
          className="card spl-editor"
          aria-label={editingId ? "Edit your split" : "Create your own split"}
        >
          <div className="spl-editor-head">
            <div>
              <div className="eyebrow">{editingId ? "Edit split" : "New split"}</div>
              <h3>{editingId ? "Edit your split" : "Create your own split"}</h3>
              <p>
                Add up to 7 training days. Each day gets the gym exercise pool for the muscles you
                pick, and you can hide or add exercises once it is saved.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={closeEditor}
              disabled={editorSaving}
            >
              Cancel
            </button>
          </div>

          <label className="field">
            <span className="card-label">Split name</span>
            <input
              className="input"
              value={draftName}
              maxLength={60}
              placeholder="e.g. My 4-day push / pull"
              onChange={(e) => {
                setDraftName(e.target.value);
                setEditorError(null);
              }}
            />
          </label>

          <div className="spl-editor-days">
            {draftDays.map((d, index) => {
              const auto = autoDayTitle(d.muscles);
              return (
                <div className="spl-editor-day" key={d.key}>
                  <div className="spl-editor-day-head">
                    <strong>Day {index + 1}</strong>
                    {draftDays.length > 1 ? (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => removeDraftDay(d.key)}
                      >
                        <Icon name="trash" size={14} /> Remove day
                      </button>
                    ) : null}
                  </div>
                  <div className="spl-editor-row">
                    <label className="field">
                      <span className="card-label">Weekday (optional)</span>
                      <select
                        className="select"
                        value={d.weekday}
                        onChange={(e) => updateDraftDay(d.key, { weekday: e.target.value })}
                      >
                        <option value="">Day {index + 1}</option>
                        {WEEKDAYS.map((w) => (
                          <option key={w} value={w}>
                            {w}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      <span className="card-label">Day title (optional)</span>
                      <input
                        className="input"
                        value={d.title}
                        maxLength={40}
                        placeholder={auto || "Auto from muscles"}
                        onChange={(e) => updateDraftDay(d.key, { title: e.target.value })}
                      />
                    </label>
                  </div>
                  <fieldset className="spl-editor-muscles">
                    <legend className="card-label">Muscles trained</legend>
                    <div className="spl-chips">
                      {MUSCLE_GROUPS.map((g) => {
                        const on = d.muscles.includes(g.id);
                        return (
                          <button
                            key={g.id}
                            type="button"
                            className={`spl-chip${on ? " on" : ""}`}
                            aria-pressed={on}
                            onClick={() => toggleDraftMuscle(d.key, g.id)}
                          >
                            {g.label}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                </div>
              );
            })}
          </div>

          <div className="spl-editor-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={addDraftDay}
              disabled={draftDays.length >= 7}
            >
              <Icon name="plus" size={14} /> Add day
            </button>
            <div className="spl-editor-save">
              {editorError ? <p className="spl-error">{editorError}</p> : null}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={closeEditor}
                disabled={editorSaving}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void saveSplit()}
                disabled={editorSaving}
              >
                {editorSaving ? "Saving…" : editingId ? "Save changes" : "Create split"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <div className="card spl-detail">
        <div className="spl-detail-head">
          <div>
            <div className="eyebrow">Your split</div>
            <h3 className="spl-detail-title">{split.name}</h3>
            <p className="spl-detail-desc">{split.description}</p>
          </div>
          <div className="spl-detail-side">
            <div className="spl-facts">
              <span className="badge badge-green">{daysPerWeekLabel(split.daysPerWeek)}</span>
              <span className="badge badge-violet">{split.level}</span>
              <span className="badge badge-outline">{split.goal}</span>
              <span className="badge badge-outline">Gym equipment</span>
            </div>
            {split.id.startsWith("custom-") ? (
              confirmDelete ? (
                <div className="spl-custom-actions spl-confirm">
                  <span className="spl-confirm-text">Delete this split?</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setConfirmDelete(false)}
                    disabled={splitBusy}
                  >
                    Keep it
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => void removeCustomSplit()}
                    disabled={splitBusy}
                  >
                    <Icon name="trash" size={14} /> {splitBusy ? "Deleting…" : "Yes, delete it"}
                  </button>
                </div>
              ) : (
                <div className="spl-custom-actions">
                  <button type="button" className="btn btn-soft btn-sm" onClick={openEditEditor}>
                    <Icon name="edit" size={14} /> Edit split
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => setConfirmDelete(true)}
                    disabled={splitBusy}
                  >
                    <Icon name="trash" size={14} /> Delete split
                  </button>
                </div>
              )
            ) : null}
          </div>
        </div>

        <div className="spl-days" role="tablist" aria-label="Training days">
          {split.days.map((d) => (
            <button
              key={d.id}
              type="button"
              role="tab"
              aria-selected={d.id === day.id}
              className={`spl-day${d.id === day.id ? " active" : ""}`}
              onClick={() => {
                setDayId(d.id);
                setMuscleFilter("all");
                setSaveError(null);
              }}
            >
              <span className="spl-day-num">{d.weekday}</span>
              <span className="spl-day-title">{d.title}</span>
              <span className="spl-day-focus">{d.focus}</span>
            </button>
          ))}
        </div>

        <div className="spl-workout" role="tabpanel">
          <div className="spl-workout-head">
            <div>
              <div className="eyebrow">
                {day.weekday && day.weekday !== day.label
                  ? `${day.weekday} · ${day.label}`
                  : day.label}
              </div>
              <h3 className="spl-workout-title">{day.title}</h3>
              <p className="spl-workout-focus">{day.focus}</p>
            </div>
            <div className="spl-workout-meta">
              <span className="badge badge-outline">
                <Icon name="clock" size={13} /> ~{estimatedMinutes} min
              </span>
              <span className="badge badge-outline">
                {allSelectedRows.length} exercise{allSelectedRows.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>

          <div className="spl-warmup">
            <Icon name="flame" size={16} />
            <span>
              <strong>Warm-up:</strong> {day.warmup}
            </span>
          </div>

          <div className="spl-weekbar">
            <div className="spl-week-info">
              <span className="spl-week-pill">Week {week}</span>
              <span className="spl-week-copy">
                {week === currentWeek
                  ? "This week's rotation"
                  : `Previewing week ${week} · today is week ${currentWeek}`}
                {" · "}default picks rotate through the pool every week
              </span>
            </div>
            <div className="spl-week-nav">
              <button
                type="button"
                className="btn btn-soft btn-sm spl-week-btn"
                aria-label="Previous week"
                onClick={() => setViewWeek(Math.max(1, week - 1))}
                disabled={week <= 1}
              >
                <Icon name="chevronLeft" size={16} />
              </button>
              <span className="spl-week-label">Week {week}</span>
              <button
                type="button"
                className="btn btn-soft btn-sm spl-week-btn"
                aria-label="Next week"
                onClick={() => setViewWeek(week + 1)}
              >
                <Icon name="chevronRight" size={16} />
              </button>
              {week !== currentWeek ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setViewWeek(currentWeek)}
                >
                  This week
                </button>
              ) : null}
            </div>
          </div>

          <div className="spl-toolbar">
            <label className="field spl-filter">
              <span className="card-label">Filter by muscle</span>
              <select
                className="select"
                value={activeFilter}
                onChange={(e) => setMuscleFilter(e.target.value as "all" | MuscleGroupId)}
              >
                <option value="all">
                  All muscles ({groups.map((g) => MUSCLE_GROUP_LABELS[g]).join(" + ")})
                </option>
                {groups.map((group) => (
                  <option key={group} value={group}>
                    {MUSCLE_GROUP_LABELS[group]} only
                  </option>
                ))}
              </select>
            </label>
            <div className="spl-toolbar-note">
              <Icon name="target" size={15} />
              <span>
                {groups.length} muscle group{groups.length === 1 ? "" : "s"} today · every movement lists its target muscles
              </span>
            </div>
          </div>

          <div className="spl-selected">
            <div className="spl-section-title">
              <h4>This week&apos;s workout</h4>
              <span className="muted">Week {week}</span>
            </div>

            {rowsByGroup.map(({ group, rows }) => (
              <div key={group} className="spl-group">
                <div className="spl-group-head">
                  <span className="spl-muscle-badge">{MUSCLE_GROUP_LABELS[group]}</span>
                  <span className="spl-group-count">
                    {rows.length} selected · {visiblePool(group).length} in pool
                  </span>
                </div>
                {rows.length ? (
                  <ol className="spl-ex-list">
                    {rows.map((row, index) => {
                      const poolEx = row.kind === "pool" ? row.exercise : null;
                      const customEx = row.kind === "custom" ? row.exercise : null;
                      const ex = poolEx ?? customEx!;
                      const isCustom = Boolean(customEx);
                      return (
                        <li key={`${row.kind}-${ex.name}-${index}`} className="spl-ex">
                          <div className="spl-ex-thumb">
                            {poolEx?.image ? (
                              <img
                                src={poolEx.image}
                                alt={`${poolEx.name} demonstration`}
                                width={750}
                                height={500}
                                loading="lazy"
                              />
                            ) : (
                              <span className="spl-ex-thumb-ph" aria-hidden="true">
                                <Icon name="dumbbell" size={20} />
                              </span>
                            )}
                          </div>
                          <div className="spl-ex-main">
                            <div className="spl-ex-name-row">
                              {poolEx?.libraryId ? (
                                <Link
                                  href={`/exercises/${encodeURIComponent(poolEx.libraryId)}`}
                                  className="spl-ex-name"
                                >
                                  {ex.name}
                                </Link>
                              ) : (
                                <span className="spl-ex-name">{ex.name}</span>
                              )}
                              {isCustom ? (
                                <span className="badge badge-amber">Your exercise</span>
                              ) : poolEx?.libraryId ? (
                                <span className="badge badge-green">Library guide</span>
                              ) : (
                                <span className="badge badge-amber">Coach pick</span>
                              )}
                            </div>
                            <div className="spl-ex-sub">
                              <strong>Targets:</strong>{" "}
                              {poolEx
                                ? `${poolEx.target}${poolEx.equipment ? ` · ${poolEx.equipment}` : ""}`
                                : MUSCLE_GROUP_LABELS[group]}
                            </div>
                            {ex.notes ? (
                              <p className="spl-ex-note">{ex.notes}</p>
                            ) : isCustom ? (
                              <p className="spl-ex-note">
                                Added by you for {MUSCLE_GROUP_LABELS[group].toLowerCase()}.
                              </p>
                            ) : null}
                          </div>
                          <div className="spl-ex-dose">
                            <span className="spl-ex-sets">
                              {ex.sets} × {ex.reps}
                            </span>
                            <span className="spl-ex-rest">{ex.restSec}s rest</span>
                            <div className="spl-row-actions">
                              <button
                                type="button"
                                className="spl-link-btn"
                                onClick={() => removeSelectedRow(row)}
                              >
                                {isCustom ? "Delete" : "Remove"}
                              </button>
                              {poolEx ? (
                                <button
                                  type="button"
                                  className="spl-link-btn spl-link-danger"
                                  title="Hide this exercise from the pool for every week"
                                  onClick={() => hidePoolExercise(group, poolEx.key)}
                                >
                                  Hide
                                </button>
                              ) : null}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className="spl-empty">
                    No {MUSCLE_GROUP_LABELS[group].toLowerCase()} exercises selected yet. Add a few from the pool below or restore hidden ones.
                  </p>
                )}
              </div>
            ))}
          </div>

          <div className="spl-picker">
            <div className="spl-section-title">
              <h4>Choose exercises</h4>
              <span className="muted">Gym equipment · {activeFilter === "all" ? "all muscles" : MUSCLE_GROUP_LABELS[activeFilter]}</span>
            </div>

            {visibleGroups.map((group) => {
              const pool = visiblePool(group);
              const chosen = new Set(currentNames(group));
              return (
                <div key={group} className="spl-pool">
                  <div className="spl-pool-head">
                    <div>
                      <h5>
                        <span className="spl-muscle-badge">{MUSCLE_GROUP_LABELS[group]}</span>
                        {MUSCLE_GROUP_LABELS[group]} pool
                      </h5>
                      <p>
                        {pool.length} gym exercise{pool.length === 1 ? "" : "s"} · {chosen.size} in this week&apos;s workout
                      </p>
                    </div>
                    <span className="badge badge-outline">
                      <Icon name="dumbbell" size={13} /> Gym
                    </span>
                  </div>
                  {pool.length ? (
                    <ul className="spl-pool-list">
                      {pool.map((ex) => {
                        const isSelected = chosen.has(ex.name);
                        return (
                          <li
                            key={ex.key}
                            className={`spl-pool-item${isSelected ? " selected" : ""}`}
                          >
                            <div className="spl-pool-thumb">
                              {ex.image ? (
                                <img
                                  src={ex.image}
                                  alt={`${ex.name} demonstration`}
                                  width={750}
                                  height={500}
                                  loading="lazy"
                                />
                              ) : (
                                <span className="spl-ex-thumb-ph" aria-hidden="true">
                                  <Icon name="dumbbell" size={16} />
                                </span>
                              )}
                            </div>
                            <div className="spl-pool-main">
                              <div className="spl-pool-name-row">
                                {ex.libraryId ? (
                                  <Link
                                    href={`/exercises/${encodeURIComponent(ex.libraryId)}`}
                                    className="spl-pool-name"
                                  >
                                    {ex.name}
                                  </Link>
                                ) : (
                                  <span className="spl-pool-name">{ex.name}</span>
                                )}
                                {ex.libraryId ? (
                                  <span className="badge badge-green">Library</span>
                                ) : (
                                  <span className="badge badge-amber">Coach pick</span>
                                )}
                              </div>
                              <div className="spl-pool-sub">
                                <strong>Targets:</strong> {ex.target}
                                {ex.equipment ? ` · ${ex.equipment}` : ""}
                              </div>
                              <p className="spl-pool-note">{ex.notes}</p>
                            </div>
                            <div className="spl-pool-side">
                              <span className="spl-ex-sets">
                                {ex.sets} × {ex.reps}
                              </span>
                              <span className="spl-ex-rest">{ex.restSec}s rest</span>
                              <div className="spl-row-actions">
                                <button
                                  type="button"
                                  className={`btn btn-sm ${isSelected ? "btn-soft" : "btn-accent"}`}
                                  aria-pressed={isSelected}
                                  onClick={() => togglePoolExercise(group, ex.name)}
                                >
                                  <Icon name={isSelected ? "check" : "plus"} size={14} />
                                  {isSelected ? "Added" : "Add"}
                                </button>
                                <button
                                  type="button"
                                  className="spl-link-btn spl-link-danger"
                                  title="Hide this exercise from the pool for every week"
                                  onClick={() => hidePoolExercise(group, ex.key)}
                                >
                                  Hide
                                </button>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="spl-empty">
                      Every {MUSCLE_GROUP_LABELS[group].toLowerCase()} exercise is hidden. Restore one below or add your own.
                    </p>
                  )}
                </div>
              );
            })}

            {hiddenItems.length ? (
              <details className="spl-hidden">
                <summary>
                  Hidden exercises ({hiddenItems.length}) · tap to restore
                </summary>
                <ul>
                  {hiddenItems.map((item) => (
                    <li key={item.key}>
                      <span>
                        <span className="spl-muscle-badge">{MUSCLE_GROUP_LABELS[item.group]}</span>
                        {item.name}
                      </span>
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => restoreHidden(item.key)}
                      >
                        Restore
                      </button>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>

          <div className="spl-add">
            <div className="spl-section-title">
              <h4>Add your own exercise</h4>
              <span className="muted">Saved for this training day</span>
            </div>
            <div className="spl-add-grid">
              <label className="field spl-add-muscle">
                <span className="card-label">Muscle</span>
                <select
                  className="select"
                  value={customGroup}
                  onChange={(e) =>
                    setCustomForm((prev) => ({ ...prev, group: e.target.value as MuscleGroupId }))
                  }
                >
                  {groups.map((group) => (
                    <option key={group} value={group}>
                      {MUSCLE_GROUP_LABELS[group]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field spl-add-name">
                <span className="card-label">Exercise name</span>
                <input
                  className="input"
                  value={customForm.name}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, name: e.target.value }))}
                  placeholder="e.g. Chest-supported machine row"
                  maxLength={80}
                />
              </label>
              <label className="field spl-add-sets">
                <span className="card-label">Sets</span>
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={20}
                  value={customForm.sets}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, sets: e.target.value }))}
                />
              </label>
              <label className="field spl-add-reps">
                <span className="card-label">Reps</span>
                <input
                  className="input"
                  value={customForm.reps}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, reps: e.target.value }))}
                  placeholder="8–12"
                  maxLength={24}
                />
              </label>
              <label className="field spl-add-rest">
                <span className="card-label">Rest (sec)</span>
                <input
                  className="input"
                  type="number"
                  min={0}
                  max={600}
                  step={15}
                  value={customForm.restSec}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, restSec: e.target.value }))}
                />
              </label>
              <label className="field spl-add-notes">
                <span className="card-label">Notes (optional)</span>
                <input
                  className="input"
                  value={customForm.notes}
                  onChange={(e) => setCustomForm((prev) => ({ ...prev, notes: e.target.value }))}
                  placeholder="Machine setting, grip, cue…"
                  maxLength={240}
                />
              </label>
              <button type="button" className="btn btn-secondary spl-add-submit" onClick={addCustomExercise}>
                <Icon name="plus" size={16} />
                Add exercise
              </button>
            </div>
          </div>

          <div className="spl-tips">
            <div className="spl-tips-title">
              <Icon name="sparkles" size={16} />
              Coach tips for this split
            </div>
            <ul>
              {split.coachTips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </div>

          <div className="spl-cta">
            <button
              type="button"
              className="btn btn-accent"
              onClick={logWorkout}
              disabled={saving || !allSelectedRows.length}
            >
              <Icon name="plus" size={18} />
              {saving ? "Saving workout…" : `Add ${day.title} to today's log`}
            </button>
            {saveError ? (
              <p className="spl-error" role="alert">
                {saveError}
              </p>
            ) : null}
            <p className="spl-hint">
              Logs your selected exercises for week {week}, each as its own entry in today&apos;s workout log with sets, reps and estimated duration.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
