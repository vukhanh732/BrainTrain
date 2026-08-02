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
  averageOperatorLevel,
  DEFAULT_OPERATOR_LEVEL,
  generateMixedProblem,
  generateProblem,
  MAX_ENTRY_LENGTH,
  MIXED_OPERATORS,
  MODES,
  perProblemMs,
  pointsForAnswer,
  ROUND_DURATION_MS,
  ROUND_DURATION_OPTIONS_MS,
  STARTING_LIVES,
  STARTING_LIVES_OPTIONS,
  TIER_LABELS,
  type Mode,
  type MixedOperator,
  type OperatorLevels,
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
const TIER_LEVELS = [1, 2, 3, 4, 5] as const;
const OPERATOR_STORAGE_KEYS: Record<MixedOperator, string> = {
  "+": "quick-fire:opLevel:add",
  "-": "quick-fire:opLevel:sub",
  "×": "quick-fire:opLevel:mul",
  "÷": "quick-fire:opLevel:div",
};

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
  const [roundDurationMs, setRoundDurationMs] = useState(ROUND_DURATION_MS);
  const [startingLives, setStartingLives] = useState(STARTING_LIVES);
  const [operatorLevels, setOperatorLevels] = useState<OperatorLevels>({
    "+": Math.max(DEFAULT_OPERATOR_LEVEL, initialDifficultyLevel),
    "-": Math.max(DEFAULT_OPERATOR_LEVEL, initialDifficultyLevel),
    "×": Math.max(DEFAULT_OPERATOR_LEVEL, initialDifficultyLevel),
    "÷": Math.max(DEFAULT_OPERATOR_LEVEL, initialDifficultyLevel),
  });
  const [problem, setProblem] = useState<Problem | null>(null);
  const [entry, setEntry] = useState("");
  const [lives, setLives] = useState(STARTING_LIVES);
  const [score, setScore] = useState(0);
  const [remainingMs, setRemainingMs] = useState(ROUND_DURATION_MS);
  const [problemRemainingMs, setProblemRemainingMs] = useState(0);
  const [problemWindowMs, setProblemWindowMs] = useState(0);
  const [results, setResults] = useState<ResultsData | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "correct" | "wrong"; nonce: number; points?: number } | null>(
    null
  );

  const roundActiveRef = useRef(false);
  const startTimeRef = useRef(0);
  const roundLevelRef = useRef(selectedLevel);
  const playedLevelRef = useRef(selectedLevel);
  const modeRef = useRef(selectedMode);
  const roundDurationMsRef = useRef(roundDurationMs);
  const startingLivesRef = useRef(startingLives);
  const operatorLevelsRef = useRef(operatorLevels);
  const countsRef = useRef({ correct: 0, wrong: 0 });
  const scoreRef = useRef(0);
  const problemDeadlineRef = useRef(0);
  const problemWindowMsRef = useRef(0);
  const feedbackNonceRef = useRef(0);
  const feedbackTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // One-time read from localStorage on mount to restore a player's last customization — the
    // textbook "synchronize with an external system" effect use case, not derived render state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRoundDurationMs(loadPersistedNumber("quick-fire:roundDurationMs", ROUND_DURATION_MS));
    setStartingLives(loadPersistedNumber("quick-fire:startingLives", STARTING_LIVES));
    const operatorLevelSeed = Math.max(DEFAULT_OPERATOR_LEVEL, initialDifficultyLevel);
    setOperatorLevels({
      "+": loadPersistedNumber(OPERATOR_STORAGE_KEYS["+"], operatorLevelSeed),
      "-": loadPersistedNumber(OPERATOR_STORAGE_KEYS["-"], operatorLevelSeed),
      "×": loadPersistedNumber(OPERATOR_STORAGE_KEYS["×"], operatorLevelSeed),
      "÷": loadPersistedNumber(OPERATOR_STORAGE_KEYS["÷"], operatorLevelSeed),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const triggerFeedback = useCallback((kind: "correct" | "wrong", points?: number) => {
    feedbackNonceRef.current += 1;
    setFeedback({ kind, nonce: feedbackNonceRef.current, points });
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
        score: scoreRef.current,
        accuracy,
        durationMs: roundDurationMsRef.current,
        difficultyLevel: playedLevelRef.current,
        settingsUsed: {
          mode: modeRef.current,
          roundDurationMs: roundDurationMsRef.current,
          startingLives: startingLivesRef.current,
          ...(modeRef.current === "mixed" ? { operatorLevels: operatorLevelsRef.current } : {}),
        },
      });
      setResults({
        score: scoreRef.current,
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
    const isMixed = modeRef.current === "mixed";
    const generated = isMixed
      ? generateMixedProblem(operatorLevelsRef.current)
      : generateProblem(modeRef.current, roundLevelRef.current);
    // Mixed problems each carry their own operator's level; generateMixedProblem never returns
    // "²", so this narrowing is safe.
    const level = isMixed ? operatorLevelsRef.current[generated.op as MixedOperator] : roundLevelRef.current;
    const windowMs = perProblemMs(level);
    problemDeadlineRef.current = performance.now() + windowMs;
    problemWindowMsRef.current = windowMs;
    setProblemWindowMs(windowMs);
    setProblemRemainingMs(windowMs);
    setEntry("");
    setProblem(generated);
  }, []);

  const registerMiss = useCallback(() => {
    countsRef.current.wrong += 1;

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
    scoreRef.current = 0;
    roundLevelRef.current = selectedLevel;
    modeRef.current = selectedMode;
    operatorLevelsRef.current = operatorLevels;
    playedLevelRef.current = selectedMode === "mixed" ? averageOperatorLevel(operatorLevels) : selectedLevel;
    roundDurationMsRef.current = roundDurationMs;
    startingLivesRef.current = startingLives;
    setScore(0);
    setLives(startingLives);
    setResults(null);
    setFeedback(null);
    nextProblem();
    startTimeRef.current = performance.now();
    setRemainingMs(roundDurationMs);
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
      submitAnswer(entry);
      return;
    }
    const next = entry.length < MAX_ENTRY_LENGTH ? entry + key : entry;
    setEntry(next);
    // Auto-advance the moment the typed value matches the answer — no need to press ✓.
    if (problem && next !== "" && Number(next) === problem.answer) {
      submitAnswer(next);
    }
  }

  function submitAnswer(value: string) {
    if (!problem || value === "" || !roundActiveRef.current) return;
    const isCorrect = Number(value) === problem.answer;

    if (isCorrect) {
      const remainingMs = problemDeadlineRef.current - performance.now();
      const points = pointsForAnswer(remainingMs, problemWindowMsRef.current);
      countsRef.current.correct += 1;
      scoreRef.current += points;
      setScore(scoreRef.current);
      triggerFeedback("correct", points);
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
              ×
            </div>
            <h1 className="font-display text-[28px] font-bold text-text">Mental Maths Training</h1>
            <p className="max-w-70 text-[13.5px] leading-relaxed text-text-dim">
              Solve as many arithmetic problems as you can before the clock runs out. Answer fast
              for bonus points — each problem gives you a generous window, but speed pays off.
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
            {selectedMode === "mixed" ? (
              <div className="mt-1 flex flex-wrap justify-center gap-4">
                {MIXED_OPERATORS.map((op) => (
                  <GameSettingPicker
                    key={op}
                    label={op}
                    options={TIER_LEVELS}
                    selected={operatorLevels[op]}
                    onSelect={(lvl) => {
                      const next = { ...operatorLevels, [op]: lvl };
                      setOperatorLevels(next);
                      savePersistedNumber(OPERATOR_STORAGE_KEYS[op], lvl);
                    }}
                    accentColorVar={ACCENT}
                    accentTextColor={ACCENT_TEXT}
                    formatOption={(lvl) => TIER_LABELS[lvl - 1]}
                  />
                ))}
              </div>
            ) : (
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
            )}
            <div className="mt-1 flex flex-wrap justify-center gap-4">
              <GameSettingPicker
                label="Round length"
                options={ROUND_DURATION_OPTIONS_MS}
                selected={roundDurationMs}
                onSelect={(ms) => {
                  setRoundDurationMs(ms);
                  savePersistedNumber("quick-fire:roundDurationMs", ms);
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
                  savePersistedNumber("quick-fire:startingLives", n);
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

      {phase === "play" && problem && (
        <div className="flex flex-1 flex-col">
          <div className="flex flex-1 flex-col items-center justify-center gap-2">
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-text-faint">
              <span>SCORE {score}</span>
              {feedback?.kind === "correct" && feedback.points !== undefined && (
                <span
                  key={feedback.nonce}
                  className="feedback-pop text-[13px]"
                  style={{ color: "var(--color-memory)" }}
                >
                  +{feedback.points}
                </span>
              )}
            </div>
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
              {Array.from({ length: startingLives }).map((_, i) => (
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
