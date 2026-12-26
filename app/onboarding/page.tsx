import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/ProfileForm";
import { LogoMark } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Build your plan" };

export default async function OnboardingPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");
  if (user.onboarded) redirect("/dashboard");

  return (
    <div className="onboard-wrap">
      <header className="onboard-head">
        <a href="/" className="brand">
          <LogoMark />
          <span>cadence</span>
        </a>
        <div className="onboard-head-right">
          <span>Signed in as {user.name}</span>
        </div>
      </header>
      <div style={{ marginBottom: 26 }}>
        <h1 className="onboard-title">Let&apos;s build your baseline.</h1>
        <p className="onboard-sub">
          Three quick sections: your body basics, how you move, and how you want to fuel it. Your calorie and macro targets update live as you type.
        </p>
      </div>
      <ProfileForm
        mode="onboarding"
        initial={{
          age: user.age,
          sex: user.sex,
          height_cm: user.height_cm,
          weight_kg: user.weight_kg,
          activity_level: user.activity_level,
          goal: user.goal,
          rate_kg_per_week: user.rate_kg_per_week,
          macro_preset: user.macro_preset,
          protein_pct: user.protein_pct,
          carbs_pct: user.carbs_pct,
          fat_pct: user.fat_pct,
          target_weight_kg: user.target_weight_kg,
          weekly_workout_target: user.weekly_workout_target,
          water_target_ml: user.water_target_ml,
        }}
      />
    </div>
  );
}
