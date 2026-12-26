type CaloriePoint = {
  date: string;
  label: string;
  kcalIn: number;
  kcalOut: number;
};

function shortLabel(date: string) {
  const [, m, d] = date.split("-");
  return `${Number(m)}/${Number(d)}`;
}

function tickIndexes(count: number, maxTicks: number) {
  if (count <= 0) return [];
  if (count === 1) return [0];
  const step = Math.max(1, Math.ceil((count - 1) / Math.max(1, maxTicks - 1)));
  const ticks: number[] = [];
  for (let i = 0; i < count - 1; i += step) ticks.push(i);
  const last = count - 1;
  if (!ticks.length || last - ticks[ticks.length - 1] >= step * 0.6) ticks.push(last);
  else ticks[ticks.length - 1] = last;
  return ticks;
}

function xLabelClass(index: number, count: number, percent: number) {
  if (count <= 1) return "";
  if (index === 0 && percent < 6) return "is-first";
  if (index === count - 1 && percent > 94) return "is-last";
  return "";
}

export function CalorieChart({ daily, target }: { daily: CaloriePoint[]; target: number }) {
  const W = 560;
  const H = 210;
  const padL = 64;
  const padR = 12;
  const padT = 12;
  const padB = 10;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const max = Math.max(target, ...daily.map((d) => d.kcalIn), ...daily.map((d) => d.kcalOut), 1) * 1.08;
  const n = Math.max(1, daily.length);
  const groupW = plotW / n;
  const barW = Math.max(1, Math.min(9, groupW * 0.32));
  const targetY = padT + plotH - (target / max) * plotH;
  const ticks = tickIndexes(daily.length, 6);

  if (daily.every((d) => d.kcalIn === 0 && d.kcalOut === 0)) {
    return (
      <div className="chart-empty">
        <b>No calories logged in this range</b>
        Log meals and workouts to see intake and burn side by side.
      </div>
    );
  }

  return (
    <div className="chart">
      <div className="chart-legend">
        <span>
          <i className="legend-dot" style={{ background: "var(--ink)" }} /> Eaten
        </span>
        <span>
          <i className="legend-dot" style={{ background: "var(--lime-strong)" }} /> Burned
        </span>
        <span>
          <i className="legend-line" /> Target
        </span>
      </div>
      <div className="chart-plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Calories eaten and burned per day compared with your target">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const y = padT + plotH - f * plotH;
            return <line key={f} x1={padL} x2={W - padR} y1={y} y2={y} stroke="var(--line)" strokeWidth={1} />;
          })}
          <line x1={padL} x2={W - padR} y1={targetY} y2={targetY} stroke="var(--amber, #c78a21)" strokeWidth={1.5} strokeDasharray="5 4" />
          {daily.map((d, i) => {
            const cx = padL + groupW * i + groupW / 2;
            const inH = (d.kcalIn / max) * plotH;
            const outH = (d.kcalOut / max) * plotH;
            return (
              <g key={d.date}>
                <rect x={cx - barW - 1} y={padT + plotH - inH} width={barW} height={inH} rx={Math.min(3, barW / 2)} fill="var(--ink)">
                  <title>{`${shortLabel(d.date)}: ${d.kcalIn} kcal eaten`}</title>
                </rect>
                <rect x={cx + 1} y={padT + plotH - outH} width={barW} height={outH} rx={Math.min(3, barW / 2)} fill="var(--lime-strong)">
                  <title>{`${shortLabel(d.date)}: ${d.kcalOut} kcal burned`}</title>
                </rect>
              </g>
            );
          })}
        </svg>
        <div
          className="chart-y-labels"
          aria-hidden="true"
          style={{ top: `${(padT / H) * 100}%`, height: `${(plotH / H) * 100}%`, width: `${(padL / W) * 100}%` }}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((f) => (
            <span
              key={f}
              style={{
                top: f === 0 ? undefined : `${(1 - f) * 100}%`,
                bottom: f === 0 ? 0 : undefined,
                transform: f === 0 || f === 1 ? "none" : "translateY(-50%)",
              }}
            >
              {Math.round(max * f)}
            </span>
          ))}
        </div>
      </div>
      <div
        className="chart-x-labels"
        aria-hidden="true"
        style={{ marginLeft: `${(padL / W) * 100}%`, marginRight: `${(padR / W) * 100}%` }}
      >
        {ticks.map((i) => {
          const d = daily[i];
          if (!d) return null;
          const pct = ((groupW * i + groupW / 2) / plotW) * 100;
          return (
            <span key={d.date} className={xLabelClass(i, daily.length, pct)} style={{ left: `${pct}%` }}>
              {shortLabel(d.date)}
            </span>
          );
        })}
      </div>
      <details className="chart-details">
        <summary>Show daily values</summary>
        <div className="table-wrap" style={{ marginTop: 8 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Eaten (kcal)</th>
                <th>Burned (kcal)</th>
                <th>Net</th>
              </tr>
            </thead>
            <tbody>
              {daily.map((d) => (
                <tr key={d.date}>
                  <td>{d.date}</td>
                  <td>{d.kcalIn}</td>
                  <td>{d.kcalOut}</td>
                  <td>{d.kcalIn - d.kcalOut}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

export function WeightLine({
  series,
  targetKg,
}: {
  series: { date: string; label: string; kg: number }[];
  targetKg: number | null;
}) {
  if (series.length === 0) {
    return (
      <div className="chart-empty">
        <b>No weight entries yet</b>
        Log your weight to start a trend line.
      </div>
    );
  }

  const W = 560;
  const H = 210;
  const padL = 64;
  const padR = 14;
  const padT = 12;
  const padB = 10;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const values = series.map((p) => p.kg);
  if (targetKg != null) values.push(targetKg);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = Math.max(1, rawMax - rawMin);
  const min = rawMin - span * 0.15;
  const max = rawMax + span * 0.15;
  const xFor = (i: number) => (series.length === 1 ? padL + plotW / 2 : padL + (i / (series.length - 1)) * plotW);
  const yFor = (kg: number) => padT + plotH - ((kg - min) / (max - min)) * plotH;
  const points = series.map((p, i) => ({ ...p, x: xFor(i), y: yFor(p.kg) }));
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
  const targetY = targetKg != null ? yFor(targetKg) : null;
  const ticks = tickIndexes(series.length, 6);

  return (
    <div className="chart">
      <div className="chart-legend">
        <span>
          <i className="legend-line" style={{ background: "var(--ink)" }} /> Weight (kg)
        </span>
        {targetKg != null ? (
          <span>
            <i className="legend-line" style={{ background: "var(--amber, #c78a21)" }} /> Target {targetKg} kg
          </span>
        ) : null}
      </div>
      <div className="chart-plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Body weight trend over time">
          {[0, 0.5, 1].map((f) => {
            const kg = min + (max - min) * f;
            const y = yFor(kg);
            return <line key={f} x1={padL} x2={W - padR} y1={y} y2={y} stroke="var(--line)" strokeWidth={1} />;
          })}
          {targetY != null ? <line x1={padL} x2={W - padR} y1={targetY} y2={targetY} stroke="var(--amber, #c78a21)" strokeWidth={1.5} strokeDasharray="5 4" /> : null}
          {points.length > 1 ? <path d={path} fill="none" stroke="var(--ink)" strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" /> : null}
          {points.map((p, i) => (
            <circle key={`${p.date}-${i}`} cx={p.x} cy={p.y} r={4} fill="var(--ink)" stroke="var(--surface)" strokeWidth={1.5}>
              <title>{`${p.date}: ${p.kg.toFixed(1)} kg`}</title>
            </circle>
          ))}
        </svg>
        <div
          className="chart-y-labels"
          aria-hidden="true"
          style={{ top: `${(padT / H) * 100}%`, height: `${(plotH / H) * 100}%`, width: `${(padL / W) * 100}%` }}
        >
          {[0, 0.5, 1].map((f) => {
            const kg = min + (max - min) * f;
            return (
              <span
                key={f}
                style={{
                  top: f === 0 ? undefined : `${(1 - f) * 100}%`,
                  bottom: f === 0 ? 0 : undefined,
                  transform: f === 0 || f === 1 ? "none" : "translateY(-50%)",
                }}
              >
                {kg.toFixed(1)}
              </span>
            );
          })}
        </div>
      </div>
      <div
        className="chart-x-labels"
        aria-hidden="true"
        style={{ marginLeft: `${(padL / W) * 100}%`, marginRight: `${(padR / W) * 100}%` }}
      >
        {ticks.map((i) => {
          const p = points[i];
          if (!p) return null;
          const pct = ((p.x - padL) / plotW) * 100;
          return (
            <span key={`${p.date}-${i}`} className={xLabelClass(i, series.length, pct)} style={{ left: `${pct}%` }}>
              {shortLabel(p.date)}
            </span>
          );
        })}
      </div>
      <details className="chart-details">
        <summary>Show weight entries</summary>
        <div className="table-wrap" style={{ marginTop: 8 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Weight (kg)</th>
              </tr>
            </thead>
            <tbody>
              {series.map((p) => (
                <tr key={p.date}>
                  <td>{p.date}</td>
                  <td>{p.kg.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

export function TrainingBars({ buckets }: { buckets: { label: string; minutes: number; count: number; kcal: number }[] }) {
  const max = Math.max(1, ...buckets.map((b) => b.minutes));
  if (buckets.every((b) => b.minutes === 0)) {
    return (
      <div className="chart-empty">
        <b>No workouts in this range</b>
        Log a session to see training minutes per week.
      </div>
    );
  }
  return (
    <div className="chart">
      <div className="stack-sm">
        {buckets.map((b) => (
          <div key={b.label}>
            <div className="row-between" style={{ marginBottom: 4 }}>
              <span className="small strong">{b.label}</span>
              <span className="tiny muted">
                {b.minutes} min · {b.count} {b.count === 1 ? "session" : "sessions"} · {b.kcal} kcal
              </span>
            </div>
            <div className="meter" aria-hidden="true">
              <span style={{ width: `${Math.round((b.minutes / max) * 100)}%` }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
