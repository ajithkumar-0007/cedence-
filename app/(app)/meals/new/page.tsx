import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { MealBuilder } from "@/components/MealBuilder";
import { Icon } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";
import { isYmd, todayStr } from "@/lib/dates";
import { getUserGoals } from "@/lib/queries";
import { visionConfigured } from "@/lib/vision";

export const metadata: Metadata = { title: "Log a meal" };

const VALID_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;
type MealType = (typeof VALID_TYPES)[number];

function defaultMealTypeForHour(hour: number): MealType {
  if (hour < 11) return "breakfast";
  if (hour < 15) return "lunch";
  if (hour < 21) return "dinner";
  return "snack";
}

export default async function NewMealPage({ searchParams }: { searchParams: Promise<{ date?: string; type?: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");

  const params = await searchParams;
  const today = todayStr();
  const date = params.date && isYmd(params.date) && params.date <= today ? params.date : today;
  const requestedType = VALID_TYPES.find((t) => t === params.type);
  const defaultMealType = requestedType ?? defaultMealTypeForHour(new Date().getHours());
  const goals = await getUserGoals(user);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Food diary</div>
          <h1 className="page-title">Log a meal</h1>
          <p className="page-sub">
            Add a photo for an estimate, search 1,091 foods (including 630 Indian dishes and snacks), or build the plate item by item. You stay in control of every portion.
          </p>
        </div>
        <div className="head-actions">
          <Link href={`/meals?date=${date}`} className="btn btn-ghost">
            <Icon name="chevronLeft" size={16} />
            Back to diary
          </Link>
        </div>
      </div>

      <MealBuilder
        today={today}
        defaultDate={date}
        defaultMealType={defaultMealType}
        aiEnabled={visionConfigured()}
        goals={{
          targetKcal: goals.targetKcal,
          proteinTarget: goals.proteinTarget,
          carbsTarget: goals.carbsTarget,
          fatTarget: goals.fatTarget,
        }}
      />
    </div>
  );
}
