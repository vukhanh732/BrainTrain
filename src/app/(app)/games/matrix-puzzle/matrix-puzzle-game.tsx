"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { GameShell } from "@/components/game-shell";
import { Spinner } from "@/components/spinner";
import { EloDeltaPill } from "@/components/elo-delta-pill";
import { GameSettingPicker } from "@/components/game-setting-picker";
import { recordGameSession } from "@/lib/game-session";
import { loadPersistedNumber, savePersistedNumber } from "@/lib/persisted-setting";
import {
  COLOR_VARS,
  generatePuzzle,
  ROUND_DURATION_MS,
  ROUND_DURATION_OPTIONS_MS,
  TIER_LABELS,
  type Cell,
  type Puzzle,
} from "@/lib/games/matrix-puzzle/config";

type Phase = "pre" | "play" | "results";

interface ResultsData {
  score: number;
  accuracyPct: number;
  vsBest: number;
  isNewBest: boolean;
  eloDelta: number;
}

const ACCENT = "var(--color-pattern)";
const ACCENT_TEXT = "#340016";

export function MatrixPuzzleGame({
  initialDifficultyLevel,
  bestScore,
}: {
  initialDifficultyLevel: number;
  bestScore: number;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("pre");
  const [selectedLevel, setSelectedLevel] = useState(initialDifficultyLevel);
  const [roundDurationMs, setRoundDurationMs] = useState(ROUND_DURATION_MS);
  const [puzzle, setPuzzle] = useState<Puzzle | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [remainingMs, setRemainingMs] = useState(ROUND_DURATION_MS);
  const [results, setResults] = useState<ResultsData | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const roundActiveRef = useRef(false);
  const startTimeRef = useRef(0);
  const playedLevelRef = useRef(selectedLevel);
  const roundDurationMsRef = useRef(roundDurationMs);
  const countsRef = useRef({ correct: 0, total: 0 });
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // One-time read from localStorage on mount to restore a player's last customization.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRoundDurationMs(loadPersistedNumber("matrix-puzzle:roundDurationMs", ROUND_DURATION_MS));
  }, []);

  const endRound = useCallback(async () => {
    if (!roundActiveRef.current) return;
    roundActiveRef.current = false;
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);

    const { correct, total } = countsRef.current;
    const accuracy = total > 0 ? correct / total : 0;

    setSubmitting(true);
    try {
      const outcome = await recordGameSession({
        gameId: "matrix_puzzle",
        score: correct,
        accuracy,
        durationMs: roundDurationMsRef.current,
        difficultyLevel: playedLevelRef.current,
        settingsUsed: { roundDurationMs: roundDurationMsRef.current },
      });
      setResults({
        score: correct,
        accuracyPct: Math.round(accuracy * 100),
        vsBest: correct - bestScore,
        isNewBest: outcome.isNewBest,
        eloDelta: outcome.eloDelta,
      });
    } finally {
      setSubmitting(false);
      setPhase("results");
    }
  }, [bestScore]);

  useEffect(() => {
    if (phase !== "play") return;
    const interval = setInterval(() => {
      const elapsed = performance.now() - startTimeRef.current;
      const remaining = roundDurationMsRef.current - elapsed;
      setRemainingMs(Math.max(0, remaining));
      if (remaining <= 0) endRound();
    }, 100);
    return () => clearInterval(interval);
  }, [phase, endRound]);

  useEffect(() => () => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
  }, []);

  function startRound() {
    playedLevelRef.current = selectedLevel;
    roundDurationMsRef.current = roundDurationMs;
    countsRef.current = { correct: 0, total: 0 };
    setScore(0);
    setResults(null);
    setPicked(null);
    setPuzzle(generatePuzzle(selectedLevel));
    startTimeRef.current = performance.now();
    setRemainingMs(roundDurationMs);
    roundActiveRef.current = true;
    setPhase("play");
  }

  function choose(index: number) {
    if (!puzzle || !roundActiveRef.current || picked !== null) return;
    setPicked(index);
    countsRef.current.total += 1;
    const isCorrect = index === puzzle.correctIndex;
    if (isCorrect) {
      countsRef.current.correct += 1;
      setScore((s) => s + 1);
    }
    advanceTimerRef.current = setTimeout(() => {
      if (!roundActiveRef.current) return;
      setPicked(null);
      setPuzzle(generatePuzzle(playedLevelRef.current));
    }, 500);
  }

  function quit() {
    roundActiveRef.current = false;
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    router.push("/dashboard");
  }

  return (
    <GameShell
      phase={phase}
      accentColorVar={ACCENT}
      onQuit={quit}
      totalSeconds={roundDurationMs / 1000}
      remainingSeconds={remainingMs / 1000}
      score={score}
    >
      {phase === "pre" && (
        <div className="flex flex-1 flex-col p-7">
          <div className="mb-10 flex items-center justify-between">
            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              aria-label="Back"
              className="text-xl text-text-dim transition-colors hover:text-text"
            >
              ←
            </button>
          </div>
          <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
            <div
              className="flex h-20 w-20 items-center justify-center rounded-[24px] text-4xl font-extrabold"
              style={{ background: ACCENT, color: ACCENT_TEXT }}
            >
              ▦
            </div>
            <h1 className="font-display text-[28px] font-bold text-text">Pattern Training</h1>
            <p className="max-w-70 text-[13.5px] leading-relaxed text-text-dim">
              Spot the rule in the grid, then pick the piece that completes it.
            </p>
            <StatPill label="Best Score" value={String(bestScore)} />
            <div className="mt-1 flex flex-wrap justify-center gap-1.5">
              {TIER_LABELS.map((label, i) => {
                const tierLevel = i + 1;
                const isSelected = selectedLevel === tierLevel;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setSelectedLevel(tierLevel)}
                    className="rounded-full px-3 py-1.5 text-[11px] font-bold transition-transform active:scale-95"
                    style={{
                      background: isSelected ? ACCENT : "var(--color-surface-raised)",
                      color: isSelected ? ACCENT_TEXT : "var(--color-text-dim)",
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <GameSettingPicker
              label="Round length"
              options={ROUND_DURATION_OPTIONS_MS}
              selected={roundDurationMs}
              onSelect={(ms) => {
                setRoundDurationMs(ms);
                savePersistedNumber("matrix-puzzle:roundDurationMs", ms);
              }}
              accentColorVar={ACCENT}
              accentTextColor={ACCENT_TEXT}
              formatOption={(ms) => `${ms / 1000}s`}
            />
          </div>
          <button
            type="button"
            onClick={startRound}
            className="rounded-2xl py-4 text-center text-base font-bold transition-transform hover:-translate-y-0.5 active:scale-95"
            style={{ background: ACCENT, color: ACCENT_TEXT }}
          >
            Start
          </button>
        </div>
      )}

      {phase === "play" && puzzle && (
        <div className="flex flex-1 flex-col items-center justify-center gap-8 py-6">
          <div className="grid grid-cols-3 grid-rows-3 gap-2.5">
            {puzzle.grid.map((cell, i) => (
              <div
                key={i}
                className="flex h-19 w-19 items-center justify-center gap-1 rounded-xl bg-surface-raised"
              >
                {cell === null ? (
                  <span className="text-xl font-extrabold text-text-faint">?</span>
                ) : (
                  <ShapeGlyph cell={cell} />
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            {puzzle.choices.map((cell, i) => (
              <button
                key={i}
                type="button"
                onClick={() => choose(i)}
                disabled={picked !== null}
                className="flex h-17 w-17 items-center justify-center gap-1 rounded-xl transition-all active:scale-90"
                style={{
                  background: picked === i ? `color-mix(in oklch, ${ACCENT} 25%, transparent)` : "var(--color-surface-raised)",
                  border:
                    picked === i
                      ? `2px solid ${ACCENT}`
                      : picked !== null && i === puzzle.correctIndex
                        ? "2px solid var(--color-memory)"
                        : "2px solid transparent",
                }}
              >
                <ShapeGlyph cell={cell} />
              </button>
            ))}
          </div>
        </div>
      )}

      {phase === "results" && results && (
        <div className="flex flex-1 flex-col items-center justify-center gap-3.5 p-9 text-center">
          {results.isNewBest && (
            <div className="mb-1 flex h-19 w-19 items-center justify-center rounded-full bg-gradient-to-br from-premium-from to-premium-to font-display text-3xl font-bold text-[#3a1c00]">
              ★
            </div>
          )}
          <h2 className="font-display text-2xl font-bold text-text">
            {results.isNewBest ? "New personal best!" : "Round complete"}
          </h2>
          <div className="text-4xl font-extrabold tabular-nums text-text">{results.score} solved</div>
          <div className="my-1.5 flex gap-2.5">
            <StatPill label="Accuracy" value={`${results.accuracyPct}%`} />
            <StatPill label="Vs. best" value={results.vsBest >= 0 ? `+${results.vsBest}` : String(results.vsBest)} />
            <EloDeltaPill delta={results.eloDelta} />
          </div>
          <div className="mt-2 flex w-full gap-2.5">
            <button
              type="button"
              onClick={startRound}
              className="flex-1 rounded-xl border-2 border-white/20 py-3.5 text-sm font-bold text-text transition-transform active:scale-95"
            >
              Play again
            </button>
            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              className="flex-1 rounded-xl py-3.5 text-sm font-bold transition-transform active:scale-95"
              style={{ background: ACCENT, color: ACCENT_TEXT }}
            >
              Back to dashboard
            </button>
          </div>
        </div>
      )}

      {submitting && phase === "play" && (
        <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/40 text-sm text-text">
          <Spinner size={16} />
          Saving…
        </div>
      )}
    </GameShell>
  );
}

function ShapeGlyph({ cell }: { cell: Cell }) {
  const color = COLOR_VARS[cell.colorIndex] ?? ACCENT;
  const size = cell.count > 1 ? "h-4 w-4" : "h-7 w-7";
  const shapeClass =
    cell.shape === "circle" ? "rounded-full" : cell.shape === "square" ? "rounded-[4px]" : "rounded-[4px] rotate-45";

  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {Array.from({ length: cell.count }).map((_, i) => (
        <div key={i} className={`${size} ${shapeClass}`} style={{ background: color }} />
      ))}
    </div>
  );
}

function StatPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface-raised px-4 py-2.5 text-center">
      <div className="text-[11px] text-text-faint">{label}</div>
      <div className="text-base font-extrabold text-text">{value}</div>
    </div>
  );
}
