const DOT_COLORS = [
  "var(--color-maths)",
  "var(--color-memory)",
  "var(--color-focus)",
  "var(--color-pattern)",
  "var(--color-reaction)",
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-bg">
      <div className="relative hidden flex-1 flex-col justify-center overflow-hidden bg-gradient-to-br from-surface to-bg p-16 lg:flex">
        <div className="pointer-events-none absolute -left-10 -top-15 h-65 w-65 rounded-full bg-maths opacity-20 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-15 -right-10 h-55 w-55 rounded-full bg-focus opacity-15 blur-2xl" />
        <div className="relative max-w-[420px]">
          <div className="mb-4 font-display text-3xl font-bold text-text">Brain Trainer</div>
          <div className="mb-4 font-display text-[32px] font-semibold leading-tight text-text">
            Five minutes a day.
            <br />A sharper you.
          </div>
          <p className="mb-8 text-[15px] leading-relaxed text-text-dim">
            Math, memory, focus, patterns, and reaction — all five games, free forever.
          </p>
          <div className="flex gap-2.5">
            {DOT_COLORS.map((color) => (
              <div
                key={color}
                className="h-2.5 w-2.5 rounded-full"
                style={{ background: color }}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center p-8 sm:p-16">{children}</div>
    </div>
  );
}
