export function EloDeltaPill({ delta }: { delta: number }) {
  const isGain = delta >= 0;
  return (
    <div
      className="rounded-xl px-4 py-2.5 text-center"
      style={{
        background: isGain ? "color-mix(in oklch, var(--color-tier-gold) 18%, transparent)" : "color-mix(in oklch, var(--color-danger) 18%, transparent)",
      }}
    >
      <div className="text-[11px] text-text-faint">Brain Elo</div>
      <div className="text-base font-extrabold" style={{ color: isGain ? "var(--color-tier-gold)" : "var(--color-danger)" }}>
        {isGain ? `+${delta}` : delta}
      </div>
    </div>
  );
}
