import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/ProfileForm";
import { InstallApp } from "@/components/InstallApp";
import { DeleteAccountForm, PrivacyForm } from "@/components/SettingsForms";
import { Icon } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Account</div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">Goals, macro split, privacy and your data — signed in as {user.email}.</p>
        </div>
        <div className="head-actions">
          <Link href="/wearables" className="btn btn-ghost">
            <Icon name="watch" size={16} />
            Wearables
          </Link>
        </div>
      </div>

      <div className="settings-grid">
        <div className="stack">
          <section className="card">
            <div className="card-label">Profile &amp; targets</div>
            <h2 className="card-title">Your plan</h2>
            <p className="small muted" style={{ marginTop: 4, marginBottom: 16 }}>
              Changing these values recalculates your calorie target, macro split and hydration goal on every page.
            </p>
            <ProfileForm
              mode="settings"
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
          </section>

          <section className="card">
            <div className="card-label">Privacy</div>
            <h2 className="card-title">What friends can see</h2>
            <p className="small muted" style={{ marginTop: 4, marginBottom: 12 }}>
              Your food diary, notes and heart-rate readings are always private. Changes save as soon as you flip a switch.
            </p>
            <PrivacyForm
              initial={{
                discoverable: !!user.discoverable,
                share_workouts: !!user.share_workouts,
                share_weight: !!user.share_weight,
                share_leaderboard: !!user.share_leaderboard,
              }}
            />
          </section>
        </div>

        <aside className="stack">
          <section className="card">
            <div className="card-label">Account</div>
            <h2 className="card-title">{user.name}</h2>
            <div className="stack-sm" style={{ marginTop: 10, fontSize: 13 }}>
              <div className="row-between">
                <span className="muted">Username</span>
                <strong>@{user.username}</strong>
              </div>
              <div className="row-between">
                <span className="muted">Email</span>
                <strong style={{ wordBreak: "break-all", textAlign: "right" }}>{user.email}</strong>
              </div>
              <div className="row-between">
                <span className="muted">Member since</span>
                <strong>{user.created_at.slice(0, 10)}</strong>
              </div>
            </div>
          </section>

          <InstallApp />

          <section className="card">
            <div className="card-label">Your data</div>
            <h2 className="card-title">Export everything</h2>
            <p className="small muted mt-1">
              Download a JSON file with your profile, meals and items, workouts, water, weight, wearable records, posts and challenges.
            </p>
            <a href="/api/export" className="btn btn-soft btn-block mt-2" download>
              <Icon name="download" size={16} />
              Export my data (JSON)
            </a>
            <p className="hint" style={{ marginTop: 8 }}>
              Export includes your email and health logs — store it somewhere private.
            </p>
          </section>

          <section className="card danger-zone">
            <div className="card-label" style={{ color: "var(--red)" }}>
              Danger zone
            </div>
            <h2 className="card-title">Delete account</h2>
            <p className="small muted mt-1" style={{ marginBottom: 12 }}>
              Permanently removes your profile, meals, meal photos, workouts, water, weight, wearable records, posts and friendships.
            </p>
            <DeleteAccountForm username={user.username} />
          </section>
        </aside>
      </div>
    </div>
  );
}
