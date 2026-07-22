"use client";

/**
 * Shared frame for all 5 games: a phone-shaped card with a consistent play-phase header
 * (quit / countdown ring / score). Each game owns its own pre-round and results content —
 * this only standardizes the outer chrome so results/timer/score always look and behave the
 * same way regardless of which game is running.
 */
export function GameShell({
  phase,
  accentColorVar,
  onQuit,
  totalSeconds,
  remainingSeconds,
  score,
  children,
}: {
  phase: "pre" | "play" | "results";
  accentColorVar: string;
  onQuit: () => void;
  totalSeconds?: number;
  remainingSeconds?: number;
  score?: number;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[calc(100vh-140px)] flex-col items-center justify-center py-6">
      <div className="relative flex min-h-[640px] w-full max-w-[420px] flex-col overflow-hidden rounded-[32px] bg-surface shadow-2xl">
        {phase === "play" && (
          <div className="flex items-center justify-between px-6 py-5.5">
            <button
              type="button"
              onClick={onQuit}
              aria-label="Quit round"
              className="text-lg text-text-dim transition-colors hover:text-text"
            >
              ✕
            </button>
            {totalSeconds !== undefined && remainingSeconds !== undefined && (
              <TimerRing total={totalSeconds} remaining={remainingSeconds} colorVar={accentColorVar} />
            )}
            <div className="text-base font-extrabold tabular-nums text-text">Score {score}</div>
          </div>
        )}
        <div className="flex flex-1 flex-col">{children}</div>
      </div>
    </div>
  );
}

function TimerRing({
  total,
  remaining,
  colorVar,
}: {
  total: number;
  remaining: number;
  colorVar: string;
}) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const fraction = Math.max(0, Math.min(1, remaining / total));

  return (
    <div className="relative h-13 w-13">
      <svg width="52" height="52" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={radius} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="10" />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke={colorVar}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={`${fraction * circumference} ${circumference}`}
          transform="rotate(-90 50 50)"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-[15px] font-extrabold tabular-nums text-text">
        {Math.ceil(remaining)}
      </div>
    </div>
  );
}
