"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { EloDeltaPill } from "@/components/elo-delta-pill";
import { GameSettingPicker } from "@/components/game-setting-picker";
import { Spinner } from "@/components/spinner";
import { recordGameSession } from "@/lib/game-session";
import {
  DIFFICULTY_LABELS,
  DIFFICULTY_LEVELS,
  generatePassage,
  TIME_OPTIONS,
  typingMetrics,
  WORD_OPTIONS,
  type TypingMode,
} from "@/lib/games/typing-flow/config";

type Phase = "pre" | "play" | "results";

interface RoundSettings {
  mode: TypingMode;
  timeSeconds: number;
  wordCount: number;
  difficulty: number;
  punctuation: boolean;
  numbers: boolean;
}

interface ResultsData {
  wpm: number;
  rawWpm: number;
  accuracyPct: number;
  correctCharacters: number;
  incorrectKeystrokes: number;
  durationMs: number;
  isNewBest: boolean;
  eloDelta: number;
}

const ACCENT = "var(--color-typing)";
const ACCENT_TEXT = "#041b20";

export function TypingFlowGame({
  initialDifficultyLevel,
  bestScore,
}: {
  initialDifficultyLevel: number;
  bestScore: number;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("pre");
  const [mode, setMode] = useState<TypingMode>("time");
  const [timeSeconds, setTimeSeconds] = useState(30);
  const [wordCount, setWordCount] = useState(25);
  const [difficulty, setDifficulty] = useState(Math.max(1, Math.min(5, initialDifficultyLevel)));
  const [punctuation, setPunctuation] = useState(false);
  const [numbers, setNumbers] = useState(false);
  const [target, setTarget] = useState("");
  const [typed, setTyped] = useState("");
  const [elapsedMs, setElapsedMs] = useState(0);
  const [focused, setFocused] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState<ResultsData | null>(null);
  const [keystrokes, setKeystrokes] = useState({ total: 0, correct: 0 });
  const [activeSettings, setActiveSettings] = useState<RoundSettings | null>(null);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const activeCharacterRef = useRef<HTMLSpanElement>(null);
  const roundActiveRef = useRef(false);
  const startedAtRef = useRef<number | null>(null);
  const targetRef = useRef("");
  const typedRef = useRef("");
  const strokesRef = useRef({ total: 0, correct: 0 });
  const settingsRef = useRef<RoundSettings>({
    mode: "time",
    timeSeconds: 30,
    wordCount: 25,
    difficulty,
    punctuation: false,
    numbers: false,
  });

  const metrics = typingMetrics(typed, target, elapsedMs, keystrokes.total, keystrokes.correct);

  const endRound = useCallback(async () => {
    if (!roundActiveRef.current) return;
    roundActiveRef.current = false;

    const durationMs = Math.max(
      1,
      startedAtRef.current === null ? 1 : performance.now() - startedAtRef.current
    );
    const finalMetrics = typingMetrics(
      typedRef.current,
      targetRef.current,
      durationMs,
      strokesRef.current.total,
      strokesRef.current.correct
    );
    const incorrectKeystrokes = Math.max(0, strokesRef.current.total - strokesRef.current.correct);
    const baseResults = {
      wpm: finalMetrics.wpm,
      rawWpm: finalMetrics.rawWpm,
      accuracyPct: Math.round(finalMetrics.accuracy * 100),
      correctCharacters: finalMetrics.matchedCharacters,
      incorrectKeystrokes,
      durationMs,
      isNewBest: false,
      eloDelta: 0,
    };

    setElapsedMs(durationMs);
    setSubmitting(true);
    try {
      const outcome = await recordGameSession({
        gameId: "typing_flow",
        score: finalMetrics.wpm,
        accuracy: finalMetrics.accuracy,
        durationMs: Math.round(durationMs),
        difficultyLevel: settingsRef.current.difficulty,
        settingsUsed: {
          ...settingsRef.current,
          rawWpm: finalMetrics.rawWpm,
          correctCharacters: finalMetrics.matchedCharacters,
          incorrectKeystrokes,
        },
      });
      setResults({ ...baseResults, isNewBest: outcome.isNewBest, eloDelta: outcome.eloDelta });
    } catch {
      setResults(baseResults);
    } finally {
      setSubmitting(false);
      setPhase("results");
    }
  }, []);

  useEffect(() => {
    if (phase !== "play") return;
    inputRef.current?.focus();

    const timer = window.setInterval(() => {
      if (!roundActiveRef.current || startedAtRef.current === null) return;
      const nextElapsed = performance.now() - startedAtRef.current;
      setElapsedMs(nextElapsed);
      if (
        settingsRef.current.mode === "time" &&
        nextElapsed >= settingsRef.current.timeSeconds * 1000
      ) {
        void endRound();
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [endRound, phase]);

  useEffect(() => {
    activeCharacterRef.current?.scrollIntoView({ block: "center", inline: "nearest" });
  }, [typed.length]);

  function startRound() {
    const settings = { mode, timeSeconds, wordCount, difficulty, punctuation, numbers };
    const passage = generatePassage({
      wordCount: mode === "time" ? 260 : wordCount,
      difficulty,
      punctuation,
      numbers,
    });

    settingsRef.current = settings;
    targetRef.current = passage;
    typedRef.current = "";
    strokesRef.current = { total: 0, correct: 0 };
    startedAtRef.current = null;
    roundActiveRef.current = true;
    setTarget(passage);
    setTyped("");
    setElapsedMs(0);
    setKeystrokes({ total: 0, correct: 0 });
    setActiveSettings(settings);
    setResults(null);
    setFocused(true);
    setPhase("play");
  }

  function restartRound() {
    roundActiveRef.current = false;
    startRound();
  }

  function handleInput(value: string) {
    if (!roundActiveRef.current) return;
    const next = value.replace(/[\r\n]/g, "").slice(0, targetRef.current.length);
    const previous = typedRef.current;

    if (next.length > previous.length) {
      if (startedAtRef.current === null) startedAtRef.current = performance.now();
      let addedTotal = 0;
      let addedCorrect = 0;
      for (let index = previous.length; index < next.length; index += 1) {
        addedTotal += 1;
        strokesRef.current.total += 1;
        if (next[index] === targetRef.current[index]) {
          addedCorrect += 1;
          strokesRef.current.correct += 1;
        }
      }
      setKeystrokes((current) => ({
        total: current.total + addedTotal,
        correct: current.correct + addedCorrect,
      }));
    }

    typedRef.current = next;
    setTyped(next);

    if (next.length >= targetRef.current.length) {
      void endRound();
    }
  }

  function quit() {
    roundActiveRef.current = false;
    router.push("/dashboard");
  }

  if (phase === "play") {
    const roundSettings = activeSettings ?? { mode, timeSeconds, wordCount, difficulty, punctuation, numbers };
    const remainingSeconds = Math.max(0, roundSettings.timeSeconds - elapsedMs / 1000);
    const progress = target.length > 0 ? typed.length / target.length : 0;

    return (
      <div className="relative flex min-h-[calc(100vh-140px)] items-center justify-center py-6">
        <div
          className="ambient-blob pointer-events-none absolute h-110 w-110 rounded-full blur-3xl"
          style={{ background: ACCENT, opacity: 0.12, animationDuration: "15s" }}
        />
        <section
          className="relative w-full max-w-[1040px] overflow-hidden rounded-[32px] border bg-surface px-5 py-5 shadow-2xl sm:px-9 sm:py-7"
          style={{
            borderColor: `color-mix(in oklch, ${ACCENT} 20%, transparent)`,
            boxShadow: `0 30px 90px -35px color-mix(in oklch, ${ACCENT} 35%, transparent)`,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={quit}
                className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-text-dim transition-colors hover:text-text"
              >
                Exit
              </button>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-bg/70 p-1 text-[11px] font-bold text-text-faint">
              <span className="rounded-lg bg-surface-raised px-2.5 py-1.5 text-text">
                {roundSettings.mode === "time"
                  ? `${roundSettings.timeSeconds}s`
                  : `${roundSettings.wordCount} words`}
              </span>
              {roundSettings.punctuation && <span className="px-1">punctuation</span>}
              {roundSettings.numbers && <span className="px-1">numbers</span>}
            </div>
            <button
              type="button"
              onClick={restartRound}
              className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-text-dim transition-colors hover:text-text"
              title="Restart (Tab)"
            >
              Restart
            </button>
          </div>

          <div className="mx-auto mt-10 grid max-w-2xl grid-cols-3 gap-4 sm:mt-14">
            <LiveMetric label="WPM" value={String(metrics.wpm)} />
            <LiveMetric
              label={roundSettings.mode === "time" ? "TIME" : "PROGRESS"}
              value={
                roundSettings.mode === "time"
                  ? String(Math.ceil(remainingSeconds))
                  : `${Math.round(progress * 100)}%`
              }
              accent
            />
            <LiveMetric label="ACCURACY" value={`${Math.round(metrics.accuracy * 100)}%`} />
          </div>

          <div
            className="relative mx-auto mt-8 max-w-4xl cursor-text rounded-[24px] bg-bg/45 px-5 py-7 sm:mt-10 sm:px-8 sm:py-9"
            onClick={() => inputRef.current?.focus()}
          >
            <textarea
              ref={inputRef}
              value={typed}
              onChange={(event) => handleInput(event.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onPaste={(event) => event.preventDefault()}
              onKeyDown={(event) => {
                if (event.key === "Tab") {
                  event.preventDefault();
                  restartRound();
                }
              }}
              aria-label="Typing input"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              className="absolute left-0 top-0 h-px w-px opacity-0"
            />
            <div
              aria-hidden="true"
              className={`h-[220px] overflow-y-auto font-mono text-[24px] font-medium leading-[1.75] tracking-[0.01em] transition-opacity sm:text-[29px] ${
                focused ? "opacity-100" : "opacity-25"
              }`}
            >
              {Array.from(target).map((character, index) => {
                const hasTyped = index < typed.length;
                const correct = hasTyped && typed[index] === character;
                const active = index === typed.length;
                return (
                  <span
                    key={index}
                    ref={active ? activeCharacterRef : undefined}
                    className={`relative whitespace-pre ${
                      !hasTyped
                        ? "text-text-faint"
                        : correct
                          ? "text-text"
                          : "rounded-sm bg-danger/15 text-danger"
                    }`}
                  >
                    {active && <span className="typing-caret absolute -left-px top-[0.08em] h-[1.2em] w-0.5 rounded-full bg-typing" />}
                    {character}
                  </span>
                );
              })}
            </div>
            {!focused && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="rounded-full bg-surface-raised px-4 py-2 text-xs font-bold text-text">
                  Click here to keep typing
                </span>
              </div>
            )}
          </div>

          <div className="mt-6 text-center text-[11px] font-medium tracking-wide text-text-faint">
            Start typing when you&apos;re ready · Backspace corrects · Tab restarts
          </div>

          {submitting && (
            <div className="absolute inset-0 flex items-center justify-center gap-2 bg-bg/75 text-sm text-text">
              <Spinner size={16} />
              Saving your run…
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <CompactGameShell phase={phase}>
      {phase === "pre" && (
        <div className="flex flex-1 flex-col p-7">
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            aria-label="Back"
            className="w-fit text-xl text-text-dim transition-colors hover:text-text"
          >
            ←
          </button>

          <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
            <div
              className="flex h-20 w-20 items-center justify-center rounded-[24px] font-mono text-[27px] font-extrabold"
              style={{ background: ACCENT, color: ACCENT_TEXT }}
            >
              Aa
            </div>
            <div>
              <div className="mb-1 text-[10px] font-extrabold uppercase tracking-[0.24em] text-typing">
                Language · Speed · Focus
              </div>
              <h1 className="font-display text-[28px] font-bold text-text">Typing Flow</h1>
            </div>
            <p className="max-w-80 text-[13.5px] leading-relaxed text-text-dim">
              Find your rhythm, build accuracy, and watch your speed climb. The clock starts with
              your first keystroke.
            </p>
            <StatPill label="Best" value={`${bestScore} WPM`} />

            <div className="flex rounded-full bg-bg p-1">
              {(["time", "words"] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setMode(option)}
                  className="rounded-full px-5 py-2 text-xs font-bold capitalize transition-colors"
                  style={{
                    background: mode === option ? ACCENT : "transparent",
                    color: mode === option ? ACCENT_TEXT : "var(--color-text-dim)",
                  }}
                >
                  {option}
                </button>
              ))}
            </div>

            <GameSettingPicker
              label={mode === "time" ? "Seconds" : "Words"}
              options={mode === "time" ? TIME_OPTIONS : WORD_OPTIONS}
              selected={mode === "time" ? timeSeconds : wordCount}
              onSelect={mode === "time" ? setTimeSeconds : setWordCount}
              accentColorVar={ACCENT}
              accentTextColor={ACCENT_TEXT}
              formatOption={(value) => String(value)}
            />

            <GameSettingPicker
              label="Difficulty"
              options={DIFFICULTY_LEVELS}
              selected={difficulty}
              onSelect={setDifficulty}
              accentColorVar={ACCENT}
              accentTextColor={ACCENT_TEXT}
              formatOption={(level) => DIFFICULTY_LABELS[level - 1]}
            />

            <div className="flex gap-2">
              <OptionToggle label="Punctuation" active={punctuation} onClick={() => setPunctuation((value) => !value)} />
              <OptionToggle label="Numbers" active={numbers} onClick={() => setNumbers((value) => !value)} />
            </div>
          </div>

          <button
            type="button"
            onClick={startRound}
            className="rounded-2xl py-4 text-center text-base font-bold transition-transform hover:-translate-y-0.5 active:scale-95"
            style={{ background: ACCENT, color: ACCENT_TEXT }}
          >
            Start typing
          </button>
        </div>
      )}

      {phase === "results" && results && (
        <div className="flex flex-1 flex-col items-center justify-center gap-3.5 p-8 text-center">
          {results.isNewBest && (
            <div className="mb-1 flex h-19 w-19 items-center justify-center rounded-full bg-gradient-to-br from-premium-from to-premium-to font-display text-3xl font-bold text-[#3a1c00]">
              ★
            </div>
          )}
          <div className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-typing">Flow complete</div>
          <h2 className="font-display text-2xl font-bold text-text">
            {results.isNewBest ? "New personal best!" : "Nice rhythm"}
          </h2>
          <div className="flex items-end gap-2">
            <span className="font-display text-6xl font-bold tabular-nums text-typing">{results.wpm}</span>
            <span className="pb-2 text-sm font-bold text-text-dim">WPM</span>
          </div>
          <div className="my-2 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <StatPill label="Accuracy" value={`${results.accuracyPct}%`} />
            <StatPill label="Raw" value={`${results.rawWpm} WPM`} />
            <StatPill label="Correct" value={String(results.correctCharacters)} />
            <EloDeltaPill delta={results.eloDelta} />
          </div>
          <div className="text-xs text-text-faint">
            {results.incorrectKeystrokes} incorrect keystroke{results.incorrectKeystrokes === 1 ? "" : "s"} · {Math.round(results.durationMs / 1000)}s
          </div>
          <div className="mt-3 flex w-full gap-2.5">
            <button
              type="button"
              onClick={startRound}
              className="flex-1 rounded-xl border-2 border-white/20 py-3.5 text-sm font-bold text-text transition-transform active:scale-95"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => router.push("/dashboard")}
              className="flex-1 rounded-xl py-3.5 text-sm font-bold transition-transform active:scale-95"
              style={{ background: ACCENT, color: ACCENT_TEXT }}
            >
              Dashboard
            </button>
          </div>
        </div>
      )}
    </CompactGameShell>
  );
}

function CompactGameShell({ phase, children }: { phase: Phase; children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-[calc(100vh-140px)] flex-col items-center justify-center py-6">
      <div
        className="ambient-blob pointer-events-none absolute h-90 w-90 rounded-full blur-3xl"
        style={{ background: ACCENT, opacity: 0.16, animationDuration: "14s" }}
      />
      <section
        className="relative flex min-h-[720px] w-full max-w-[560px] flex-col overflow-hidden rounded-[36px] bg-surface shadow-2xl"
        style={{
          border: `1px solid color-mix(in oklch, ${ACCENT} 20%, transparent)`,
          boxShadow: `0 30px 80px -20px color-mix(in oklch, ${ACCENT} 25%, transparent), 0 25px 60px rgba(0,0,0,0.45)`,
        }}
      >
        <div key={phase} className="phase-enter flex flex-1 flex-col">
          {children}
        </div>
      </section>
    </div>
  );
}

function OptionToggle({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className="rounded-full border px-3.5 py-2 text-[11px] font-bold transition-colors"
      style={{
        borderColor: active ? ACCENT : "rgba(255,255,255,0.1)",
        background: active ? `color-mix(in oklch, ${ACCENT} 14%, transparent)` : "transparent",
        color: active ? ACCENT : "var(--color-text-dim)",
      }}
    >
      {label}
    </button>
  );
}

function LiveMetric({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="text-center">
      <div className="text-[10px] font-extrabold tracking-[0.16em] text-text-faint">{label}</div>
      <div className={`mt-1 text-2xl font-extrabold tabular-nums ${accent ? "text-typing" : "text-text"}`}>{value}</div>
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
