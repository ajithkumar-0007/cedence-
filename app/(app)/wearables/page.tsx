import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { HeartRateMonitor } from "@/components/HeartRateMonitor";
import { WearableImport } from "@/components/WearableImport";
import { Icon } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";
import { todayStr } from "@/lib/dates";
import { getWearableDaily, getWearableRecords } from "@/lib/queries";

export const metadata: Metadata = { title: "Wearables" };

export default async function WearablesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/signin");

  const today = todayStr();
  const daily = await getWearableDaily(user.id, today);
  const records = await getWearableRecords(user.id, 30);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Devices</div>
          <h1 className="page-title">Wearables</h1>
          <p className="page-sub">
            Bring in steps, active calories, resting heart rate, sleep and weight from your tracker, or pair a Bluetooth heart-rate strap for live workouts.
          </p>
        </div>
        <div className="head-actions">
          <Link href="/settings" className="btn btn-ghost">
            <Icon name="settings" size={16} />
            Privacy &amp; sharing
          </Link>
        </div>
      </div>

      <div className="wear-grid">
        <section className="card">
          <div className="card-label">Today</div>
          <h2 className="card-title">Synced metrics</h2>
          <div className="wear-tiles mt-2">
            <div className="wear-tile">
              <b>{daily.steps > 0 ? daily.steps.toLocaleString() : "—"}</b>
              <span>Steps</span>
            </div>
            <div className="wear-tile">
              <b>{daily.activeKcal > 0 ? Math.round(daily.activeKcal).toLocaleString() : "—"}</b>
              <span>Active kcal</span>
            </div>
            <div className="wear-tile">
              <b>{daily.restingHr != null ? daily.restingHr : "—"}</b>
              <span>Resting bpm</span>
            </div>
            <div className="wear-tile">
              <b>{daily.sleepMin != null ? `${Math.floor(daily.sleepMin / 60)}h ${daily.sleepMin % 60}m` : "—"}</b>
              <span>Sleep</span>
            </div>
          </div>
          <p className="hint" style={{ marginTop: 12 }}>
            Daily values come from imported records. Imported workouts count toward your training log and energy balance; imported weight fills days with no manual entry.
          </p>
        </section>

        <section className="hr-panel" aria-label="Live heart rate">
          <HeartRateMonitor age={user.age} />
        </section>
      </div>

      <div className="builder-grid" style={{ marginTop: 22 }}>
        <section className="card">
          <div className="card-label">Import</div>
          <h2 className="card-title">Upload a tracker export</h2>
          <div className="mt-2">
            <WearableImport hasRecords={records.length > 0} />
          </div>
          <div style={{ marginTop: 18 }}>
            <div className="card-label">Supported formats</div>
            <ul className="format-list">
              <li>
                <b>CSV</b> — columns like <code>date, steps, active_kcal, resting_hr, sleep_min, weight_kg</code>. Header names are flexible (date/day, steps, calories, resting heart rate, sleep, weight).
              </li>
              <li>
                <b>JSON</b> — an array of daily objects (same fields in camelCase or snake_case), or an object with a <code>days</code>, <code>daily</code> or <code>data</code> array; optional <code>workouts</code> array.
              </li>
              <li>
                <b>Apple Health export.xml</b> — unzip the export and upload the XML directly for steps, active energy, resting heart rate, sleep, body mass and workouts.
              </li>
            </ul>
            <p className="hint" style={{ marginTop: 8 }}>
              Re-importing the same file is safe: duplicate days and workouts are skipped by their source and date, so you can import monthly exports as they arrive.
            </p>
          </div>
        </section>

        <aside className="stack">
          <section className="card card-soft">
            <div className="card-label">Popular trackers</div>
            <h2 className="card-title">How to export</h2>
            <ul className="format-list" style={{ marginTop: 10 }}>
              <li>
                <b>Apple Watch / iPhone Health</b> — tap your profile in Health, then Export All Health Data, unzip and upload <code>export.xml</code>.
              </li>
              <li>
                <b>Google Fit / Fitbit / Garmin / Samsung Health</b> — download your data export from the account settings, then upload a CSV or JSON file. A small CSV with one row per day works too.
              </li>
              <li>
                <b>Heart-rate straps</b> — any Bluetooth LE strap that advertises the standard Heart Rate service works with the live monitor on this page and inside the workout logger.
              </li>
            </ul>
          </section>
          <section className="card">
            <div className="card-label">Workout logging</div>
            <h2 className="card-title">Use live heart rate in a session</h2>
            <p className="small muted mt-1">
              Pair a strap while logging a workout and tap “Use average bpm” to estimate calories with the Keytel heart-rate equation.
            </p>
            <Link href="/workouts/new" className="btn btn-soft btn-block mt-2">
              <Icon name="dumbbell" size={16} />
              Log a workout
            </Link>
          </section>
        </aside>
      </div>

      <section className="card" style={{ marginTop: 22 }}>
        <div className="row-between wrap">
          <div>
            <div className="card-label">History</div>
            <h2 className="card-title">Recent imported days</h2>
          </div>
          <span className="badge">{records.length} records</span>
        </div>
        {records.length === 0 ? (
          <div className="empty" style={{ marginTop: 12 }}>
            <b>No imported records yet</b>
            Upload a CSV, JSON or Apple Health export above to see daily steps, sleep and heart rate here.
          </div>
        ) : (
          <div className="table-wrap mt-2">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Source</th>
                  <th>Steps</th>
                  <th>Active kcal</th>
                  <th>Resting bpm</th>
                  <th>Sleep</th>
                  <th>Weight</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id}>
                    <td>{r.date}</td>
                    <td>{r.source}</td>
                    <td>{r.steps != null ? r.steps.toLocaleString() : "—"}</td>
                    <td>{r.active_kcal != null ? Math.round(r.active_kcal) : "—"}</td>
                    <td>{r.resting_hr ?? "—"}</td>
                    <td>{r.sleep_min != null ? `${Math.floor(r.sleep_min / 60)}h ${r.sleep_min % 60}m` : "—"}</td>
                    <td>{r.weight_kg != null ? `${r.weight_kg.toFixed(1)} kg` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
