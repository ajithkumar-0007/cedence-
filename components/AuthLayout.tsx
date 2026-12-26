import { Icon, LogoMark } from "./icons";

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-page">
      <section className="auth-art" aria-label="About Cadence">
        <a href="/" className="brand" style={{ color: "var(--text-on-dark)" }}>
          <LogoMark />
          <span>cadence</span>
        </a>
        <div>
          <h2 className="auth-art-title">
            Small choices,
            <br />
            <em>compounded.</em>
          </h2>
          <p className="auth-art-copy">A steady rhythm of movement, food you understand, and rest that counts — tracked in one calm place.</p>
          <ul className="auth-points">
            <li><Icon name="dumbbell" size={18} /> 434 exercises with photos and form cues</li>
            <li><Icon name="camera" size={18} /> Meal photo estimates you can edit before saving</li>
            <li><Icon name="chart" size={18} /> Personal targets, trends and useful feedback</li>
            <li><Icon name="shield" size={18} /> Export or delete your data at any time</li>
          </ul>
        </div>
        <p className="tiny" style={{ color: "var(--text-on-dark-muted)" }}>
          Exercise data: free-exercise-db (public domain) · Nutrition: USDA FoodData Central and Indian food datasets.
        </p>
      </section>
      <section className="auth-panel">
        <div className="auth-card">
          <a href="/" className="brand auth-mobile-brand">
            <LogoMark />
            <span>cadence</span>
          </a>
          {children}
        </div>
      </section>
    </div>
  );
}
