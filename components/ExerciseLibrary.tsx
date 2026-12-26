"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Exercise, ExerciseCategory } from "@/lib/exercises";
import { LIBRARY_MUSCLE_LABELS } from "@/lib/split-types";
import { Icon } from "./icons";

const CATEGORY_LABEL: Record<ExerciseCategory, string> = { strength: "Strength", cardio: "Cardio", flexibility: "Flexibility" };
const CATEGORY_CLASS: Record<ExerciseCategory, string> = {
  strength: "badge badge-orange",
  cardio: "badge badge-blue",
  flexibility: "badge badge-violet",
};

export function ExerciseLibrary({ exercises }: { exercises: Exercise[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"all" | ExerciseCategory>("all");
  const [level, setLevel] = useState("all");
  const [equipment, setEquipment] = useState("all");
  const [muscle, setMuscle] = useState("all");

  const equipmentOptions = useMemo(() => Array.from(new Set(exercises.map((e) => e.equipment))).sort(), [exercises]);
  const muscleOptions = useMemo(() => Array.from(new Set(exercises.flatMap((e) => e.primaryMuscles))).sort((a, b) => (LIBRARY_MUSCLE_LABELS[a] ?? a).localeCompare(LIBRARY_MUSCLE_LABELS[b] ?? b)), [exercises]);
  const counts = useMemo(
    () => ({
      all: exercises.length,
      strength: exercises.filter((e) => e.category === "strength").length,
      cardio: exercises.filter((e) => e.category === "cardio").length,
      flexibility: exercises.filter((e) => e.category === "flexibility").length,
    }),
    [exercises]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter((e) => {
      if (category !== "all" && e.category !== category) return false;
      if (level !== "all" && e.level !== level) return false;
      if (equipment !== "all" && e.equipment !== equipment) return false;
      if (muscle !== "all" && !e.primaryMuscles.includes(muscle)) return false;
      if (!q) return true;
      const haystack = [e.name, e.category, e.level, e.equipment, ...e.primaryMuscles, ...e.secondaryMuscles].join(" ").toLowerCase();
      return q.split(/\s+/).every((part) => haystack.includes(part));
    });
  }, [exercises, query, category, level, equipment, muscle]);

  const hasFilters = query.trim() !== "" || category !== "all" || level !== "all" || equipment !== "all" || muscle !== "all";
  const clear = () => {
    setQuery("");
    setCategory("all");
    setLevel("all");
    setEquipment("all");
    setMuscle("all");
  };

  return (
    <div>
      <div className="lib-toolbar">
        <div className="lib-toolbar-top">
          <div className="search-box grow">
            <label htmlFor="exercise-search" className="sr-only">
              Search exercises by name, muscle or equipment
            </label>
            <Icon name="search" size={18} />
            <input
              id="exercise-search"
              className="input"
              type="search"
              placeholder="Search exercises, muscles or equipment…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="field" style={{ minWidth: 150 }}>
            <label htmlFor="level-filter" className="sr-only">
              Filter by difficulty
            </label>
            <select id="level-filter" className="select" value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="all">All levels</option>
              <option value="Beginner">Beginner</option>
              <option value="Intermediate">Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>
          <div className="field" style={{ minWidth: 165 }}>
            <label htmlFor="equipment-filter" className="sr-only">
              Filter by equipment
            </label>
            <select id="equipment-filter" className="select" value={equipment} onChange={(e) => setEquipment(e.target.value)}>
              <option value="all">All equipment</option>
              {equipmentOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
          <div className="field" style={{ minWidth: 170 }}>
            <label htmlFor="muscle-filter" className="sr-only">
              Filter by muscle group
            </label>
            <select id="muscle-filter" className="select" value={muscle} onChange={(e) => setMuscle(e.target.value)}>
              <option value="all">All muscles</option>
              {muscleOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {LIBRARY_MUSCLE_LABELS[opt] ?? opt}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="row-between wrap">
          <div className="chip-row" role="group" aria-label="Filter by exercise type">
            {(["all", "strength", "cardio", "flexibility"] as const).map((cat) => (
              <button key={cat} type="button" className={`chip${category === cat ? " active" : ""}`} aria-pressed={category === cat} onClick={() => setCategory(cat)}>
                {cat === "all" ? "All types" : CATEGORY_LABEL[cat]}
                <span className="tiny" style={{ opacity: 0.65 }}>
                  {counts[cat]}
                </span>
              </button>
            ))}
          </div>
          <div className="row">
            <span className="lib-count" role="status" aria-live="polite">
              Showing <strong>{filtered.length}</strong> of {exercises.length}
            </span>
            {hasFilters ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={clear}>
                Clear filters
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="card empty">
          <b>No exercises match those filters</b>
          <p>Try a broader search term or clear a filter.</p>
          <button type="button" className="btn btn-primary btn-sm mt-2" onClick={clear}>
            Clear filters
          </button>
        </div>
      ) : (
        <div className="ex-grid">
          {filtered.map((ex) => (
            <Link key={ex.id} href={`/exercises/${encodeURIComponent(ex.id)}`} className="ex-card" aria-label={`${ex.name} — ${CATEGORY_LABEL[ex.category]}, ${ex.level}`}>
              <div className="ex-media">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ex.images[0]} alt={`${ex.name} demonstration`} width={750} height={500} loading="lazy" />
                <span className={CATEGORY_CLASS[ex.category]}>{CATEGORY_LABEL[ex.category]}</span>
              </div>
              <div className="ex-body">
                <div className="ex-name">{ex.name}</div>
                <div className="ex-meta">
                  <span>{ex.level}</span>
                  <span aria-hidden="true">·</span>
                  <span>{ex.equipment}</span>
                  <span aria-hidden="true">·</span>
                  <span>{LIBRARY_MUSCLE_LABELS[ex.primaryMuscles[0]] ?? ex.primaryMuscles[0]}</span>
                </div>
                <div className="ex-target">
                  Targets: {ex.primaryMuscles.map((m) => LIBRARY_MUSCLE_LABELS[m] ?? m).join(", ")}
                  {ex.secondaryMuscles.length
                    ? ` · also ${Array.from(new Set(ex.secondaryMuscles.map((m) => LIBRARY_MUSCLE_LABELS[m] ?? m))).slice(0, 3).join(", ")}`
                    : ""}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
