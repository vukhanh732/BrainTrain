"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { GameShell } from "@/components/game-shell";
import { EloDeltaPill } from "@/components/elo-delta-pill";
import { recordGameSession } from "@/lib/game-session";
import {
  generateProblem,
  MAX_ENTRY_LENGTH,
  MODES,
  nextRoundLevel,
  perProblemMs,
  ROUND_DURATION_MS,
  STARTING_LIVES,
  TIER_LABELS,
  type Mode,
  type Problem,
} from "@/lib/games/quick-fire/config";

type Phase = "pre" | "play" | "results";

interface ResultsData {
  score: number;
  accuracyPct: number;
  solved: number;
  isNewBest: boolean;
  eloDelta: number;
}

const ACCENT = "var(--color-maths)";
const ACCENT_TEXT = "#241000";

export function QuickFireGame({
  initialDifficultyLevel,
  bestScore,
}: {
  initialDifficultyLevel: number;
  bestScore: number;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("pre");
  const [selectedLevel, setSelectedLevel] = useState(initialDifficultyLevel);
  const [selectedMode, setSelectedMode] = useState<Mode>("mixed");
  const [problem, setProblem] = useState<Problem | null>(null);
  const [entry, setEntry] = useState("");
  const [lives, setLives] = useState(STARTING_LIVES);
  const [score, setScore] = useState(0);
  const [remainingMs, setRemainingMs] = useState(ROUND_DURATION_MS);
  const [problemRemainingMs, setProblemRemainingMs] = useState(0);
  const [problemWindowMs, setProblemWindowMs] = useState(0);
  const [results, setResults] = useState<ResultsData | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "correct" | "wrong"; nonce: number } | null>(null);

  const roundActiveRef = useRef(false);
  const startTimeRef = useRef(0);
  const roundLevelRef = useRef(selectedLevel);
  const playedLevelRef = useRef(selectedLevel);
  const modeRef = useRef(selectedMode);
  const correctStreakRef = useRef(0);
  const wrongStreakRef = useRef(0);
  const countsRef = useRef({ correct: 0, wrong: 0 });
  const problemDeadlineRef = useRef(0);
  const feedbackNonceRef = useRef(0);
  const feedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerFeedback = useCallback((kind: "correct" | "wrong") => {
    feedbackNonceRef.current += 1;
    setFeedback({ kind, nonce: feedbackNonceRef.current });
    if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
    feedbackTimeoutRef.current = setTimeout(() => setFeedback(null), 380);
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current);
    };
  }, []);

  const endRound = useCallback(async () => {
    if (!roundActiveRef.current) return;
    roundActiveRef.current = false;

    const { correct, wrong } = countsRef.current;
    const total = correct + wrong;
    const accuracy = total > 0 ? correct / total : 0;

    setSubmitting(true);
    try {
      const outcome = await recordGameSession({
        gameId: "quick_fire",
        score: correct,
        accuracy,
        durationMs: ROUND_DURATION_MS,
        difficultyLevel: playedLevelRef.current,
      });
      setResults({
        score: correct,
        accuracyPct: Math.round(accuracy * 100),
        solved: correct,
        isNewBest: outcome.isNewBest,
        eloDelta: outcome.eloDelta,
      });
    } finally {
      setSubmitting(false);
      setPhase("results");
    }
  }, []);

  const nextProblem = useCallback(() => {
    const windowMs = perProblemMs(roundLevelRef.current);
    problemDeadlineRef.current = performance.now() + windowMs;
    setProblemWindowMs(windowMs);
    setProblemRemainingMs(windowMs);
    setEntry("");
    setProblem(generateProblem(modeRef.current, roundLevelRef.current));
  }, []);

  const registerMiss = useCallback(() => {
    countsRef.current.wrong += 1;
    wrongStreakRef.current += 1;
    correctStreakRef.current = 0;
    roundLevelRef.current = nextRoundLevel(roundLevelRef.current, 0, wrongStreakRef.current);

    const nextLives = Math.max(0, lives - 1);
    setLives(nextLives);
    if (nextLives <= 0) endRound();
  }, [endRound, lives]);

  useEffect(() => {
    if (phase !== "play") return;
    const interval = setInterval(() => {
      const elapsed = performance.now() - startTimeRef.current;
      const remaining = ROUND_DURATION_MS - elapsed;
      setRemainingMs(Math.max(0, remaining));
      if (remaining <= 0) {
        endRound();
        return;
      }

      const problemRemaining = problemDeadlineRef.current - performance.now();
      setProblemRemainingMs(Math.max(0, problemRemaining));
      if (problemRemaining <= 0 && roundActiveRef.current) {
        registerMiss();
        triggerFeedback("wrong");
        if (roundActiveRef.current) nextProblem();
      }
    }, 100);
    return () => clearInterval(interval);
  }, [phase, endRound, registerMiss, nextProblem, triggerFeedback]);

  function startRound() {
    countsRef.current = { correct: 0, wrong: 0 };
    correctStreakRef.current = 0;
    wrongStreakRef.current = 0;
    roundLevelRef.current = selectedLevel;
    playedLevelRef.current = selectedLevel;
    modeRef.current = selectedMode;
    setScore(0);
    setLives(STARTING_LIVES);
    setResults(null);
    setFeedback(null);
    nextProblem();
    startTimeRef.current = performance.now();
    setRemainingMs(ROUND_DURATION_MS);
    roundActiveRef.current = true;
    setPhase("play");
  }

  function press(key: string) {
    if (!roundActiveRef.current) return;
    if (key === "⌫") {
      setEntry((e) => e.slice(0, -1));
      return;
    }
    if (key === "✓") {
      submit();
      return;
    }
    setEntry((e) => (e.length < MAX_ENTRY_LENGTH ? e + key : e));
  }

  function submit() {
    if (!problem || entry === "" || !roundActiveRef.current) return;
    const isCorrect = Number(entry) === problem.answer;

    if (isCorrect) {
      countsRef.current.correct += 1;
      correctStreakRef.current += 1;
      wrongStreakRef.current = 0;
      roundLevelRef.current = nextRoundLevel(roundLevelRef.current, correctStreakRef.current, 0);
      setScore((s) => s + 1);
      triggerFeedback("correct");
      nextProblem();
    } else {
      registerMiss();
      triggerFeedback("wrong");
      if (roundActiveRef.current) nextProblem();
    }
  }

  useEffect(() => {
    if (phase !== "play") return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key >= "0" && e.key <= "9") press(e.key);
      else if (e.key === "Backspace") press("⌫");
      else if (e.key === "Enter") press("✓");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, problem, entry]);

  function quit() {
    roundActiveRef.current = false;
    router.push("/dashboard");
  }

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "✓"];
  const problemProgress = problemWindowMs > 0 ? problemRemainingMs / problemWindowMs : 1;

  return (
    <GameShell
      phase={phase}
      accentColorVar={ACCENT}
      onQuit={quit}
      totalSeconds={ROUND_DURATION_MS / 1000}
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
              ×
            </div>
            <h1 className="font-display text-[28px] font-bold text-text">Mental Maths Training</h1>
            <p className="max-w-70 text-[13.5px] leading-relaxed text-text-dim">
              Solve as many arithmetic problems as you can before the clock — and each
              problem&apos;s own countdown — run out.
            </p>
            <StatPill label="Best Score" value={String(bestScore)} />
            <div className="mt-1 flex flex-wrap justify-center gap-1.5">
              {MODES.map((m) => {
                const isSelected = selectedMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMode(m.id)}
                    className="rounded-full px-3 py-1.5 text-[11px] font-bold transition-transform active:scale-95"
                    style={{
                      background: isSelected ? "var(--color-surface-raised)" : "transparent",
                      color: isSelected ? "var(--color-text)" : "var(--color-text-faint)",
                      border: isSelected ? "1px solid var(--color-maths)" : "1px solid transparent",
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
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

      {phase === "play" && problem && (
        <div className="flex flex-1 flex-col">
          <div className="flex flex-1 flex-col items-center justify-center gap-2">
            <div className="text-xs font-bold tracking-wide text-text-faint">SCORE {score}</div>
            <div
              key={feedback?.nonce ?? "idle"}
              className={`font-sans text-[64px] font-extrabold tabular-nums ${
                feedback?.kind === "correct" ? "feedback-pop" : feedback?.kind === "wrong" ? "feedback-shake" : ""
              }`}
              style={{
                color:
                  feedback?.kind === "correct"
                    ? "var(--color-memory)"
                    : feedback?.kind === "wrong"
                      ? "var(--color-danger)"
                      : "var(--color-text)",
                transition: "color 0.3s ease-out",
              }}
            >
              {problem.op === "²" ? (
                <>
                  {problem.a}
                  <span className="align-super text-[32px]">2</span>
                </>
              ) : (
                `${problem.a} ${problem.op} ${problem.b}`
              )}
            </div>
            <div className="h-1.5 w-40 overflow-hidden rounded-full bg-surface-raised">
              <div
                className="h-full rounded-full transition-[width] duration-100 linear"
                style={{
                  width: `${Math.max(0, Math.min(1, problemProgress)) * 100}%`,
                  background: problemProgress < 0.25 ? "var(--color-danger)" : ACCENT,
                }}
              />
            </div>
            <div className="mt-1 flex gap-1.5">
              {Array.from({ length: STARTING_LIVES }).map((_, i) => (
                <div
                  key={i}
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: i < lives ? ACCENT : "rgba(255,255,255,0.15)" }}
                />
              ))}
            </div>
          </div>

          <div className="px-6 pb-7">
            <div className="mb-3.5 min-h-7 rounded-[14px] bg-bg px-4 py-4 text-center text-[22px] font-extrabold tabular-nums text-text/85">
              {entry}
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {keys.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => press(k)}
                  className="rounded-xl py-4.5 text-center text-xl font-bold transition-transform active:scale-90"
                  style={{
                    background: k === "✓" ? ACCENT : "var(--color-surface-raised)",
                    color: k === "✓" ? ACCENT_TEXT : "var(--color-text)",
                  }}
                >
                  {k}
                </button>
              ))}
            </div>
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
          <div className="text-4xl font-extrabold tabular-nums text-text">{results.score} pts</div>
          <div className="my-1.5 flex gap-2.5">
            <StatPill label="Accuracy" value={`${results.accuracyPct}%`} />
            <StatPill label="Solved" value={String(results.solved)} />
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
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-sm text-text">
          Saving…
        </div>
      )}
    </GameShell>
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
