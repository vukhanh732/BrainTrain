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
  avatarInitials,
  CARD_RANKS,
  CARD_SUITS,
  DEFAULT_PACE_MULTIPLIER,
  generateSequence,
  lengthToDifficultyLevel,
  memorizeMsForLength,
  MODES,
  PACE_LABELS,
  PACE_MULTIPLIERS,
  RED_SUITS,
  recallStyle,
  startingLengthForTier,
  TIER_LABELS,
  type Mode,
} from "@/lib/games/recall-sprint/config";

function paceLabelFor(multiplier: number): string {
  const index = PACE_MULTIPLIERS.indexOf(multiplier as (typeof PACE_MULTIPLIERS)[number]);
  return index === -1 ? `${multiplier}x` : PACE_LABELS[index];
}

type SubPhase = "pre" | "memorize" | "transition" | "recall" | "results";

interface ResultsData {
  score: number;
  accuracyPct: number;
  vsBest: number;
  isNewBest: boolean;
  eloDelta: number;
}

const ACCENT = "var(--color-memory)";
const ACCENT_TEXT = "#00251d";
const TRANSITION_MS = 1200;
const AVATAR_COLORS = [
  "var(--color-maths)",
  "var(--color-memory)",
  "var(--color-focus)",
  "var(--color-pattern)",
  "var(--color-reaction)",
];

function shuffle<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function avatarColorFor(name: string): string {
  const hash = [...name].reduce((h, c) => h + c.charCodeAt(0), 0);
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function ItemTile({ mode, item }: { mode: Mode; item: string }) {
  if (mode === "cards") {
    const suit = item.slice(-1);
    const rank = item.slice(0, -1);
    return (
      <div className="flex h-19 w-16 flex-col items-center justify-center rounded-[16px] bg-surface-raised px-1">
        <div
          className="text-xl font-extrabold tabular-nums"
          style={{ color: RED_SUITS.has(suit) ? "#e5484d" : "var(--color-text)" }}
        >
          {rank}
          {suit}
        </div>
      </div>
    );
  }
  if (mode === "images") {
    return (
      <div className="flex h-19 w-16 items-center justify-center rounded-[16px] bg-surface-raised text-3xl">
        {item}
      </div>
    );
  }
  return (
    <div className="flex h-19 w-16 items-center justify-center rounded-[16px] bg-surface-raised text-2xl font-extrabold tabular-nums text-text">
      {item}
    </div>
  );
}

/** Real card recall means picking from the whole deck, not just the cards that were shown
 * (which turns "which cards appeared" into "what order are these known cards" — an easier,
 * different task). Laid out as one compact row per suit (13 small rank buttons) rather than a
 * flat 52-button grid, so the picker stays a few rows tall instead of taking over the screen. */
function CardPalette({ onPick, onBackspace }: { onPick: (card: string) => void; onBackspace: () => void }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-1">
        {CARD_SUITS.map((suit) => (
          <div key={suit} className="flex items-center gap-1 overflow-x-auto">
            <div
              className="flex h-7 w-5 shrink-0 items-center justify-center text-xs font-bold"
              style={{ color: RED_SUITS.has(suit) ? "#e5484d" : "var(--color-text-dim)" }}
            >
              {suit}
            </div>
            {CARD_RANKS.map((rank) => (
              <button
                key={rank}
                type="button"
                onClick={() => onPick(`${rank}${suit}`)}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-surface-raised text-[10px] font-bold tabular-nums transition-transform active:scale-90"
                style={{ color: RED_SUITS.has(suit) ? "#e5484d" : "var(--color-text)" }}
              >
                {rank}
              </button>
            ))}
          </div>
        ))}
      </div>
      <button
        type="button"
        onClick={onBackspace}
        className="rounded-xl py-3 text-center text-sm font-bold transition-transform active:scale-95"
        style={{ background: "var(--color-surface-raised)", color: "var(--color-text)" }}
      >
        ⌫ Undo
      </button>
    </div>
  );
}

export function RecallSprintGame({ bestScore }: { bestScore: number }) {
  const router = useRouter();
  const [selectedMode, setSelectedMode] = useState<Mode>("numbers");
  const [selectedTier, setSelectedTier] = useState(0);
  const [paceMultiplier, setPaceMultiplier] = useState(DEFAULT_PACE_MULTIPLIER);
  const [subPhase, setSubPhase] = useState<SubPhase>("pre");
  const [length, setLength] = useState(startingLengthForTier(0));
  const [sequence, setSequence] = useState<string[]>([]);
  const [palette, setPalette] = useState<string[]>([]);
  const [recalled, setRecalled] = useState<string[]>([]);
  const [pairingOrder, setPairingOrder] = useState<number[]>([]);
  const [pairingStep, setPairingStep] = useState(0);
  const [pairedNames, setPairedNames] = useState<Record<number, string>>({});
  const [remainingMs, setRemainingMs] = useState(0);
  const [results, setResults] = useState<ResultsData | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [lastClearedLength, setLastClearedLength] = useState(0);
  const [advancing, setAdvancing] = useState(false);

  const startTimeRef = useRef(0);
  const roundActiveRef = useRef(false);
  const finishingRef = useRef(false);
  const lastClearedRef = useRef(0);
  const memorizeMs = memorizeMsForLength(length, paceMultiplier);

  const style = recallStyle(selectedMode);

  useEffect(() => {
    // One-time read from localStorage on mount to restore a player's last customization.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPaceMultiplier(loadPersistedNumber("recall-sprint:paceMultiplier", DEFAULT_PACE_MULTIPLIER));
  }, []);

  const submitResult = useCallback(
    async (finalLength: number, accuracy: number) => {
      setSubmitting(true);
      try {
        const outcome = await recordGameSession({
          gameId: "recall_sprint",
          score: finalLength,
          accuracy,
          durationMs: memorizeMs,
          difficultyLevel: lengthToDifficultyLevel(finalLength),
          settingsUsed: { paceMultiplier },
        });
        setResults({
          score: finalLength,
          accuracyPct: Math.round(accuracy * 100),
          vsBest: finalLength - bestScore,
          isNewBest: outcome.isNewBest,
          eloDelta: outcome.eloDelta,
        });
      } finally {
        setSubmitting(false);
        setSubPhase("results");
      }
    },
    [memorizeMs, bestScore, paceMultiplier]
  );

  const advanceLadder = useCallback(() => {
    setAdvancing(true);
    lastClearedRef.current = length;
    setLastClearedLength(length);
    setTimeout(() => {
      const nextLength = length + 1;
      const seq = generateSequence(selectedMode, nextLength);
      setSequence(seq);
      setRecalled([]);
      setPalette(selectedMode === "numbers" ? ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] : shuffle(seq));
      setPairingOrder(selectedMode === "names" ? shuffle(seq.map((_, i) => i)) : []);
      setPairingStep(0);
      setPairedNames({});
      setLength(nextLength);
      startTimeRef.current = performance.now();
      setRemainingMs(memorizeMsForLength(nextLength, paceMultiplier));
      setAdvancing(false);
      setSubPhase("memorize");
    }, 700);
  }, [length, selectedMode, paceMultiplier]);

  const resolveAttempt = useCallback(
    (correct: number, total: number) => {
      if (finishingRef.current) return;
      finishingRef.current = true;
      roundActiveRef.current = false;

      if (correct === total) {
        finishingRef.current = false;
        advanceLadder();
        return;
      }

      void submitResult(lastClearedRef.current, total > 0 ? correct / total : 0);
    },
    [advanceLadder, submitResult]
  );

  useEffect(() => {
    if (subPhase !== "memorize") return;
    const interval = setInterval(() => {
      const elapsed = performance.now() - startTimeRef.current;
      const remaining = memorizeMsForLength(length, paceMultiplier) - elapsed;
      setRemainingMs(Math.max(0, remaining));
      if (remaining <= 0) {
        setSubPhase("transition");
      }
    }, 100);
    return () => clearInterval(interval);
  }, [subPhase, length, paceMultiplier]);

  useEffect(() => {
    if (subPhase !== "transition") return;
    const timeout = setTimeout(() => setSubPhase("recall"), TRANSITION_MS);
    return () => clearTimeout(timeout);
  }, [subPhase]);

  function startRound() {
    const startLength = startingLengthForTier(selectedTier, selectedMode);
    const seq = generateSequence(selectedMode, startLength);
    setLength(startLength);
    lastClearedRef.current = 0;
    setLastClearedLength(0);
    setSequence(seq);
    setRecalled([]);
    setPalette(selectedMode === "numbers" ? ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] : shuffle(seq));
    setPairingOrder(selectedMode === "names" ? shuffle(seq.map((_, i) => i)) : []);
    setPairingStep(0);
    setPairedNames({});
    setResults(null);
    startTimeRef.current = performance.now();
    setRemainingMs(memorizeMsForLength(startLength, paceMultiplier));
    roundActiveRef.current = true;
    finishingRef.current = false;
    setSubPhase("memorize");
  }

  function tapItem(item: string) {
    if (subPhase !== "recall" || style !== "order") return;
    if (recalled.length >= sequence.length) return;
    const next = [...recalled, item];
    setRecalled(next);
    if (next.length === sequence.length) {
      const correct = next.reduce((acc, v, i) => acc + (v === sequence[i] ? 1 : 0), 0);
      resolveAttempt(correct, sequence.length);
    }
  }

  function backspace() {
    if (subPhase !== "recall" || style !== "order") return;
    setRecalled((r) => r.slice(0, -1));
  }

  function pickName(name: string) {
    if (subPhase !== "recall" || style !== "pairing") return;
    if (pairingStep >= pairingOrder.length) return;
    const faceIndex = pairingOrder[pairingStep];
    const nextPaired = { ...pairedNames, [faceIndex]: name };
    const nextStep = pairingStep + 1;
    setPairedNames(nextPaired);
    setPairingStep(nextStep);
    if (nextStep === pairingOrder.length) {
      const correct = sequence.reduce((acc, n, i) => acc + (nextPaired[i] === n ? 1 : 0), 0);
      resolveAttempt(correct, sequence.length);
    }
  }

  function quit() {
    roundActiveRef.current = false;
    if (!finishingRef.current && lastClearedRef.current > 0 && subPhase !== "results") {
      finishingRef.current = true;
      void recordGameSession({
        gameId: "recall_sprint",
        score: lastClearedRef.current,
        accuracy: 1,
        durationMs: memorizeMsForLength(lastClearedRef.current, paceMultiplier),
        difficultyLevel: lengthToDifficultyLevel(lastClearedRef.current),
        settingsUsed: { paceMultiplier },
      });
    }
    router.push("/dashboard");
  }

  const gameShellPhase = subPhase === "pre" ? "pre" : subPhase === "results" ? "results" : "play";
  const usedNames = new Set(Object.values(pairedNames));
  const remainingNameChoices = shuffle(sequence.filter((n) => !usedNames.has(n)));
  const currentFaceIndex = pairingOrder[pairingStep];
  const currentFaceName = currentFaceIndex !== undefined ? sequence[currentFaceIndex] : null;
  const nameInitials = selectedMode === "names" ? avatarInitials(sequence) : [];

  return (
    <GameShell
      phase={gameShellPhase}
      accentColorVar={ACCENT}
      onQuit={quit}
      totalSeconds={subPhase === "memorize" ? memorizeMs / 1000 : undefined}
      remainingSeconds={subPhase === "memorize" ? remainingMs / 1000 : undefined}
      score={lastClearedLength}
    >
      {subPhase === "pre" && (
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
              ❖
            </div>
            <h1 className="font-display text-[28px] font-bold text-text">Memory Training</h1>
            <p className="max-w-70 text-[13.5px] leading-relaxed text-text-dim">
              {selectedMode === "names"
                ? "Memorize each face's name, then match names back to faces. Clear a round and the next one grows by one."
                : "Memorize the sequence, then reconstruct it in order. Clear it and the next one grows by one — how far can you climb?"}
            </p>
            <StatPill label="Best Length" value={String(bestScore)} />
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
                      background: isSelected ? ACCENT : "var(--color-surface-raised)",
                      color: isSelected ? ACCENT_TEXT : "var(--color-text-dim)",
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
            <div className="mt-1 flex flex-wrap justify-center gap-1.5">
              {TIER_LABELS.map((label, i) => {
                const isSelected = selectedTier === i;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => setSelectedTier(i)}
                    className="rounded-full px-3 py-1.5 text-[11px] font-bold transition-transform active:scale-95"
                    style={{
                      background: isSelected ? "var(--color-surface-raised)" : "transparent",
                      color: isSelected ? "var(--color-text)" : "var(--color-text-faint)",
                      border: isSelected ? `1px solid ${ACCENT}` : "1px solid transparent",
                    }}
                  >
                    {label} · {startingLengthForTier(i, selectedMode)}
                  </button>
                );
              })}
            </div>
            <GameSettingPicker
              label="Pace"
              options={PACE_MULTIPLIERS}
              selected={paceMultiplier}
              onSelect={(m) => {
                setPaceMultiplier(m);
                savePersistedNumber("recall-sprint:paceMultiplier", m);
              }}
              accentColorVar={ACCENT}
              accentTextColor={ACCENT_TEXT}
              formatOption={paceLabelFor}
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

      {subPhase === "memorize" && (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 p-8">
          <div className="text-xs font-bold tracking-wide" style={{ color: ACCENT }}>
            MEMORIZE · LENGTH {length}
          </div>
          {selectedMode === "names" ? (
            <div className="flex w-full max-w-70 flex-col gap-2.5 overflow-y-auto">
              {sequence.map((name, i) => (
                <div key={i} className="flex items-center gap-3 rounded-[14px] bg-surface-raised px-3.5 py-2.5">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-[#1a1a1a]"
                    style={{ background: avatarColorFor(name) }}
                  >
                    {nameInitials[i]}
                  </div>
                  <div className="font-semibold text-text">{name}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap justify-center gap-2.5">
              {sequence.map((item, i) => (
                <ItemTile key={i} mode={selectedMode} item={item} />
              ))}
            </div>
          )}
        </div>
      )}

      {subPhase === "transition" && (
        <div className="relative flex flex-1 flex-col items-center justify-center">
          <div className="flex flex-wrap justify-center gap-2.5 opacity-40 blur-[5px]">
            {selectedMode === "names"
              ? sequence.map((name, i) => (
                  <div key={i} className="h-9 w-9 rounded-full" style={{ background: avatarColorFor(name) }} />
                ))
              : sequence.map((item, i) => <ItemTile key={i} mode={selectedMode} item={item} />)}
          </div>
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-bg/55">
            <div className="font-display text-2xl font-bold text-text">Time&apos;s up!</div>
            <div className="text-sm text-text-dim">
              {selectedMode === "names" ? "Now match names to faces" : "Now recall the sequence"}
            </div>
          </div>
        </div>
      )}

      {subPhase === "recall" && style === "order" && (
        <div className="relative flex flex-1 flex-col">
          <div className="flex flex-1 items-center justify-center px-4">
            <div className="flex flex-wrap justify-center gap-2">
              {sequence.map((_, i) => (
                <div
                  key={i}
                  className="flex h-16 w-13 items-center justify-center rounded-xl text-lg font-extrabold tabular-nums text-text"
                  style={{
                    background: i < recalled.length ? "var(--color-surface-raised)" : "var(--color-bg)",
                    border: i < recalled.length ? "1px solid transparent" : "1.5px dashed rgba(255,255,255,0.15)",
                  }}
                >
                  {i < recalled.length ? recalled[i] : ""}
                </div>
              ))}
            </div>
          </div>
          <div className="px-6 pb-7">
            {selectedMode === "numbers" ? (
              // Same 3-column calculator layout as Quick Fire's keypad (1-9, then ⌫/0/blank on
              // the last row) so digit entry feels identical across both games.
              <div className="grid grid-cols-3 gap-2.5">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => tapItem(d)}
                    className="rounded-xl bg-surface-raised py-4.5 text-center text-xl font-bold text-text transition-transform active:scale-90"
                  >
                    {d}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={backspace}
                  className="rounded-xl py-4.5 text-center text-xl font-bold transition-transform active:scale-95"
                  style={{ background: "var(--color-surface-raised)", color: "var(--color-text)" }}
                >
                  ⌫
                </button>
                <button
                  type="button"
                  onClick={() => tapItem("0")}
                  className="rounded-xl bg-surface-raised py-4.5 text-center text-xl font-bold text-text transition-transform active:scale-90"
                >
                  0
                </button>
                <div />
              </div>
            ) : selectedMode === "cards" ? (
              <CardPalette onPick={tapItem} onBackspace={backspace} />
            ) : (
              <div className="grid grid-cols-4 gap-2.5">
                {palette.map((item, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => tapItem(item)}
                    className="flex items-center justify-center rounded-xl bg-surface-raised py-4 text-center text-base font-bold text-text transition-transform active:scale-90"
                  >
                    {item}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={backspace}
                  className="col-span-2 flex items-center justify-center rounded-xl py-4 text-center text-base font-bold transition-transform active:scale-95"
                  style={{ background: "var(--color-surface-raised)", color: "var(--color-text)" }}
                >
                  ⌫ Undo
                </button>
              </div>
            )}
          </div>
          {advancing && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-bg/70">
              <div className="font-display text-2xl font-bold" style={{ color: ACCENT }}>
                Cleared!
              </div>
              <div className="text-sm text-text-dim">Next up: length {length + 1}</div>
            </div>
          )}
        </div>
      )}

      {subPhase === "recall" && style === "pairing" && (
        <div className="relative flex flex-1 flex-col items-center justify-center gap-7 px-7 pb-8">
          <div className="text-xs font-bold tracking-wide text-text-faint">
            FACE {Math.min(pairingStep + 1, pairingOrder.length)} OF {pairingOrder.length}
          </div>
          {currentFaceName && (
            <div
              className="flex h-24 w-24 items-center justify-center rounded-full text-2xl font-bold text-[#1a1a1a]"
              style={{ background: avatarColorFor(currentFaceName) }}
            >
              {nameInitials[currentFaceIndex]}
            </div>
          )}
          <div className="grid w-full grid-cols-2 gap-2.5">
            {remainingNameChoices.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => pickName(name)}
                className="rounded-xl bg-surface-raised py-3.5 text-sm font-bold text-text transition-transform active:scale-95"
              >
                {name}
              </button>
            ))}
          </div>
          {advancing && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-bg/70">
              <div className="font-display text-2xl font-bold" style={{ color: ACCENT }}>
                Cleared!
              </div>
              <div className="text-sm text-text-dim">Next up: length {length + 1}</div>
            </div>
          )}
        </div>
      )}

      {subPhase === "results" && results && (
        <div className="flex flex-1 flex-col items-center justify-center gap-3.5 p-9 text-center">
          {results.isNewBest && (
            <div className="mb-1 flex h-19 w-19 items-center justify-center rounded-full bg-gradient-to-br from-premium-from to-premium-to font-display text-3xl font-bold text-[#3a1c00]">
              ★
            </div>
          )}
          <h2 className="font-display text-2xl font-bold text-text">
            {results.isNewBest ? "New personal best!" : "Ladder ended"}
          </h2>
          <div className="text-4xl font-extrabold tabular-nums text-text">
            {results.score > 0 ? `Length ${results.score}` : "No length cleared"}
          </div>
          <div className="my-1.5 flex gap-2.5">
            <StatPill label="Final accuracy" value={`${results.accuracyPct}%`} />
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

      {submitting && subPhase === "recall" && (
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
