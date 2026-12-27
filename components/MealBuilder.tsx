"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { compressImageFile } from "@/lib/client-image";
import { COOKING_METHODS, cookingAdjustment } from "@/lib/health";
import { Icon } from "./icons";
import { AnimatedNumber } from "./AnimatedNumber";

export type Nutri = { kcal: number; protein: number; carbs: number; fat: number; fiber: number };
export type Portion = { label: string; grams: number };
export type SlimFood = { slug: string; name: string; category?: string; per100g: Nutri; portions: Portion[] };

type MealType = "breakfast" | "lunch" | "dinner" | "snack";
type BuilderItem = { key: string; slug: string; name: string; portionLabel: string | null; grams: number; per100g: Nutri };
type Unmatched = { key: string; label: string; grams: number; portion: string; suggestions: SlimFood[] };

type AnalyzeResponse = {
  aiAvailable?: boolean;
  reason?: string;
  error?: string;
  model?: string;
  dishName?: string;
  notes?: string | null;
  items?: {
    label: string;
    grams: number;
    portion: string;
    confidence?: number;
    match: (SlimFood & { defaultPortion: Portion }) | null;
    suggestions: SlimFood[];
  }[];
};

const MEAL_TYPES: { id: MealType; label: string }[] = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snack", label: "Snack" },
];

function round1(n: number) {
  return Math.round(n * 10) / 10;
}

function clampGrams(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.min(5000, Math.max(1, round1(n)));
}

function macrosFor(per100g: Nutri, grams: number): Nutri {
  const f = Math.max(0, grams) / 100;
  return {
    kcal: Math.round(per100g.kcal * f),
    protein: round1(per100g.protein * f),
    carbs: round1(per100g.carbs * f),
    fat: round1(per100g.fat * f),
    fiber: round1(per100g.fiber * f),
  };
}

function addNutri(a: Nutri, b: Nutri): Nutri {
  return {
    kcal: a.kcal + b.kcal,
    protein: round1(a.protein + b.protein),
    carbs: round1(a.carbs + b.carbs),
    fat: round1(a.fat + b.fat),
    fiber: round1(a.fiber + b.fiber),
  };
}

function pickDefaultPortion(food: { portions: Portion[] }): number {
  const preferred = /large|medium|piece|cup|slice|small/i;
  const idx = food.portions.findIndex((p) => preferred.test(p.label));
  return idx >= 0 ? idx : 0;
}

let keySeq = 0;
function nextKey() {
  keySeq += 1;
  return `k${keySeq}`;
}

export function MealBuilder({
  today,
  defaultDate,
  defaultMealType,
  aiEnabled,
  goals,
}: {
  today: string;
  defaultDate: string;
  defaultMealType: MealType;
  aiEnabled: boolean;
  goals: { targetKcal: number; proteinTarget: number; carbsTarget: number; fatTarget: number };
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [mealType, setMealType] = useState<MealType>(defaultMealType);
  const [date, setDate] = useState(defaultDate);
  const [notes, setNotes] = useState("");
  const [cookingMethod, setCookingMethod] = useState("none");
  const [items, setItems] = useState<BuilderItem[]>([]);
  const [unmatched, setUnmatched] = useState<Unmatched[]>([]);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SlimFood[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchTouched, setSearchTouched] = useState(false);
  const [selected, setSelected] = useState<SlimFood | null>(null);
  const [portionIdx, setPortionIdx] = useState(0);
  const [gramsInput, setGramsInput] = useState("100");

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [customFoods, setCustomFoods] = useState<SlimFood[]>([]);
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customSourceKey, setCustomSourceKey] = useState<string | null>(null);
  const [cName, setCName] = useState("");
  const [cServingLabel, setCServingLabel] = useState("1 serving");
  const [cServingGrams, setCServingGrams] = useState("100");
  const [cKcal, setCKcal] = useState("");
  const [cProtein, setCProtein] = useState("");
  const [cCarbs, setCCarbs] = useState("");
  const [cFat, setCFat] = useState("");
  const [cFiber, setCFiber] = useState("");
  const [customSaving, setCustomSaving] = useState(false);
  const [customError, setCustomError] = useState<string | null>(null);
  const [deletingCustom, setDeletingCustom] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    const ctrl = new AbortController();
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/foods?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        const data = await res.json().catch(() => ({}));
        if (res.ok && Array.isArray(data.foods)) setResults(data.foods as SlimFood[]);
        else setResults([]);
      } catch (err) {
        if (!(err instanceof DOMException && err.name === "AbortError")) setResults([]);
      } finally {
        if (!ctrl.signal.aborted) setSearching(false);
      }
    }, 220);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [query]);

  useEffect(() => {
    let alive = true;
    fetch("/api/custom-foods")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (alive && data && Array.isArray(data.foods)) setCustomFoods(data.foods as SlimFood[]);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const adj = cookingAdjustment(cookingMethod);
  const totals = useMemo(() => {
    let t: Nutri = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    for (const it of items) {
      if (Number.isFinite(it.grams) && it.grams > 0) t = addNutri(t, macrosFor(it.per100g, it.grams));
    }
    return { kcal: t.kcal + adj.kcal, protein: t.protein, carbs: t.carbs, fat: round1(t.fat + adj.fat), fiber: t.fiber };
  }, [items, adj]);

  const pickerGrams = Number(gramsInput);
  const pickerMacros = selected && Number.isFinite(pickerGrams) && pickerGrams > 0 ? macrosFor(selected.per100g, pickerGrams) : null;

  async function onFile(file: File | null | undefined) {
    if (!file) return;
    setPhotoError(null);
    setAiNotice(null);
    setAiError(null);
    setPhotoBusy(true);
    try {
      const img = await compressImageFile(file);
      setPhotoDataUrl(img.dataUrl);
      if (aiEnabled) void analyze(img.dataUrl);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : "That photo could not be prepared.");
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function analyze(dataUrl?: string) {
    const image = typeof dataUrl === "string" ? dataUrl : photoDataUrl;
    if (!image) return;
    setAnalyzing(true);
    setAiError(null);
    setAiNotice(null);
    try {
      const res = await fetch("/api/meals/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageDataUrl: image }),
      });
      const data: AnalyzeResponse = await res.json().catch(() => ({}));
      if (!res.ok) {
        setAiError(data.error ?? "The photo could not be analyzed right now.");
        return;
      }
      if (data.aiAvailable === false) {
        setAiNotice(data.reason ?? "Photo recognition is not connected on this server.");
        return;
      }
      if (data.error) {
        setAiError(data.error);
        return;
      }
      const nextItems: BuilderItem[] = [];
      const leftovers: Unmatched[] = [];
      for (const it of data.items ?? []) {
        if (it.match) {
          const m = it.match;
          const grams = clampGrams(Number(it.grams) || m.defaultPortion?.grams || 100);
          const portionLabel = it.portion || m.defaultPortion?.label || null;
          const existing = nextItems.find((x) => x.slug === m.slug && x.portionLabel === portionLabel);
          if (existing) existing.grams = clampGrams(existing.grams + grams);
          else nextItems.push({ key: nextKey(), slug: m.slug, name: m.name, portionLabel, grams, per100g: m.per100g });
        } else {
          leftovers.push({
            key: nextKey(),
            label: it.label,
            grams: Number(it.grams) || 100,
            portion: it.portion,
            suggestions: Array.isArray(it.suggestions) ? it.suggestions : [],
          });
        }
      }
      setItems(nextItems);
      setUnmatched(leftovers);
      if (data.dishName) setName(data.dishName);
      if (data.notes) setNotes(data.notes);
      const unmatchedCount = leftovers.length;
      setAiNotice(
        `Draft ready from ${data.model ?? "the vision model"}: ${nextItems.length} food${nextItems.length === 1 ? "" : "s"} matched${
          unmatchedCount ? `, ${unmatchedCount} need${unmatchedCount === 1 ? "s" : ""} a manual pick` : ""
        }. Review the portions below before saving.`
      );
    } catch {
      setAiError("Network problem while analyzing the photo. Try again.");
    } finally {
      setAnalyzing(false);
    }
  }

  function removePhoto() {
    setPhotoDataUrl(null);
    setAiNotice(null);
    setAiError(null);
    setPhotoError(null);
  }

  function chooseFood(food: SlimFood, presetGrams?: number) {
    setSelected(food);
    if (presetGrams && presetGrams > 0) {
      setPortionIdx(-1);
      setGramsInput(String(round1(presetGrams)));
    } else {
      const idx = pickDefaultPortion(food);
      setPortionIdx(idx);
      setGramsInput(String(food.portions[idx]?.grams ?? 100));
    }
  }

  function clearPicker() {
    setSelected(null);
    setQuery("");
    setResults([]);
  }

  function onPortionChange(value: string) {
    const idx = Number(value);
    setPortionIdx(idx);
    if (selected && idx >= 0 && selected.portions[idx]) setGramsInput(String(selected.portions[idx].grams));
  }

  function addSelected() {
    if (!selected) return;
    const g = clampGrams(Number(gramsInput));
    if (!g) return;
    const portionLabel = portionIdx >= 0 && selected.portions[portionIdx] ? selected.portions[portionIdx].label : null;
    setItems((prev) => {
      const existing = prev.find((x) => x.slug === selected.slug && x.portionLabel === portionLabel);
      if (existing) return prev.map((x) => (x.key === existing.key ? { ...x, grams: clampGrams(x.grams + g) } : x));
      return [...prev, { key: nextKey(), slug: selected.slug, name: selected.name, portionLabel, grams: g, per100g: selected.per100g }];
    });
    clearPicker();
  }

  function addSuggestion(u: Unmatched, food: SlimFood) {
    const g = clampGrams(u.grams);
    setItems((prev) => [
      ...prev,
      { key: nextKey(), slug: food.slug, name: food.name, portionLabel: u.portion || null, grams: g, per100g: food.per100g },
    ]);
    setUnmatched((prev) => prev.filter((x) => x.key !== u.key));
  }

  function resetCustomForm() {
    setCName("");
    setCServingLabel("1 serving");
    setCServingGrams("100");
    setCKcal("");
    setCProtein("");
    setCCarbs("");
    setCFat("");
    setCFiber("");
    setCustomError(null);
    setCustomSourceKey(null);
  }

  function openCustomForm(prefill?: { label: string; grams: number; portion: string; key: string }) {
    setCustomError(null);
    if (prefill) {
      setCName(prefill.label.slice(0, 80));
      setCServingLabel((prefill.portion || "1 serving").slice(0, 60));
      setCServingGrams(String(clampGrams(prefill.grams || 100)));
      setCKcal("");
      setCProtein("");
      setCCarbs("");
      setCFat("");
      setCFiber("");
      setCustomSourceKey(prefill.key);
    }
    setShowCustomForm(true);
    window.setTimeout(() => {
      document.getElementById("custom-food-name")?.focus();
    }, 0);
  }

  function toggleCustomForm() {
    if (showCustomForm) {
      setShowCustomForm(false);
      return;
    }
    resetCustomForm();
    openCustomForm();
  }

  async function saveCustomFood() {
    setCustomError(null);
    const trimmed = cName.trim();
    if (!trimmed) {
      setCustomError("Give your food a name.");
      return;
    }
    const servingGrams = Number(cServingGrams);
    if (!Number.isFinite(servingGrams) || servingGrams < 1 || servingGrams > 5000) {
      setCustomError("Serving weight must be between 1 and 5,000 g.");
      return;
    }
    const raw = [cKcal, cProtein, cCarbs, cFat];
    const [kcal, protein, carbs, fat] = raw.map((v) => (v.trim() === "" ? 0 : Number(v)));
    const fiber = cFiber.trim() === "" ? 0 : Number(cFiber);
    if (![kcal, protein, carbs, fat, fiber].every((n) => Number.isFinite(n) && n >= 0)) {
      setCustomError("Macros must be numbers of 0 or more.");
      return;
    }
    if (kcal === 0 && protein === 0 && carbs === 0 && fat === 0 && fiber === 0) {
      setCustomError("Enter calories or at least one macronutrient for one serving. Leave unknown values blank.");
      return;
    }
    setCustomSaving(true);
    try {
      const res = await fetch("/api/custom-foods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          serving_label: cServingLabel.trim() || "1 serving",
          serving_grams: servingGrams,
          kcal,
          protein,
          carbs,
          fat,
          fiber,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.food) {
        setCustomError(typeof data.error === "string" ? data.error : "Could not save your food.");
        return;
      }
      const food = data.food as SlimFood;
      setCustomFoods((prev) => [food, ...prev.filter((f) => f.slug !== food.slug)]);
      const portion = food.portions[0];
      const grams = clampGrams(portion?.grams ?? servingGrams);
      setItems((prev) => [
        ...prev,
        {
          key: nextKey(),
          slug: food.slug,
          name: food.name,
          portionLabel: portion?.label ?? "1 serving",
          grams,
          per100g: food.per100g,
        },
      ]);
      if (customSourceKey) setUnmatched((prev) => prev.filter((x) => x.key !== customSourceKey));
      resetCustomForm();
      setShowCustomForm(false);
    } catch {
      setCustomError("Network problem while saving your food. Try again.");
    } finally {
      setCustomSaving(false);
    }
  }

  async function removeCustomFood(slug: string) {
    if (items.some((it) => it.slug === slug)) {
      setCustomError("Remove this food from the meal list above before deleting it.");
      return;
    }
    setCustomError(null);
    setDeletingCustom(slug);
    try {
      const id = slug.replace(/^custom:/, "");
      const res = await fetch(`/api/custom-foods/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setCustomError(typeof data.error === "string" ? data.error : "Could not delete that food.");
        return;
      }
      setCustomFoods((prev) => prev.filter((f) => f.slug !== slug));
      if (selected?.slug === slug) clearPicker();
    } catch {
      setCustomError("Network problem while deleting. Try again.");
    } finally {
      setDeletingCustom(null);
    }
  }

  function updateGrams(key: string, raw: string) {
    const n = raw === "" ? 0 : Number(raw);
    setItems((prev) => prev.map((x) => (x.key === key ? { ...x, grams: Number.isFinite(n) ? Math.min(5000, Math.max(0, n)) : 0 } : x)));
  }

  function removeItem(key: string) {
    setItems((prev) => prev.filter((x) => x.key !== key));
  }

  async function saveMeal() {
    setSaveError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setSaveError("Give this meal a name (for example “Chicken salad”).");
      return;
    }
    if (items.length === 0) {
      setSaveError("Add at least one food before saving.");
      return;
    }
    if (items.some((it) => !Number.isFinite(it.grams) || it.grams < 1)) {
      setSaveError("Every food needs at least 1 g.");
      return;
    }
    if (!date || date > today) {
      setSaveError("Pick a date that is today or earlier.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/meals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          meal_type: mealType,
          name: trimmed,
          cooking_method: cookingMethod,
          notes: notes.trim() || null,
          items: items.map((it) => ({ food_slug: it.slug, grams: it.grams, portion_label: it.portionLabel })),
          photoDataUrl,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSaveError(typeof data.error === "string" ? data.error : "Could not save the meal.");
        return;
      }
      router.push(`/meals?date=${encodeURIComponent(date)}`);
    } catch {
      setSaveError("Network problem while saving. Your meal is still here — try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="builder-grid">
      <div className="builder-col">
        <section className="card" aria-labelledby="photo-step">
          <div className="card-head">
            <div>
              <div className="card-label">Step 1</div>
              <h2 className="card-title" id="photo-step">Meal photo</h2>
            </div>
            {aiEnabled ? (
              <span className="badge badge-lime"><Icon name="sparkles" size={12} /> Photo analysis on</span>
            ) : (
              <span className="badge">Manual entry</span>
            )}
          </div>

          {!photoDataUrl ? (
            <label className="dropzone" style={{ position: "relative" }}>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => onFile(e.target.files?.[0])}
                disabled={photoBusy}
                aria-label="Add a meal photo"
              />
              <span className="dropzone-icon"><Icon name="camera" size={22} /></span>
              <span>
                <strong style={{ display: "block", fontSize: 15 }}>{photoBusy ? "Preparing photo…" : "Add a meal photo"}</strong>
                <span className="hint">Tap to take or choose a picture. It is resized in your browser and kept private to your account.</span>
              </span>
            </label>
          ) : (
            <div className="photo-preview photo-in">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoDataUrl} alt="Preview of the meal photo you attached" />
              <div className="stack-sm" style={{ flex: 1, minWidth: 0 }}>
                <div className="photo-actions">
                  {aiEnabled && (
                    <button type="button" className="btn btn-accent btn-sm" onClick={() => analyze()} disabled={analyzing || photoBusy}>
                      {analyzing ? <span className="btn-spinner" aria-hidden="true" /> : <Icon name="sparkles" size={15} />}
                      {analyzing ? "Reading your plate…" : "Analyze photo"}
                    </button>
                  )}
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()} disabled={photoBusy || analyzing}>
                    Change
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={removePhoto} disabled={analyzing}>
                    Remove
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => onFile(e.target.files?.[0])}
                    style={{ display: "none" }}
                    tabIndex={-1}
                    aria-hidden="true"
                  />
                </div>
                {aiEnabled ? (
                  <p className="hint">Analysis runs as soon as you add a photo — always check the foods and portions before saving.</p>
                ) : (
                  <p className="hint">
                    Photo recognition isn&apos;t connected on this server, so this photo will be saved with your log while
                    you enter the foods below.
                  </p>
                )}
              </div>
            </div>
          )}

          <div aria-live="polite" className="stack-sm" style={{ marginTop: photoError || aiNotice || aiError || analyzing ? 12 : 0 }}>
            {photoError && <p className="error-box notice-in" role="alert" style={{ margin: 0 }}>{photoError}</p>}
            {analyzing && <p className="info-box analyzing-box notice-in" style={{ margin: 0 }}>Looking at your photo and matching foods to the database…</p>}
            {aiNotice && <p className="info-box notice-in" style={{ margin: 0 }}>{aiNotice}</p>}
            {aiError && <p className="error-box notice-in" style={{ margin: 0 }}>{aiError}</p>}
          </div>
        </section>

        <section className="card" aria-labelledby="foods-step">
          <div className="card-head">
            <div>
              <div className="card-label">Step 2</div>
              <h2 className="card-title" id="foods-step">Foods</h2>
            </div>
            {items.length > 0 && <span className="badge">{items.length} item{items.length === 1 ? "" : "s"}</span>}
          </div>

          {unmatched.length > 0 && (
            <div className="stack-sm" style={{ marginBottom: 14 }}>
              {unmatched.map((u) => (
                <div key={u.key} className="unmatched item-in">
                  <div className="row-between" style={{ alignItems: "flex-start" }}>
                    <div>
                      <strong>{u.label}</strong> <span>· {u.portion ? `${u.portion}, ` : ""}about {Math.round(u.grams)} g</span>
                      <div style={{ marginTop: 3 }}>Not in the food database yet. Pick the closest match or log it with your own macros:</div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-icon"
                      onClick={() => setUnmatched((prev) => prev.filter((x) => x.key !== u.key))}
                      aria-label={`Dismiss ${u.label}`}
                    >
                      <Icon name="x" size={14} />
                    </button>
                  </div>
                  <div className="chip-row" style={{ marginTop: 8 }}>
                    {u.suggestions.slice(0, 4).map((s) => (
                      <button key={s.slug} type="button" className="btn btn-soft btn-sm" onClick={() => addSuggestion(u, s)}>
                        <Icon name="plus" size={13} /> {s.name}
                      </button>
                    ))}
                    <button
                      type="button"
                      className="btn btn-soft btn-sm"
                      onClick={() => openCustomForm({ label: u.label, grams: u.grams, portion: u.portion, key: u.key })}
                    >
                      <Icon name="plus" size={13} /> Log with my own macros
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {items.length > 0 ? (
            <div style={{ marginBottom: 16 }}>
              {items.map((it) => {
                const m = macrosFor(it.per100g, Number.isFinite(it.grams) ? it.grams : 0);
                return (
                  <div key={it.key} className="food-item item-in">
                    <div>
                      <div className="food-item-name">{it.name}</div>
                      <div className="food-item-meta">
                        {it.portionLabel ? `${it.portionLabel} · ` : ""}
                        {m.kcal} kcal · P {m.protein} g · C {m.carbs} g · F {m.fat} g
                      </div>
                    </div>
                    <div className="food-item-grams">
                      <label className="hint" htmlFor={`grams-${it.key}`}>Grams</label>
                      <div className="input-suffix">
                        <input
                          id={`grams-${it.key}`}
                          className="input"
                          type="number"
                          inputMode="decimal"
                          min={1}
                          max={5000}
                          step={5}
                          value={it.grams === 0 ? "" : it.grams}
                          onChange={(e) => updateGrams(it.key, e.target.value)}
                          aria-label={`Grams of ${it.name}`}
                        />
                        <span className="suffix">g</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm btn-icon"
                      onClick={() => removeItem(it.key)}
                      aria-label={`Remove ${it.name}`}
                    >
                      <Icon name="trash" size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="empty" style={{ padding: "8px 0 16px", textAlign: "left" }}>
              No foods yet — search the database below, analyze a photo, or create your own food to fill this list.
            </p>
          )}

          <div className="field">
            <label className="label" htmlFor="food-search">Search foods</label>
            <div style={{ position: "relative" }}>
              <input
                id="food-search"
                className="input"
                type="search"
                placeholder="Try “masala dosa”, “dal tadka”, “paneer”, “chai”…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSearchTouched(true);
                }}
                autoComplete="off"
                aria-describedby="food-search-hint"
                style={{ paddingLeft: 40 }}
              />
              <span style={{ position: "absolute", left: 13, top: "50%", transform: "translateY(-50%)", color: "var(--muted)", pointerEvents: "none" }}>
                <Icon name="search" size={17} />
              </span>
            </div>
            <span className="hint" id="food-search-hint">1,091 foods with household portions — USDA FoodData Central plus 630 Indian dishes, snacks and staples. Type at least 2 letters.</span>
          </div>

          <div aria-live="polite">
            {searching && <p className="hint" style={{ marginTop: 8 }}><span className="btn-spinner" aria-hidden="true" style={{ marginRight: 6, verticalAlign: "-2px" }} />Searching…</p>}
            {!searching && results.length > 0 && (
              <div className="food-search-results dropdown-in" role="listbox" aria-label="Food search results">
                {results.map((f) => (
                  <button
                    key={f.slug}
                    type="button"
                    role="option"
                    aria-selected={selected?.slug === f.slug}
                    className="search-result"
                    onClick={() => chooseFood(f)}
                  >
                    <span>
                      <span className="search-result-name" style={{ display: "block" }}>{f.name}</span>
                      <span className="search-result-meta">
                        {f.category ? `${f.category} · ` : ""}{Math.round(f.per100g.kcal)} kcal per 100 g · P {f.per100g.protein} g
                      </span>
                    </span>
                    <Icon name="plus" size={16} />
                  </button>
                ))}
              </div>
            )}
            {!searching && searchTouched && query.trim().length >= 2 && results.length === 0 && (
              <p className="hint" style={{ marginTop: 8 }}>No foods match “{query.trim()}”. Try a simpler name, like “rice” or “egg”.</p>
            )}
          </div>

          <div className="chip-row" style={{ marginTop: 12 }}>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={toggleCustomForm}
              aria-expanded={showCustomForm}
              aria-controls="custom-food-form"
            >
              <Icon name="plus" size={14} /> {showCustomForm ? "Close custom food" : "Create your own food"}
            </button>
            {!showCustomForm && customFoods.length > 0 && (
              <span className="hint" style={{ alignSelf: "center" }}>Your saved foods also show up in search.</span>
            )}
          </div>

          {showCustomForm && (
            <div id="custom-food-form" className="portion-picker dropdown-in" style={{ marginTop: 10 }}>
              <div className="row-between" style={{ alignItems: "flex-start" }}>
                <div>
                  <div className="card-label">Your own food</div>
                  <strong style={{ fontFamily: "var(--font-display)", fontSize: 18, letterSpacing: "-0.015em" }}>
                    Create &amp; add to this meal
                  </strong>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm btn-icon"
                  onClick={() => setShowCustomForm(false)}
                  aria-label="Close custom food form"
                >
                  <Icon name="x" size={15} />
                </button>
              </div>
              <div className="field">
                <label className="label" htmlFor="custom-food-name">Food name</label>
                <input
                  id="custom-food-name"
                  className="input"
                  type="text"
                  maxLength={80}
                  placeholder="e.g. Homemade paneer curry"
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                />
              </div>
              <div className="form-grid">
                <div className="field">
                  <label className="label" htmlFor="custom-serving-label">Serving name</label>
                  <input
                    id="custom-serving-label"
                    className="input"
                    type="text"
                    maxLength={60}
                    placeholder="1 serving"
                    value={cServingLabel}
                    onChange={(e) => setCServingLabel(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor="custom-serving-grams">Serving weight (g)</label>
                  <input
                    id="custom-serving-grams"
                    className="input"
                    type="number"
                    inputMode="decimal"
                    min={1}
                    max={5000}
                    step={5}
                    value={cServingGrams}
                    onChange={(e) => setCServingGrams(e.target.value)}
                  />
                </div>
              </div>
              <p className="hint" style={{ marginTop: -4 }}>
                Enter the nutrition for that one serving. If you do not know its weight, leave 100 g — the numbers are saved exactly as you type them.
              </p>
              <div className="form-grid-3">
                <div className="field">
                  <label className="label" htmlFor="custom-kcal">Calories (kcal)</label>
                  <input
                    id="custom-kcal"
                    className="input"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={1}
                    placeholder="0"
                    value={cKcal}
                    onChange={(e) => setCKcal(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor="custom-protein">Protein (g)</label>
                  <input
                    id="custom-protein"
                    className="input"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={0.1}
                    placeholder="0"
                    value={cProtein}
                    onChange={(e) => setCProtein(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor="custom-carbs">Carbs (g)</label>
                  <input
                    id="custom-carbs"
                    className="input"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={0.1}
                    placeholder="0"
                    value={cCarbs}
                    onChange={(e) => setCCarbs(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor="custom-fat">Fat (g)</label>
                  <input
                    id="custom-fat"
                    className="input"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={0.1}
                    placeholder="0"
                    value={cFat}
                    onChange={(e) => setCFat(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label className="label" htmlFor="custom-fiber">Fiber (g)</label>
                  <input
                    id="custom-fiber"
                    className="input"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step={0.1}
                    placeholder="Optional"
                    value={cFiber}
                    onChange={(e) => setCFiber(e.target.value)}
                  />
                </div>
              </div>
              <div aria-live="assertive">
                {customError && <p className="error-box" role="alert" style={{ margin: 0 }}>{customError}</p>}
              </div>
              <div className="chip-row">
                <button type="button" className="btn btn-primary btn-sm" onClick={saveCustomFood} disabled={customSaving}>
                  {customSaving ? <span className="btn-spinner" aria-hidden="true" /> : <Icon name="plus" size={15} />} {customSaving ? "Saving…" : "Save & add to meal"}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    resetCustomForm();
                    setShowCustomForm(false);
                  }}
                  disabled={customSaving}
                >
                  Cancel
                </button>
              </div>
              {customFoods.length > 0 && (
                <div>
                  <div className="card-label">Your saved foods</div>
                  {customFoods.map((f) => {
                    const serving = f.portions[0] ?? { label: "1 serving", grams: 100 };
                    const m = macrosFor(f.per100g, serving.grams);
                    return (
                      <div key={f.slug} className="food-item item-in">
                        <div>
                          <div className="food-item-name">{f.name}</div>
                          <div className="food-item-meta">
                            {serving.label} · {m.kcal} kcal · P {m.protein} g · C {m.carbs} g · F {m.fat} g
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() => {
                            chooseFood(f);
                            setShowCustomForm(false);
                          }}
                        >
                          Add
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm btn-icon"
                          onClick={() => removeCustomFood(f.slug)}
                          disabled={deletingCustom === f.slug}
                          aria-label={`Delete ${f.name}`}
                        >
                          {deletingCustom === f.slug ? <span className="btn-spinner" aria-hidden="true" /> : <Icon name="trash" size={15} />}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {selected && (
            <div className="portion-picker dropdown-in" aria-label={`Portion for ${selected.name}`}>
              <div className="row-between" style={{ alignItems: "flex-start" }}>
                <div>
                  <div className="card-label">Selected food</div>
                  <strong style={{ fontFamily: "var(--font-display)", fontSize: 18, letterSpacing: "-0.015em" }}>{selected.name}</strong>
                  <div className="hint">{Math.round(selected.per100g.kcal)} kcal · P {selected.per100g.protein} g · C {selected.per100g.carbs} g · F {selected.per100g.fat} g per 100 g</div>
                </div>
                <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={clearPicker} aria-label="Close portion picker">
                  <Icon name="x" size={15} />
                </button>
              </div>

              <div className="portion-row">
                <div className="field">
                  <label className="label" htmlFor="portion-select">Portion</label>
                  <select
                    id="portion-select"
                    className="select"
                    value={portionIdx}
                    onChange={(e) => onPortionChange(e.target.value)}
                  >
                    {selected.portions.map((p, i) => (
                      <option key={`${p.label}-${i}`} value={i}>
                        {p.label} ({p.grams} g)
                      </option>
                    ))}
                    <option value={-1}>Custom amount (grams)</option>
                  </select>
                </div>
                <div className="field">
                  <label className="label" htmlFor="portion-grams">Grams</label>
                  <input
                    id="portion-grams"
                    className="input"
                    type="number"
                    inputMode="decimal"
                    min={1}
                    max={5000}
                    step={5}
                    value={gramsInput}
                    onChange={(e) => {
                      setGramsInput(e.target.value);
                      if (portionIdx !== -1) setPortionIdx(-1);
                    }}
                  />
                </div>
                <div className="field">
                  <span className="label">Nutrition</span>
                  <div className="hint" style={{ paddingTop: 8, fontVariantNumeric: "tabular-nums" }} aria-live="polite">
                    {pickerMacros ? `${pickerMacros.kcal} kcal · P ${pickerMacros.protein} g` : "—"}
                  </div>
                </div>
                <button type="button" className="btn btn-primary" onClick={addSelected} disabled={!pickerMacros}>
                  <Icon name="plus" size={16} /> Add
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="card" aria-labelledby="details-step">
          <div className="card-head">
            <div>
              <div className="card-label">Step 3</div>
              <h2 className="card-title" id="details-step">Meal details</h2>
            </div>
          </div>
          <div className="stack">
            <div className="field">
              <label className="label" htmlFor="meal-name">Meal name</label>
              <input
                id="meal-name"
                className="input"
                type="text"
                maxLength={100}
                placeholder="e.g. Salmon grain bowl"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="field">
              <span className="label" id="meal-type-label">Meal</span>
              <div className="seg" role="group" aria-labelledby="meal-type-label">
                {MEAL_TYPES.map((t) => (
                  <button key={t.id} type="button" aria-pressed={mealType === t.id} onClick={() => setMealType(t.id)}>
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="form-grid">
              <div className="field">
                <label className="label" htmlFor="meal-date">Date</label>
                <input
                  id="meal-date"
                  className="input"
                  type="date"
                  max={today}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="cooking-method">How was it cooked?</label>
                <select id="cooking-method" className="select" value={cookingMethod} onChange={(e) => setCookingMethod(e.target.value)}>
                  {COOKING_METHODS.map((m) => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </div>
            </div>
            <p className="hint" style={{ marginTop: -4 }}>
              {adj.note}
              {adj.oilG > 0 ? ` — adds about ${adj.kcal} kcal and ${adj.oilG} g fat to the whole meal.` : "."}
            </p>
            <div className="field">
              <label className="label" htmlFor="meal-notes">Notes <span style={{ fontWeight: 400, color: "var(--muted)" }}>(optional)</span></label>
              <textarea
                id="meal-notes"
                className="textarea"
                maxLength={500}
                placeholder="Hunger, cravings, how it sat with you…"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
        </section>
      </div>

      <aside className="totals-sticky" aria-label="Meal summary">
        <section className="card">
          <div className="card-label">This meal</div>
          <div className="row" style={{ alignItems: "baseline", gap: 8, marginTop: 6 }}>
            <span className="totals-number"><AnimatedNumber value={totals.kcal} /></span>
            <span className="muted">kcal</span>
          </div>
          <p className="hint" style={{ marginTop: 4 }}>
            {goals.targetKcal > 0 ? `${Math.round((totals.kcal / goals.targetKcal) * 100)}% of your ${goals.targetKcal} kcal daily target` : "Live estimate from your foods"}
          </p>
          <div className="totals-macros" style={{ marginTop: 14 }}>
            <div className="totals-macro"><b><AnimatedNumber value={totals.protein} decimals={1} /> g</b><span>Protein</span></div>
            <div className="totals-macro"><b><AnimatedNumber value={totals.carbs} decimals={1} /> g</b><span>Carbs</span></div>
            <div className="totals-macro"><b><AnimatedNumber value={totals.fat} decimals={1} /> g</b><span>Fat</span></div>
          </div>
          {adj.oilG > 0 && (
            <p className="meal-oil-note" style={{ marginTop: 12 }}>
              Includes {adj.oilG} g cooking oil ({adj.kcal} kcal) for “{adj.label}”.
            </p>
          )}
          <button type="button" className="btn btn-primary btn-block btn-lg" style={{ marginTop: 16 }} onClick={saveMeal} disabled={saving}>
            {saving && <span className="btn-spinner" aria-hidden="true" />} {saving ? "Saving meal…" : "Save meal"}
            {!saving && <Icon name="check" size={18} />}
          </button>
          <div aria-live="assertive">
            {saveError && <p className="error-box" role="alert" style={{ marginTop: 10 }}>{saveError}</p>}
          </div>
          <p className="hint" style={{ marginTop: 10 }}>
            Nutrition is recalculated on the server from the database and saved with your meal.
          </p>
        </section>

        <section className="card card-soft">
          <div className="card-label">Daily targets</div>
          <div className="stack-sm" style={{ marginTop: 10, fontSize: 13 }}>
            <div className="row-between"><span className="muted">Calories</span><strong>{goals.targetKcal} kcal</strong></div>
            <div className="row-between"><span className="muted">Protein</span><strong>{goals.proteinTarget} g</strong></div>
            <div className="row-between"><span className="muted">Carbs</span><strong>{goals.carbsTarget} g</strong></div>
            <div className="row-between"><span className="muted">Fat</span><strong>{goals.fatTarget} g</strong></div>
          </div>
          <Link href={`/settings`} className="btn-link" style={{ marginTop: 12, display: "inline-block", fontSize: 13 }}>
            Adjust goals in settings
          </Link>
        </section>
      </aside>
    </div>
  );
}
