/**
 * Hand-built inline SVG charts, matching the dashboard's existing ProgressRing pattern, rather
 * than adding a charting library dependency. None of these need interactivity (tooltips, zoom),
 * so they're plain server-renderable functions — no "use client" needed.
 */

function scale(value: number, min: number, max: number): number {
  if (max === min) return 0.5;
  return (value - min) / (max - min);
}

function linePath(points: { x: number; y: number }[], width: number, height: number): string {
  return points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${(p.x * width).toFixed(2)} ${((1 - p.y) * height).toFixed(2)}`)
    .join(" ");
}

export function LineChart({
  values,
  colorVar,
  width = 640,
  height = 160,
  minY,
  formatValue,
}: {
  values: number[];
  colorVar: string;
  width?: number;
  height?: number;
  /** Force the chart floor (e.g. 0 for Elo, which should never look like it dips below its real floor). */
  minY?: number;
  formatValue?: (v: number) => string;
}) {
  if (values.length < 2) {
    return (
      <div className="flex h-40 items-center justify-center text-xs text-text-faint">
        Play a few more rounds to see a trend here.
      </div>
    );
  }

  const max = Math.max(...values);
  const min = minY ?? Math.min(...values);
  const points = values.map((v, i) => ({
    x: values.length > 1 ? i / (values.length - 1) : 0,
    y: scale(v, min, max === min ? max + 1 : max),
  }));

  const path = linePath(points, width, height);
  const areaPath = `${path} L ${width} ${height} L 0 ${height} Z`;
  const gradientId = `linechart-fill-${colorVar.replace(/[^a-zA-Z0-9]/g, "")}`;
  const last = points[points.length - 1];

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full" preserveAspectRatio="none" height={height}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={colorVar} stopOpacity="0.35" />
            <stop offset="100%" stopColor={colorVar} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradientId})`} stroke="none" />
        <path d={path} fill="none" stroke={colorVar} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={last.x * width} cy={(1 - last.y) * height} r="4" fill={colorVar} />
      </svg>
      {formatValue && (
        <div className="mt-1 flex justify-between text-[10px] text-text-faint">
          <span>{formatValue(min)}</span>
          <span>{formatValue(max)}</span>
        </div>
      )}
    </div>
  );
}

export function Sparkline({
  values,
  colorVar,
  width = 160,
  height = 40,
}: {
  values: number[];
  colorVar: string;
  width?: number;
  height?: number;
}) {
  if (values.length < 2) {
    return <div className="h-10 text-[11px] text-text-faint">Not enough history yet</div>;
  }
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const points = values.map((v, i) => ({
    x: i / (values.length - 1),
    y: scale(v, min, max === min ? max + 1 : max),
  }));
  const path = linePath(points, width, height);

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" preserveAspectRatio="none" height={height}>
      <path d={path} fill="none" stroke={colorVar} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function BarChart({
  bars,
  colorVar,
  height = 140,
}: {
  bars: { label: string; value: number | null; sublabel?: string }[];
  colorVar: string;
  height?: number;
}) {
  const max = Math.max(...bars.map((b) => b.value ?? 0), 1);

  return (
    <div className="flex items-end gap-3" style={{ height }}>
      {bars.map((bar) => {
        const barHeightPct = bar.value !== null ? Math.max(4, (bar.value / max) * 100) : 0;
        return (
          <div key={bar.label} className="flex flex-1 flex-col items-center gap-1.5">
            <div className="flex w-full flex-1 items-end">
              <div
                className="w-full rounded-t-md transition-all"
                style={{
                  height: `${barHeightPct}%`,
                  background: bar.value !== null ? colorVar : "rgba(255,255,255,0.06)",
                }}
              />
            </div>
            <div className="text-center text-[10.5px] font-semibold text-text-dim">{bar.label}</div>
            {bar.sublabel && <div className="text-center text-[10px] text-text-faint">{bar.sublabel}</div>}
          </div>
        );
      })}
    </div>
  );
}
