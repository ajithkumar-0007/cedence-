export default function AppLoading() {
  return (
    <div className="page" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="page-head">
        <div className="stack-sm" style={{ width: "100%" }}>
          <div className="skeleton skeleton-line" style={{ width: 84 }} />
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-line" style={{ width: "min(420px, 80%)" }} />
        </div>
      </div>
      <div className="stack">
        <div className="skeleton skeleton-card" />
        <div className="skeleton skeleton-card" />
      </div>
    </div>
  );
}
