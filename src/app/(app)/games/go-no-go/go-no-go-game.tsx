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
  GO_RATIO,
  ROUND_DURATION_MS,
  ROUND_DURATION_OPTIONS_MS,
  TIER_LABELS,
  interTrialGapMs,
  responseWindowMs,
} from "@/lib/games/go-no-go/config";

type Phase = "pre" | "play" | "results";
type Stimulus = "go" | "nogo" | null;

interface RoundCounts {
  correctGo: number;
  missedGo: number;
  correctNoGo: number;
  falsePositives: number;
  reactionTimes: number[];
}

interface ResultsData {
  score: number;
  accuracyPct: number;
  avgReactionMs: number | null;
  falsePositives: number;
  isNewBest: boolean;
  brainScore: number;
  eloDelta: number;
}

const ACCENT = "var(--color-reaction)";

export function GoNoGoGame({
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
  const [score, setScore] = useState(0);
  const [remainingMs, setRemainingMs] = useState(ROUND_DURATION_MS);
  const [stimulus, setStimulus] = useState<Stimulus>(null);
  const [lastReactionLabel, setLastReactionLabel] = useState("—");
  const [results, setResults] = useState<ResultsData | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const playedLevelRef = useRef(selectedLevel);
  const roundDurationMsRef = useRef(roundDurationMs);
  const roundActiveRef = useRef(false);
  const startTimeRef = useRef(0);
  const trialRef = useRef<{ type: "go" | "nogo"; shownAt: number; resolved: boolean } | null>(null);
  const countsRef = useRef<RoundCounts>({
    correctGo: 0,
    missedGo: 0,
    correctNoGo: 0,
    falsePositives: 0,
    reactionTimes: [],
  });
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    // One-time read from localStorage on mount to restore a player's last customization.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRoundDurationMs(loadPersistedNumber("go-no-go:roundDurationMs", ROUND_DURATION_MS));
  }, []);

  const clearAllTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current.clear();
  }, []);

  const track = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, ms);
    timersRef.current.add(id);
    return id;
  }, []);

  // scheduleNextTrial and showTrial call each other (schedule -> show -> resolve -> schedule).
  // A ref breaks the circular reference between the two useCallbacks.
  const showTrialRef = useRef<() => void>(() => {});

  const scheduleNextTrial = useCallback(() => {
    if (!roundActiveRef.current) return;
    const [min, max] = interTrialGapMs(playedLevelRef.current);
    const gap = min + Math.random() * (max - min);
    track(() => showTrialRef.current(), gap);
  }, [track]);

  const showTrial = useCallback(() => {
    if (!roundActiveRef.current) return;
    const type: "go" | "nogo" = Math.random() < GO_RATIO ? "go" : "nogo";
    trialRef.current = { type, shownAt: performance.now(), resolved: false };
    setStimulus(type);

    track(() => {
      const trial = trialRef.current;
      if (!trial || trial.resolved) return;
      trial.resolved = true;
      if (trial.type === "go") countsRef.current.missedGo += 1;
      else countsRef.current.correctNoGo += 1;
      setStimulus(null);
      scheduleNextTrial();
    }, responseWindowMs(playedLevelRef.current));
  }, [track, scheduleNextTrial]);

  useEffect(() => {
    showTrialRef.current = showTrial;
  }, [showTrial]);

  const endRound = useCallback(async () => {
    roundActiveRef.current = false;
    clearAllTimers();
    setStimulus(null);

    const counts = countsRef.current;
    const totalTrials = counts.correctGo + counts.missedGo + counts.correctNoGo + counts.falsePositives;
    const accuracy = totalTrials > 0 ? (counts.correctGo + counts.correctNoGo) / totalTrials : 0;
    const avgReactionMs = counts.reactionTimes.length
      ? Math.round(counts.reactionTimes.reduce((a, b) => a + b, 0) / counts.reactionTimes.length)
      : null;

    setSubmitting(true);
    try {
      const finalScore = Math.max(0, counts.correctGo - counts.falsePositives);
      const outcome = await recordGameSession({
        gameId: "go_no_go",
        score: finalScore,
        accuracy,
        durationMs: roundDurationMsRef.current,
        difficultyLevel: playedLevelRef.current,
        settingsUsed: { roundDurationMs: roundDurationMsRef.current },
      });
      setResults({
        score: finalScore,
        accuracyPct: Math.round(accuracy * 100),
        avgReactionMs,
        falsePositives: counts.falsePositives,
        isNewBest: outcome.isNewBest,
        brainScore: outcome.brainScore,
        eloDelta: outcome.eloDelta,
      });
    } finally {
      setSubmitting(false);
      setPhase("results");
    }
  }, [clearAllTimers]);

  useEffect(() => {
    if (phase !== "play") return;
    const interval = setInterval(() => {
      const elapsed = performance.now() - startTimeRef.current;
      const remaining = roundDurationMsRef.current - elapsed;
      setRemainingMs(Math.max(0, remaining));
      if (remaining <= 0 && roundActiveRef.current) {
        endRound();
      }
    }, 100);
    return () => clearInterval(interval);
  }, [phase, endRound]);

  useEffect(() => clearAllTimers, [clearAllTimers]);

  function startRound() {
    playedLevelRef.current = selectedLevel;
    roundDurationMsRef.current = roundDurationMs;
    countsRef.current = {
      correctGo: 0,
      missedGo: 0,
      correctNoGo: 0,
      falsePositives: 0,
      reactionTimes: [],
    };
    setScore(0);
    setLastReactionLabel("—");
    setResults(null);
    startTimeRef.current = performance.now();
    setRemainingMs(roundDurationMs);
    roundActiveRef.current = true;
    setPhase("play");
    scheduleNextTrial();
  }

  function handleTap() {
    if (!roundActiveRef.current) return;
    const trial = trialRef.current;
    if (!trial || trial.resolved) return;
    trial.resolved = true;

    const reactionMs = performance.now() - trial.shownAt;
    if (trial.type === "go") {
      countsRef.current.correctGo += 1;
      countsRef.current.reactionTimes.push(reactionMs);
      setScore((s) => s + 1);
      setLastReactionLabel(`${Math.round(reactionMs)}ms`);
    } else {
      countsRef.current.falsePositives += 1;
      setScore((s) => Math.max(0, s - 1));
    }
    setStimulus(null);
    scheduleNextTrial();
  }

  function quit() {
    roundActiveRef.current = false;
    clearAllTimers();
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
              style={{ background: ACCENT, color: "#001d33" }}
            >
              ●
            </div>
            <h1 className="font-display text-[28px] font-bold text-text">Reaction Training</h1>
            <p className="max-w-70 text-[13.5px] leading-relaxed text-text-dim">
              Tap on green. Hold back on red. Speed and control both count.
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
                      color: isSelected ? "#001d33" : "var(--color-text-dim)",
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
                savePersistedNumber("go-no-go:roundDurationMs", ms);
              }}
              accentColorVar={ACCENT}
              accentTextColor="#001d33"
              formatOption={(ms) => `${ms / 1000}s`}
            />
          </div>
          <button
            type="button"
            onClick={startRound}
            className="rounded-2xl py-4 text-center text-base font-bold transition-transform hover:-translate-y-0.5 active:scale-95"
            style={{ background: ACCENT, color: "#001d33" }}
          >
            Start
          </button>
        </div>
      )}

      {phase === "play" && (
        <button
          type="button"
          onClick={handleTap}
          className="flex flex-1 flex-col items-center justify-center gap-5 pb-10 active:scale-[0.97]"
        >
          <div
            className="h-36 w-36 rounded-full transition-all"
            style={{
              background: stimulus === "go" ? "#3EC15A" : stimulus === "nogo" ? "#E5484D" : "transparent",
            }}
          />
          <div className="font-display text-xl font-bold text-text">
            {stimulus === "go" ? "TAP NOW" : stimulus === "nogo" ? "DON'T TAP" : ""}
          </div>
          <div className="text-[13px] tabular-nums text-text-faint">Last: {lastReactionLabel}</div>
        </button>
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
            <StatPill label="False starts" value={String(results.falsePositives)} />
            {results.avgReactionMs !== null && (
              <StatPill label="Avg reaction" value={`${results.avgReactionMs}ms`} />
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
              style={{ background: ACCENT, color: "#001d33" }}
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
