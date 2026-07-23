/** Same 2x2 color-quadrant mark as the generated favicon (src/app/icon.tsx) — reused here as a
 * real component so the nav/landing page can show it as an actual logo rather than plain text.
 * Duplicated by necessity: icon.tsx runs through next/og's ImageResponse (a static image
 * renderer), which can't be reused as a normal React component. */
const CELL_COLORS = ["var(--color-maths)", "var(--color-memory)", "var(--color-focus)", "var(--color-pattern)"];

export function LogoMark({ size = 28 }: { size?: number }) {
  const gap = Math.max(2, Math.round(size * 0.09));
  const cell = (size - gap) / 2;

  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-[22%] bg-surface"
      style={{ width: size, height: size }}
    >
      <div
        className="grid grid-cols-2 grid-rows-2"
        style={{ width: size - gap * 2, height: size - gap * 2, gap }}
      >
        {CELL_COLORS.map((color) => (
          <div key={color} style={{ background: color, borderRadius: cell * 0.22 }} />
        ))}
      </div>
    </div>
  );
}

export function Logo({
  size = 28,
  textClassName = "text-xl text-text",
}: {
  size?: number;
  textClassName?: string;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <LogoMark size={size} />
      <span className={`font-display font-bold ${textClassName}`}>Brain Trainer</span>
    </div>
  );
}
