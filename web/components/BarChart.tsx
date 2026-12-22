export interface BarDatum {
  label: string;
  value: number;
}

/** Dependency-free responsive bar chart (pure CSS/SVG-free) for dashboards. */
export function BarChart({ data, height = 160, unit = '' }: { data: BarDatum[]; height?: number; unit?: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="bars" style={{ height }} role="img" aria-label="bar chart">
      {data.map((d) => (
        <div className="bar-col" key={d.label} title={`${d.label}: ${d.value}${unit}`}>
          <div className="bar-value">{d.value > 0 ? d.value : ''}</div>
          <div className="bar" style={{ height: `${(d.value / max) * 100}%` }} />
          <div className="bar-label">{d.label}</div>
        </div>
      ))}
    </div>
  );
}

export function ProgressRow({ label, percent, detail }: { label: string; percent: number; detail?: string }) {
  return (
    <div className="progress-row">
      <div className="progress-head">
        <strong>{label}</strong>
        <span>{percent}%{detail ? ` · ${detail}` : ''}</span>
      </div>
      <div className="progress">
        <div className="progress-fill" style={{ width: `${Math.min(100, percent)}%` }} />
      </div>
    </div>
  );
}
