import { addDays, dateLabel, lastNDates, todayStr, weekdayShort } from "./dates";
import {
  getActivityDates,
  getDailyTotals,
  getLatestWeight,
  getMealsByDate,
  getWearableTotalsByDate,
  getWaterByDate,
  getWeightLogs,
  getWorkoutsInRange,
  getUserGoals,
  UserGoals,
} from "./queries";
import type { SessionUser } from "./auth";

export type Insight = {
  tone: "positive" | "tip" | "warn" | "neutral";
  title: string;
  body: string;
};

export type DayStat = {
  date: string;
  label: string;
  kcalIn: number;
  kcalOut: number;
  protein: number;
  carbs: number;
  fat: number;
  waterMl: number;
  workoutCount: number;
  workoutMinutes: number;
  steps: number;
  activeKcal: number;
  weightKg: number | null;
  hasMeals: boolean;
};

export type WorkoutBucket = { label: string; minutes: number; count: number; kcal: number };

export type Analytics = {
  days: number;
  start: string;
  end: string;
  daily: DayStat[];
  goals: UserGoals;
  loggedMealDays: number;
  loggedWorkoutDays: number;
  avg: {
    kcalIn: number;
    protein: number;
    carbs: number;
    fat: number;
    waterMl: number;
    steps: number;
    workoutMinutesPerWeek: number;
  };
  totals: { kcalIn: number; kcalOut: number; workouts: number; workoutMinutes: number };
  weightSeries: { date: string; label: string; kg: number }[];
  weightChange: number | null;
  workoutBuckets: WorkoutBucket[];
  insights: Insight[];
  streak: number;
};

export function computeStreak(datesDesc: string[], today = todayStr()): number {
  if (!datesDesc.length) return 0;
  const set = new Set(datesDesc);
  let cursor: string;
  if (set.has(today)) cursor = today;
  else if (set.has(addDays(today, -1))) cursor = addDays(today, -1);
  else return 0;
  let count = 0;
  while (set.has(cursor)) {
    count++;
    cursor = addDays(cursor, -1);
  }
  return count;
}

export async function getStreak(userId: number): Promise<number> {
  return computeStreak(await getActivityDates(userId), todayStr());
}

export async function getAnalytics(user: SessionUser, days: number): Promise<Analytics> {
  const safeDays = [7, 30, 90].includes(days) ? days : 7;
  const end = todayStr();
  const start = addDays(end, -(safeDays - 1));
  const dates = lastNDates(safeDays, end);
  const goals = await getUserGoals(user);

  const workouts = await getWorkoutsInRange(user.id, start, end);
  const [wearable, weightLogs] = await Promise.all([
    getWearableTotalsByDate(user.id, start, end),
    getWeightLogs(user.id, start),
  ]);

  const workoutByDate = new Map<string, { count: number; minutes: number; kcal: number }>();
  for (const w of workouts) {
    const cur = workoutByDate.get(w.date) ?? { count: 0, minutes: 0, kcal: 0 };
    cur.count += 1;
    cur.minutes += w.duration_min;
    cur.kcal += w.kcal_burned;
    workoutByDate.set(w.date, cur);
  }

  const daily: DayStat[] = await Promise.all(
    dates.map(async (date) => {
      const totals = await getDailyTotals(user.id, date);
      const w = workoutByDate.get(date) ?? { count: 0, minutes: 0, kcal: 0 };
      const mealsOnDay = (await getMealsByDate(user.id, date)).length;
      const water = (await getWaterByDate(user.id, date)).totalMl;
      const wear = wearable.get(date);
      return {
        date,
        label: safeDays <= 7 ? weekdayShort(date) : dateLabel(date).replace(/^[A-Za-z]+, /, ""),
        kcalIn: totals.kcal,
        kcalOut: w.kcal,
        protein: totals.protein,
        carbs: totals.carbs,
        fat: totals.fat,
        waterMl: water,
        workoutCount: w.count,
        workoutMinutes: w.minutes,
        steps: wear?.steps ?? 0,
        activeKcal: wear?.activeKcal ?? 0,
        weightKg: wear?.weightKg ?? null,
        hasMeals: mealsOnDay > 0,
      };
    })
  );

  const mealDays = daily.filter((d) => d.hasMeals);
  const loggedMealDays = mealDays.length;
  const loggedWorkoutDays = daily.filter((d) => d.workoutCount > 0).length;
  const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);

  const kcalInTotal = sum(daily.map((d) => d.kcalIn));
  const kcalOutTotal = sum(daily.map((d) => d.kcalOut));
  const workoutTotal = workouts.length;
  const workoutMinutesTotal = sum(daily.map((d) => d.workoutMinutes));

  const avg = {
    kcalIn: loggedMealDays ? Math.round(kcalInTotal / loggedMealDays) : 0,
    protein: loggedMealDays ? Math.round(sum(mealDays.map((d) => d.protein)) / loggedMealDays) : 0,
    carbs: loggedMealDays ? Math.round(sum(mealDays.map((d) => d.carbs)) / loggedMealDays) : 0,
    fat: loggedMealDays ? Math.round(sum(mealDays.map((d) => d.fat)) / loggedMealDays) : 0,
    waterMl: Math.round(sum(daily.map((d) => d.waterMl)) / safeDays),
    steps: Math.round(sum(daily.map((d) => d.steps)) / safeDays),
    workoutMinutesPerWeek: Math.round((workoutMinutesTotal / safeDays) * 7),
  };

  const weightSeriesRaw = weightLogs.map((w) => ({ date: w.date, label: dateLabel(w.date), kg: w.weight_kg }));
  const weightChange = weightSeriesRaw.length >= 2 ? Math.round((weightSeriesRaw[weightSeriesRaw.length - 1].kg - weightSeriesRaw[0].kg) * 10) / 10 : null;

  const workoutBuckets: WorkoutBucket[] = [];
  const weeks = Math.ceil(safeDays / 7);
  for (let w = weeks - 1; w >= 0; w--) {
    const sliceEnd = safeDays - w * 7;
    const slice = daily.slice(Math.max(0, sliceEnd - 7), sliceEnd);
    if (!slice.length) continue;
    workoutBuckets.push({
      label: dateLabel(slice[0].date).replace(/^[A-Za-z]+, /, ""),
      minutes: sum(slice.map((d) => d.workoutMinutes)),
      count: sum(slice.map((d) => d.workoutCount)),
      kcal: sum(slice.map((d) => d.kcalOut)),
    });
  }

  const streak = computeStreak(await getActivityDates(user.id), todayStr());
  const insights = buildInsights({ user, goals, daily, avg, loggedMealDays, workouts: workoutTotal, workoutMinutes: workoutMinutesTotal, weightSeries: weightSeriesRaw, weightChange, streak, days: safeDays });

  return {
    days: safeDays,
    start,
    end,
    daily,
    goals,
    loggedMealDays,
    loggedWorkoutDays,
    avg,
    totals: { kcalIn: kcalInTotal, kcalOut: kcalOutTotal, workouts: workoutTotal, workoutMinutes: workoutMinutesTotal },
    weightSeries: weightSeriesRaw,
    weightChange,
    workoutBuckets,
    insights,
    streak,
  };
}

function buildInsights(input: {
  user: SessionUser;
  goals: UserGoals;
  daily: DayStat[];
  avg: Analytics["avg"];
  loggedMealDays: number;
  workouts: number;
  workoutMinutes: number;
  weightSeries: { date: string; kg: number }[];
  weightChange: number | null;
  streak: number;
  days: number;
}): Insight[] {
  const { user, goals, avg, loggedMealDays, workouts, weightSeries, weightChange, streak, days } = input;
  const insights: Insight[] = [];
  const periodLabel = days === 7 ? "this week" : days === 30 ? "in the last 30 days" : "in the last 90 days";

  // Consistency / streak
  if (streak >= 3) {
    insights.push({
      tone: "positive",
      title: `${streak}-day logging streak`,
      body: "Consistency is what makes the numbers useful. Keep the chain going with a quick log today.",
    });
  } else if (streak === 0) {
    insights.push({
      tone: "neutral",
      title: "Start a new streak today",
      body: "Log a meal, a workout or a glass of water to begin tracking again.",
    });
  } else {
    insights.push({
      tone: "neutral",
      title: `${streak}-day streak going`,
      body: "Two more consecutive days builds momentum — small, repeatable wins beat perfect days.",
    });
  }

  // Weekly workout target vs. 7-day workouts
  const last7 = input.daily.slice(-7);
  const workoutsLast7 = last7.reduce((n, d) => n + d.workoutCount, 0);
  const weeklyTarget = goals.weeklyWorkoutTarget;
  if (workoutsLast7 >= weeklyTarget) {
    insights.push({
      tone: "positive",
      title: `Weekly movement goal hit (${workoutsLast7}/${weeklyTarget})`,
      body: "You reached your workout target over the last seven days. If you feel good, add a mobility session; if not, recover.",
    });
  } else if (workoutsLast7 === 0) {
    insights.push({
      tone: "tip",
      title: "No workouts logged in the last 7 days",
      body: `Aim for ${weeklyTarget} session${weeklyTarget === 1 ? "" : "s"} this week. A 15-minute walk or one exercise from the library counts.`,
    });
  } else {
    insights.push({
      tone: "tip",
      title: `${weeklyTarget - workoutsLast7} more workout${weeklyTarget - workoutsLast7 === 1 ? "" : "s"} to hit your weekly goal`,
      body: `You logged ${workoutsLast7} of ${weeklyTarget} sessions in the last 7 days.`,
    });
  }

  // Protein
  if (loggedMealDays >= 2 && goals.proteinTarget > 0) {
    const ratio = avg.protein / goals.proteinTarget;
    if (ratio < 0.8) {
      insights.push({
        tone: "tip",
        title: "Protein is running low",
        body: `You averaged ${avg.protein} g per logged day against a ${goals.proteinTarget} g target. Add a protein-rich food to one or two meals, such as eggs, Greek yogurt, chicken, tofu or lentils.`,
      });
    } else if (ratio > 1.3) {
      insights.push({
        tone: "neutral",
        title: "Protein is above target",
        body: `Your average is ${avg.protein} g versus a ${goals.proteinTarget} g target. That is fine if it is intentional and you feel good.`,
      });
    } else {
      insights.push({
        tone: "positive",
        title: "Protein intake is on target",
        body: `You averaged ${avg.protein} g per logged day against your ${goals.proteinTarget} g target.`,
      });
    }
  }

  // Calories
  if (loggedMealDays >= 2) {
    const diff = avg.kcalIn - goals.targetKcal;
    const pct = goals.targetKcal ? diff / goals.targetKcal : 0;
    if (Math.abs(pct) <= 0.1) {
      insights.push({
        tone: "positive",
        title: "Calories are close to your target",
        body: `You averaged ${avg.kcalIn} kcal per logged day against a ${goals.targetKcal} kcal target.`,
      });
    } else if (pct > 0.15) {
      insights.push({
        tone: "tip",
        title: "Average intake is above target",
        body: `You averaged ${avg.kcalIn} kcal per logged day, about ${Math.abs(diff)} kcal over your ${goals.targetKcal} kcal target. Check portions and cooking fats first — they are the easiest places to trim.`,
      });
    } else if (pct < -0.2) {
      insights.push({
        tone: "warn",
        title: "Average intake is well below target",
        body: `You averaged ${avg.kcalIn} kcal per logged day, about ${Math.abs(diff)} kcal under your ${goals.targetKcal} kcal target. Very low intake can sap energy and training quality — consider a smaller deficit.`,
      });
    }
  }

  // Water
  const waterPct = goals.waterTargetMl ? avg.waterMl / goals.waterTargetMl : 0;
  if (waterPct >= 0.9 && avg.waterMl > 0) {
    insights.push({
      tone: "positive",
      title: "Hydration is on track",
      body: `You averaged ${(avg.waterMl / 1000).toFixed(1)} L a day against a ${(goals.waterTargetMl / 1000).toFixed(1)} L target.`,
    });
  } else if (avg.waterMl > 0) {
    insights.push({
      tone: "tip",
      title: "Room to drink more water",
      body: `Your daily average is ${(avg.waterMl / 1000).toFixed(1)} L versus a ${(goals.waterTargetMl / 1000).toFixed(1)} L target.`,
    });
  }

  // Weight trend
  if (weightSeries.length >= 2 && weightChange != null) {
    const first = weightSeries[0].kg;
    const last = weightSeries[weightSeries.length - 1].kg;
    const kg = Math.abs(weightChange).toFixed(1);
    if (weightChange < -0.05) {
      insights.push({
        tone: user.goal === "gain" ? "warn" : "positive",
        title: `Weight down ${kg} kg ${periodLabel}`,
        body: `Recorded weights moved from ${first.toFixed(1)} kg to ${last.toFixed(1)} kg.`,
      });
    } else if (weightChange > 0.05) {
      insights.push({
        tone: user.goal === "gain" ? "positive" : "neutral",
        title: `Weight up ${kg} kg ${periodLabel}`,
        body: `Recorded weights moved from ${first.toFixed(1)} kg to ${last.toFixed(1)} kg.`,
      });
    } else {
      insights.push({
        tone: "positive",
        title: "Weight is holding steady",
        body: `Recorded weights stayed around ${last.toFixed(1)} kg ${periodLabel}.`,
      });
    }
  } else if (goals.targetWeightKg && goals.weightKg) {
    const gap = Math.abs(goals.weightKg - goals.targetWeightKg);
    insights.push({
      tone: "neutral",
      title: `${gap.toFixed(1)} kg from your target weight`,
      body: `Current weight ${goals.weightKg.toFixed(1)} kg, target ${goals.targetWeightKg.toFixed(1)} kg. Log weigh-ins weekly to see the trend.`,
    });
  }

  // Steps from wearables
  if (avg.steps > 0) {
    if (avg.steps >= 8000) {
      insights.push({ tone: "positive", title: "Strong step count", body: `Your synced devices averaged ${avg.steps.toLocaleString()} steps a day.` });
    } else {
      insights.push({ tone: "tip", title: "A little more walking helps", body: `Your synced devices averaged ${avg.steps.toLocaleString()} steps a day. A 10-minute walk adds roughly 1,000 steps.` });
    }
  }

  return insights.slice(0, 6);
}

export async function getWeeklySummary(userId: number): Promise<{ workouts: number; minutes: number; kcal: number; activeDays: number }> {
  const today = todayStr();
  const from = addDays(today, -6);
  const workouts = await getWorkoutsInRange(userId, from, today);
  const days = new Set(workouts.map((w) => w.date));
  return {
    workouts: workouts.length,
    minutes: workouts.reduce((n, w) => n + w.duration_min, 0),
    kcal: workouts.reduce((n, w) => n + w.kcal_burned, 0),
    activeDays: days.size,
  };
}

export { getLatestWeight };
