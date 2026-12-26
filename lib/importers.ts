export type DailyImport = {
  kind: "daily";
  source: string;
  date: string;
  steps: number | null;
  activeKcal: number | null;
  restingHr: number | null;
  weightKg: number | null;
  sleepMin: number | null;
};

export type WorkoutImport = {
  kind: "workout";
  source: string;
  date: string;
  name: string;
  category: "strength" | "cardio" | "flexibility";
  durationMin: number;
  kcal: number;
  avgHr: number | null;
};

export type ParsedImport = {
  source: string;
  format: "apple_health_xml" | "csv" | "json";
  daily: DailyImport[];
  workouts: WorkoutImport[];
  warnings: string[];
};

const MAX_RECORDS = 5000;

function toIsoDate(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    const d = `${iso[1]}-${iso[2]}-${iso[3]}`;
    return isRealDate(d) ? d : null;
  }
  const slash = raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (slash) {
    let month = Number(slash[1]);
    let day = Number(slash[2]);
    if (month > 12 && day <= 12) {
      [month, day] = [day, month];
    }
    const d = `${slash[3]}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return isRealDate(d) ? d : null;
  }
  const dot = raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (dot) {
    const d = `${dot[3]}-${String(Number(dot[2])).padStart(2, "0")}-${String(Number(dot[1])).padStart(2, "0")}`;
    return isRealDate(d) ? d : null;
  }
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getUTCFullYear();
    const m = String(parsed.getUTCMonth() + 1).padStart(2, "0");
    const d = String(parsed.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return null;
}

function isRealDate(d: string): boolean {
  const date = new Date(`${d}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === d;
}

function parseNum(value: string | number | null | undefined): number | null {
  if (value == null) return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const cleaned = value.replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  if (!cleaned) return null;
  const n = Number(cleaned[0]);
  return Number.isFinite(n) ? n : null;
}

function parseDurationMinutes(value: string | number | null | undefined): number | null {
  if (value == null) return null;
  if (typeof value === "number") return finitePositive(value);
  const raw = value.trim().toLowerCase();
  if (!raw) return null;
  const hm = raw.match(/(?:(\d+(?:\.\d+)?)\s*h)?\s*(?:(\d+(?:\.\d+)?)\s*m(?:in)?)?/);
  if (/h|min|m\b/.test(raw) && hm && (hm[1] || hm[2])) {
    const mins = Number(hm[1] ?? 0) * 60 + Number(hm[2] ?? 0);
    if (mins > 0) return Math.round(mins);
  }
  const clock = raw.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (clock) {
    return Math.round(Number(clock[1]) * 60 + Number(clock[2]) + (clock[3] ? Number(clock[3]) / 60 : 0));
  }
  const n = parseNum(raw);
  return n != null ? finitePositive(n) : null;
}

function finitePositive(n: number): number | null {
  return Number.isFinite(n) && n > 0 ? n : null;
}

function parseSleepMinutes(value: string | number | null | undefined): number | null {
  if (value == null) return null;
  if (typeof value === "number") return finitePositive(value);
  const raw = value.trim().toLowerCase();
  if (!raw) return null;
  if (/^\d{1,2}:\d{2}/.test(raw)) {
    const parts = raw.split(":").map(Number);
    return finitePositive(parts[0] * 60 + (parts[1] ?? 0));
  }
  const h = raw.match(/(\d+(?:\.\d+)?)\s*h/i);
  const m = raw.match(/(\d+(?:\.\d+)?)\s*m/i);
  if (h || m) {
    const mins = (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0);
    return finitePositive(mins);
  }
  return parseNum(raw);
}

function normalizeSource(fileName: string, hint: string): string {
  const lower = `${fileName} ${hint}`.toLowerCase();
  if (lower.includes("apple")) return "apple_health";
  if (lower.includes("fitbit")) return "fitbit";
  if (lower.includes("garmin")) return "garmin";
  if (lower.includes("google")) return "google_fit";
  if (lower.includes("withings")) return "withings";
  if (lower.includes("oura")) return "oura";
  if (lower.includes("samsung")) return "samsung_health";
  if (lower.includes("strava")) return "strava";
  return "device_import";
}

// ---------------------------------------------------------------------------
// Apple Health export.xml
// ---------------------------------------------------------------------------

function parseAttrs(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([A-Za-z_][\w:-]*)="([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tag))) attrs[m[1]] = m[2];
  return attrs;
}

function appleWorkoutName(type: string): string {
  const stripped = type.replace(/^HKWorkoutActivityType/, "");
  // Split camelCase into words.
  const words = stripped
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .replace(/\bHIIT\b/g, "HIIT");
  if (!words) return "Workout";
  return words.replace(/\bAnd\b/g, "&").trim();
}

function appleCategory(name: string): "strength" | "cardio" | "flexibility" {
  const n = name.toLowerCase();
  if (/yoga|pilates|flexibility|stretch|cooldown|mind/.test(n)) return "flexibility";
  if (/strength|weight|functional|core|cross|calisthenics|climbing/.test(n)) return "strength";
  return "cardio";
}

type DailyAccum = {
  date: string;
  steps: number;
  activeKcal: number;
  restingHrSum: number;
  restingHrCount: number;
  weightKg: number | null;
  weightStamp: string;
  sleepIntervals: [number, number][];
};

export function parseAppleHealthXml(content: string, fileName = "export.xml"): ParsedImport {
  const source = normalizeSource(fileName, "apple health");
  const warnings: string[] = [];
  const days = new Map<string, DailyAccum>();
  const workouts: WorkoutImport[] = [];
  let processed = 0;
  let skipped = 0;

  const day = (date: string): DailyAccum => {
    let d = days.get(date);
    if (!d) {
      d = { date, steps: 0, activeKcal: 0, restingHrSum: 0, restingHrCount: 0, weightKg: null, weightStamp: "", sleepIntervals: [] };
      days.set(date, d);
    }
    return d;
  };

  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("<Record ") && !trimmed.startsWith("<Workout ")) continue;
    if (processed >= MAX_RECORDS) {
      warnings.push(`Only the first ${MAX_RECORDS.toLocaleString()} records in this file were read.`);
      break;
    }
    const a = parseAttrs(trimmed);
    if (trimmed.startsWith("<Workout ")) {
      const date = toIsoDate(a.startDate ?? "");
      const durationRaw = parseNum(a.duration);
      if (!date || durationRaw == null) {
        skipped++;
        continue;
      }
      let minutes = durationRaw;
      const unit = (a.durationUnit ?? "min").toLowerCase();
      if (unit.startsWith("h")) minutes = durationRaw * 60;
      else if (unit.startsWith("s")) minutes = durationRaw / 60;
      let kcal = parseNum(a.totalEnergyBurned) ?? 0;
      if ((a.totalEnergyBurnedUnit ?? "").toLowerCase().includes("kj")) kcal = kcal / 4.184;
      const name = appleWorkoutName(a.workoutActivityType ?? "Workout");
      workouts.push({
        kind: "workout",
        source,
        date,
        name,
        category: appleCategory(name),
        durationMin: Math.max(1, Math.round(minutes)),
        kcal: Math.max(0, Math.round(kcal)),
        avgHr: null,
      });
      processed++;
      continue;
    }
    const type = a.type ?? "";
    const date = toIsoDate(a.startDate ?? "");
    if (!date) {
      skipped++;
      continue;
    }
    const value = parseNum(a.value);
    const unit = (a.unit ?? "").toLowerCase();
    if (type.includes("StepCount") && value != null) {
      day(date).steps += value;
    } else if (type.includes("ActiveEnergyBurned") && value != null) {
      day(date).activeKcal += unit.includes("kj") ? value / 4.184 : value;
    } else if (type.includes("RestingHeartRate") && value != null && value > 25 && value < 240) {
      const d = day(date);
      d.restingHrSum += value;
      d.restingHrCount++;
    } else if (type.includes("BodyMass") && value != null) {
      const kg = unit.includes("lb") ? value * 0.45359237 : value;
      if (kg > 20 && kg < 400) {
        const d = day(date);
        const stamp = a.startDate ?? "";
        if (!d.weightKg || stamp >= d.weightStamp) {
          d.weightKg = Math.round(kg * 10) / 10;
          d.weightStamp = stamp;
        }
      }
    } else if (type.includes("SleepAnalysis")) {
      const start = Date.parse((a.startDate ?? "").replace(" ", "T"));
      const end = Date.parse((a.endDate ?? "").replace(" ", "T"));
      const val = (a.value ?? "").toLowerCase();
      const asleep = val.includes("asleep") || val === "1" || val.includes("core") || val.includes("deep") || val.includes("rem");
      if (asleep && Number.isFinite(start) && Number.isFinite(end) && end > start) {
        day(date).sleepIntervals.push([start, end]);
      }
    } else {
      continue;
    }
    processed++;
  }

  const daily: DailyImport[] = [];
  for (const d of [...days.values()].sort((a, b) => a.date.localeCompare(b.date))) {
    let sleepMin: number | null = null;
    if (d.sleepIntervals.length) {
      const sorted = [...d.sleepIntervals].sort((a, b) => a[0] - b[0]);
      let totalMs = 0;
      let curStart = sorted[0][0];
      let curEnd = sorted[0][1];
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i][0] <= curEnd) curEnd = Math.max(curEnd, sorted[i][1]);
        else {
          totalMs += curEnd - curStart;
          curStart = sorted[i][0];
          curEnd = sorted[i][1];
        }
      }
      totalMs += curEnd - curStart;
      sleepMin = Math.round(totalMs / 60000);
    }
    daily.push({
      kind: "daily",
      source,
      date: d.date,
      steps: d.steps > 0 ? Math.round(d.steps) : null,
      activeKcal: d.activeKcal > 0 ? Math.round(d.activeKcal) : null,
      restingHr: d.restingHrCount ? Math.round(d.restingHrSum / d.restingHrCount) : null,
      weightKg: d.weightKg,
      sleepMin,
    });
  }
  if (skipped) warnings.push(`${skipped} record(s) had no readable date or value and were skipped.`);
  if (!daily.length && !workouts.length) warnings.push("No steps, energy, heart rate, sleep, weight or workout records were found in this file.");
  return { source, format: "apple_health_xml", daily, workouts, warnings };
}

// ---------------------------------------------------------------------------
// CSV (Fitbit, Garmin, Google Fit / Takeout, generic trackers)
// ---------------------------------------------------------------------------

export function parseCsv(content: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    if (inQuotes) {
      if (ch === '"') {
        if (content[i + 1] === '"') {
          cell += '"';
          i++;
        } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      cell = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else if (ch !== "\r") {
      cell += ch;
    }
  }
  if (cell.length || row.length) {
    row.push(cell);
    if (row.some((c) => c.trim() !== "")) rows.push(row);
  }
  return rows;
}

function findCol(headers: string[], patterns: RegExp[]): number {
  for (const pattern of patterns) {
    const idx = headers.findIndex((h) => pattern.test(h));
    if (idx >= 0) return idx;
  }
  return -1;
}

export function parseCsvImport(content: string, fileName = "export.csv"): ParsedImport {
  const rows = parseCsv(content.replace(/^\uFEFF/, ""));
  if (rows.length < 2) throw new Error("The CSV file has no data rows.");
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const source = normalizeSource(fileName, headers.join(" "));
  const warnings: string[] = [];
  const col = {
    date: findCol(headers, [/^date$/, /^day$/, /activity date/, /start time/, /^time$/, /timestamp/, /date\/time/, /^start$/]),
    steps: findCol(headers, [/^steps$/, /total steps/, /step count/, /^step_count$/]),
    activeKcal: findCol(headers, [/active calories/, /active_kcal/, /calories burned/, /calories burn/, /^calories$/, /energy burned/]),
    restingHr: findCol(headers, [/resting heart rate/, /resting hr/, /resting_hr/, /resting heartrate/]),
    weight: findCol(headers, [/^weight/, /body weight/, /bodyweight/]),
    sleep: findCol(headers, [/minutes asleep/, /sleep duration/, /sleep minutes/, /sleep_min/, /total sleep/, /^sleep$/]),
    activity: findCol(headers, [/activity type/, /^activity$/, /^workout$/, /exercise/, /^sport$/]),
    duration: findCol(headers, [/duration minutes/, /active time/, /^duration$/, /^minutes$/, /elapsed time/, /moving time/]),
    workoutKcal: findCol(headers, [/calories burned/, /^calories$/, /active calories/, /energy/]),
    avgHr: findCol(headers, [/average heart rate/, /avg heart rate/, /avg hr/, /average hr/]),
  };
  if (col.date < 0) {
    throw new Error("Could not find a date column. Include a header such as Date or Start Time.");
  }
  if (col.steps < 0 && col.activeKcal < 0 && col.restingHr < 0 && col.weight < 0 && col.sleep < 0 && col.activity < 0) {
    throw new Error("No recognized metrics. CSV headers should include one of: Date, Steps, Active Calories, Resting Heart Rate, Weight, Sleep Duration, Activity Type.");
  }
  const weightColHeader = col.weight >= 0 ? headers[col.weight] : "";
  const weightInLb = /\(lb|pounds|\blbs\b/.test(weightColHeader);
  const sleepIsHours = col.sleep >= 0 && /\(h|hours/.test(headers[col.sleep]);

  const dailyMap = new Map<string, DailyImport & { hrSum: number; hrCount: number }>();
  const workouts: WorkoutImport[] = [];
  const daily = (date: string) => {
    let d = dailyMap.get(date);
    if (!d) {
      d = { kind: "daily", source, date, steps: null, activeKcal: null, restingHr: null, weightKg: null, sleepMin: null, hrSum: 0, hrCount: 0 };
      dailyMap.set(date, d);
    }
    return d;
  };

  for (const r of rows.slice(1)) {
    if (workouts.length + dailyMap.size > MAX_RECORDS) {
      warnings.push(`Only the first ${MAX_RECORDS.toLocaleString()} rows were read.`);
      break;
    }
    const rawDate = r[col.date] ?? "";
    const date = toIsoDate(rawDate);
    if (!date) continue;
    const steps = col.steps >= 0 ? parseNum(r[col.steps]) : null;
    const kcal = col.activeKcal >= 0 ? parseNum(r[col.activeKcal]) : null;
    const rhr = col.restingHr >= 0 ? parseNum(r[col.restingHr]) : null;
    const weightRaw = col.weight >= 0 ? parseNum(r[col.weight]) : null;
    const weightKg = weightRaw != null ? Math.round((weightInLb ? weightRaw * 0.45359237 : weightRaw) * 10) / 10 : null;
    let sleepMin = col.sleep >= 0 ? parseSleepMinutes(r[col.sleep]) : null;
    if (sleepMin != null && sleepIsHours) sleepMin = Math.round(sleepMin * 60);
    if (sleepMin != null && sleepMin > 600 && !/min/.test(headers[col.sleep]) && /sleep/.test(headers[col.sleep])) {
      // Values like 452 are minutes already; leave as is.
    }
    const activity = col.activity >= 0 ? (r[col.activity] ?? "").trim() : "";
    const duration = col.duration >= 0 ? parseDurationMinutes(r[col.duration]) : null;

    if (activity && duration && activity.toLowerCase() !== "sedentary") {
      const wKcalRaw = col.workoutKcal >= 0 ? parseNum(r[col.workoutKcal]) : kcal;
      workouts.push({
        kind: "workout",
        source,
        date,
        name: activity,
        category: appleCategory(activity),
        durationMin: Math.max(1, Math.round(duration)),
        kcal: Math.max(0, Math.round(wKcalRaw ?? 0)),
        avgHr: col.avgHr >= 0 ? parseNum(r[col.avgHr]) : null,
      });
      // Avoid double counting the same row's steps/kcal as a daily summary when it is an activity row
      // unless the file also contains daily totals (detected by presence of Steps column on same row).
      if (steps == null && kcal == null && rhr == null && weightKg == null && sleepMin == null) continue;
    }

    if (steps == null && kcal == null && rhr == null && weightKg == null && sleepMin == null) continue;
    const d = daily(date);
    if (steps != null) d.steps = (d.steps ?? 0) + Math.max(0, steps);
    if (kcal != null) d.activeKcal = (d.activeKcal ?? 0) + Math.max(0, kcal);
    if (rhr != null && rhr > 25 && rhr < 240) {
      d.hrSum += rhr;
      d.hrCount++;
    }
    if (weightKg != null && weightKg > 20 && weightKg < 400) d.weightKg = weightKg;
    if (sleepMin != null && sleepMin > 0 && sleepMin < 24 * 60) d.sleepMin = (d.sleepMin ?? 0) + sleepMin;
  }

  const dailyOut: DailyImport[] = [...dailyMap.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((d) => ({
      kind: "daily",
      source: d.source,
      date: d.date,
      steps: d.steps != null ? Math.round(d.steps) : null,
      activeKcal: d.activeKcal != null ? Math.round(d.activeKcal) : null,
      restingHr: d.hrCount ? Math.round(d.hrSum / d.hrCount) : null,
      weightKg: d.weightKg,
      sleepMin: d.sleepMin != null ? Math.round(d.sleepMin) : null,
    }));

  if (!dailyOut.length && !workouts.length) {
    throw new Error("No usable rows found. Check that dates and metric values are filled in.");
  }
  return { source, format: "csv", daily: dailyOut, workouts, warnings };
}

// ---------------------------------------------------------------------------
// JSON (generic export or API dump)
// ---------------------------------------------------------------------------

function pick(obj: Record<string, unknown>, keys: string[]): unknown {
  for (const k of keys) {
    if (obj[k] != null) return obj[k];
    const lower = Object.keys(obj).find((x) => x.toLowerCase() === k.toLowerCase());
    if (lower && obj[lower] != null) return obj[lower];
  }
  return undefined;
}

export function parseJsonImport(content: string, fileName = "export.json"): ParsedImport {
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    throw new Error("This file is not valid JSON.");
  }
  let entries: unknown[] = [];
  if (Array.isArray(raw)) entries = raw;
  else if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    const candidate = obj.records ?? obj.data ?? obj.entries ?? obj.days;
    if (Array.isArray(candidate)) entries = candidate;
  }
  if (!entries.length) throw new Error("Expected a JSON array of records (or { records: [...] }).");
  const source = normalizeSource(fileName, "json");
  const warnings: string[] = [];
  const dailyMap = new Map<string, DailyImport>();
  const workouts: WorkoutImport[] = [];

  for (const item of entries.slice(0, MAX_RECORDS)) {
    if (!item || typeof item !== "object") continue;
    const o = item as Record<string, unknown>;
    const date = toIsoDate(String(pick(o, ["date", "startDate", "start_date", "day", "timestamp"]) ?? ""));
    if (!date) continue;
    const steps = parseNum(pick(o, ["steps", "stepCount", "step_count", "totalSteps"]) as string | number | undefined);
    let activeKcal = parseNum(pick(o, ["activeKcal", "active_kcal", "activeCalories", "active_calories", "caloriesBurned", "calories_burned", "calories"]) as string | number | undefined);
    const restingHr = parseNum(pick(o, ["restingHr", "resting_hr", "restingHeartRate", "resting_heart_rate"]) as string | number | undefined);
    let weightKg = parseNum(pick(o, ["weightKg", "weight_kg", "weight"]) as string | number | undefined);
    const weightLb = parseNum(pick(o, ["weightLbs", "weight_lbs", "weightLb"]) as string | number | undefined);
    if (weightLb != null) weightKg = weightLb * 0.45359237;
    const sleepRaw = pick(o, ["sleepMin", "sleep_min", "sleepMinutes", "sleep_minutes", "sleepDuration", "sleep"]);
    const sleepMin = sleepRaw != null ? parseSleepMinutes(sleepRaw as string | number) : null;
    const wk = pick(o, ["workout", "activity"]);
    const wkObj = wk && typeof wk === "object" ? (wk as Record<string, unknown>) : null;
    const activityName = wkObj ? pick(wkObj, ["name", "type", "activity"]) : pick(o, ["activityType", "activity_type", "workoutName"]);
    const duration = parseDurationMinutes(
      (wkObj ? pick(wkObj, ["minutes", "duration", "durationMin", "duration_min"]) : pick(o, ["durationMin", "duration_min", "duration", "minutes"])) as string | number | undefined
    );
    if (typeof activityName === "string" && activityName && duration) {
      const wKcal = parseNum(
        (wkObj ? pick(wkObj, ["kcal", "calories"]) : pick(o, ["kcal", "calories"])) as string | number | undefined
      );
      workouts.push({
        kind: "workout",
        source,
        date,
        name: activityName,
        category: appleCategory(activityName),
        durationMin: Math.max(1, Math.round(duration)),
        kcal: Math.max(0, Math.round(wKcal ?? 0)),
        avgHr: parseNum(pick(o, ["avgHr", "avg_hr", "averageHeartRate"]) as string | number | undefined),
      });
      if (steps == null && activeKcal == null && restingHr == null && weightKg == null && sleepMin == null) continue;
    }
    if (steps == null && activeKcal == null && restingHr == null && weightKg == null && sleepMin == null) continue;
    const prev = dailyMap.get(date);
    dailyMap.set(date, {
      kind: "daily",
      source,
      date,
      steps: steps != null ? Math.round((prev?.steps ?? 0) + steps) : (prev?.steps ?? null),
      activeKcal: activeKcal != null ? Math.round((prev?.activeKcal ?? 0) + activeKcal) : (prev?.activeKcal ?? null),
      restingHr: restingHr != null ? Math.round(restingHr) : (prev?.restingHr ?? null),
      weightKg: weightKg != null ? Math.round(weightKg * 10) / 10 : (prev?.weightKg ?? null),
      sleepMin: sleepMin != null ? Math.round((prev?.sleepMin ?? 0) + sleepMin) : (prev?.sleepMin ?? null),
    });
    if (sleepRaw != null && sleepMin == null) warnings.push("A sleep value could not be read.");
  }
  const daily = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));
  if (!daily.length && !workouts.length) throw new Error("No records with a date and a metric were found in the JSON.");
  return { source, format: "json", daily, workouts, warnings };
}

export function parseHealthFile(fileName: string, content: string): ParsedImport {
  const trimmed = content.trimStart();
  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith(".zip")) {
    throw new Error("ZIP files are not supported directly. Unzip your Apple Health export and upload export.xml, or upload a CSV/JSON export from your tracker.");
  }
  if (trimmed.startsWith("<") && (trimmed.includes("<HealthData") || trimmed.includes("HKQuantityTypeIdentifier") || trimmed.includes("<Workout"))) {
    return parseAppleHealthXml(content, fileName);
  }
  if (lowerName.endsWith(".json") || trimmed.startsWith("[") || trimmed.startsWith("{")) {
    return parseJsonImport(content, fileName);
  }
  return parseCsvImport(content, fileName);
}
