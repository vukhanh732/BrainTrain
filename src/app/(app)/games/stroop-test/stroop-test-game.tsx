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
  COLORS,
  generateTrial,
  perTrialMs,
  ROUND_DURATION_MS,
  ROUND_DURATION_OPTIONS_MS,
  STARTING_LIVES,
  STARTING_LIVES_OPTIONS,
  targetColor,
  TIER_LABELS,
  type Trial,
} from "@/lib/games/stroop/config";

type Phase = "pre" | "play" | "results";

interface ResultsData {
  accuracyPct: number;
  correct: number;
  total: number;
  avgReactionMs: number | null;
  isNewBest: boolean;
  eloDelta: number;
}

const ACCENT = "var(--color-focus)";
const ACCENT_TEXT = "#1c0033";

export function StroopTestGame({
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
  const [startingLives, setStartingLives] = useState(STARTING_LIVES);
  const [trial, setTrial] = useState<Trial | null>(null);
  const [lives, setLives] = useState(STARTING_LIVES);
  const [score, setScore] = useState(0);
  const [remainingMs, setRemainingMs] = useState(ROUND_DURATION_MS);
  const [trialRemainingMs, setTrialRemainingMs] = useState(0);
  const [trialWindowMs, setTrialWindowMs] = useState(0);
  const [results, setResults] = useState<ResultsData | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "correct" | "wrong"; nonce: number } | null>(null);

  const roundActiveRef = useRef(false);
  const startTimeRef = useRef(0);
  const playedLevelRef = useRef(selectedLevel);
  const roundDurationMsRef = useRef(roundDurationMs);
  const startingLivesRef = useRef(startingLives);
  const trialDeadlineRef = useRef(0);
  const trialShownAtRef = useRef(0);
  const countsRef = useRef({ correct: 0, total: 0, reactionTimes: [] as number[] });
  const feedbackNonceRef = useRef(0);
  const feedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // One-time read from localStorage on mount to restore a player's last customization.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRoundDurationMs(loadPersistedNumber("stroop-test:roundDurationMs", ROUND_DURATION_MS));
    setStartingLives(loadPersistedNumber("stroop-test:startingLives", STARTING_LIVES));
  }, []);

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

    const { correct, total, reactionTimes } = countsRef.current;
    const accuracy = total > 0 ? correct / total : 0;
    const avgReactionMs = reactionTimes.length
      ? Math.round(reactionTimes.reduce((a, b) => a + b, 0) / reactionTimes.length)
      : null;

    setSubmitting(true);
    try {
      const outcome = await recordGameSession({
        gameId: "stroop_test",
        score: correct,
        accuracy,
        durationMs: roundDurationMsRef.current,
        difficultyLevel: playedLevelRef.current,
        settingsUsed: {
          roundDurationMs: roundDurationMsRef.current,
          startingLives: startingLivesRef.current,
        },
      });
      setResults({
        accuracyPct: Math.round(accuracy * 100),
        correct,
        total,
        avgReactionMs,
        isNewBest: outcome.isNewBest,
        eloDelta: outcome.eloDelta,
      });
    } finally {
      setSubmitting(false);
      setPhase("results");
    }
  }, []);

  const nextTrial = useCallback(() => {
    const windowMs = perTrialMs(selectedLevel);
    trialDeadlineRef.current = performance.now() + windowMs;
    setTrialWindowMs(windowMs);
    setTrialRemainingMs(windowMs);
    setTrial(generateTrial(selectedLevel));
    trialShownAtRef.current = performance.now();
  }, [selectedLevel]);

  const registerMiss = useCallback(() => {
    const nextLives = Math.max(0, lives - 1);
    setLives(nextLives);
    if (nextLives <= 0) endRound();
  }, [endRound, lives]);

  useEffect(() => {
    if (phase !== "play") return;
    const interval = setInterval(() => {
      const elapsed = performance.now() - startTimeRef.current;
      const remaining = roundDurationMsRef.current - elapsed;
      setRemainingMs(Math.max(0, remaining));
      if (remaining <= 0) {
        endRound();
        return;
      }

      const trialRemaining = trialDeadlineRef.current - performance.now();
      setTrialRemainingMs(Math.max(0, trialRemaining));
      if (trialRemaining <= 0 && roundActiveRef.current) {
        countsRef.current.total += 1;
        registerMiss();
        triggerFeedback("wrong");
        if (roundActiveRef.current) nextTrial();
      }
    }, 100);
    return () => clearInterval(interval);
  }, [phase, endRound, registerMiss, nextTrial, triggerFeedback]);

  function startRound() {
    countsRef.current = { correct: 0, total: 0, reactionTimes: [] };
    playedLevelRef.current = selectedLevel;
    roundDurationMsRef.current = roundDurationMs;
    startingLivesRef.current = startingLives;
    setScore(0);
    setLives(startingLives);
    setResults(null);
    setFeedback(null);
    nextTrial();
    startTimeRef.current = performance.now();
    setRemainingMs(roundDurationMs);
    roundActiveRef.current = true;
    setPhase("play");
  }

  const pick = useCallback(
    (colorName: string) => {
      if (!trial || !roundActiveRef.current) return;
      const reactionMs = performance.now() - trialShownAtRef.current;
      countsRef.current.total += 1;
      countsRef.current.reactionTimes.push(reactionMs);
      if (colorName === targetColor(trial)) {
        countsRef.current.correct += 1;
        setScore((s) => s + 1);
        triggerFeedback("correct");
        nextTrial();
      } else {
        registerMiss();
        triggerFeedback("wrong");
        if (roundActiveRef.current) nextTrial();
      }
    },
    [trial, registerMiss, triggerFeedback, nextTrial]
  );

  function quit() {
    roundActiveRef.current = false;
    router.push("/dashboard");
  }

  const trialProgress = trialWindowMs > 0 ? trialRemainingMs / trialWindowMs : 1;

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
          <div className="mb-8 flex items-center justify-between">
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
              ◎
            </div>
            <h1 className="font-display text-[28px] font-bold text-text">Focus Training</h1>
            <p className="max-w-70 text-[13.5px] leading-relaxed text-text-dim">
              Usually tap the ink color, not the word — but watch the prompt. From Medium up,
              some trials flip and ask for the word instead, before your own countdown runs out.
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
            <div className="mt-1 flex flex-wrap justify-center gap-4">
              <GameSettingPicker
                label="Round length"
                options={ROUND_DURATION_OPTIONS_MS}
                selected={roundDurationMs}
                onSelect={(ms) => {
                  setRoundDurationMs(ms);
                  savePersistedNumber("stroop-test:roundDurationMs", ms);
                }}
                accentColorVar={ACCENT}
                accentTextColor={ACCENT_TEXT}
                formatOption={(ms) => `${ms / 1000}s`}
              />
              <GameSettingPicker
                label="Lives"
                options={STARTING_LIVES_OPTIONS}
                selected={startingLives}
                onSelect={(n) => {
                  setStartingLives(n);
                  savePersistedNumber("stroop-test:startingLives", n);
                }}
                accentColorVar={ACCENT}
                accentTextColor={ACCENT_TEXT}
              />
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

      {phase === "play" && trial && (
        <div className="flex flex-1 flex-col">
          <div className="flex flex-1 flex-col items-center justify-center gap-3">
            <div
              className="rounded-full px-3 py-1 text-[11px] font-bold tracking-wide"
              style={{
                background: trial.instruction === "word" ? "var(--color-danger)" : "var(--color-surface-raised)",
                color: trial.instruction === "word" ? "#fff" : "var(--color-text-dim)",
              }}
            >
              {trial.instruction === "word" ? "TAP THE WORD" : "TAP THE INK COLOR"}
            </div>
            <div
              key={feedback?.nonce ?? "idle"}
              className={`font-display text-6xl font-bold ${
                feedback?.kind === "correct" ? "feedback-pop" : feedback?.kind === "wrong" ? "feedback-shake" : ""
              }`}
              style={{ color: COLORS.find((c) => c.name === trial.inkColor)?.hex }}
            >
              {trial.word.toUpperCase()}
            </div>
            <div className="h-1.5 w-40 overflow-hidden rounded-full bg-surface-raised">
              <div
                className="h-full rounded-full transition-[width] duration-100 linear"
                style={{
                  width: `${Math.max(0, Math.min(1, trialProgress)) * 100}%`,
                  background: trialProgress < 0.25 ? "var(--color-danger)" : ACCENT,
                }}
              />
            </div>
            <div className="flex gap-1.5">
              {Array.from({ length: startingLives }).map((_, i) => (
                <div
                  key={i}
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ background: i < lives ? ACCENT : "rgba(255,255,255,0.15)" }}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3.5 px-7 pb-9">
            {COLORS.map((c) => (
              <button
                key={c.name}
                type="button"
                onClick={() => pick(c.name)}
                className="flex items-center gap-2.5 rounded-[16px] bg-surface-raised px-5 py-5 transition-transform hover:scale-[1.03] active:scale-95"
              >
                <div className="h-5.5 w-5.5 shrink-0 rounded-full" style={{ background: c.hex }} />
                <div className="text-sm font-bold text-text">{c.name}</div>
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
          <div className="text-4xl font-extrabold tabular-nums text-text">{results.accuracyPct}%</div>
          <div className="my-1.5 flex gap-2.5">
            <StatPill label="Correct" value={`${results.correct}/${results.total}`} />
            {results.avgReactionMs !== null && (
              <StatPill label="Avg. time" value={`${results.avgReactionMs}ms`} />
            )}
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

function StatPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-surface-raised px-4 py-2.5 text-center">
      <div className="text-[11px] text-text-faint">{label}</div>
      <div className="text-base font-extrabold text-text">{value}</div>
    </div>
  );
}
