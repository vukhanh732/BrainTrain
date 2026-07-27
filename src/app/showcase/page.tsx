import type { Metadata } from "next";
import Link from "next/link";
import { AmbientBackground } from "@/components/ambient-background";
import { Logo } from "@/components/logo-mark";
import { GAMES } from "@/lib/games";

export const metadata: Metadata = {
  title: "Brain Trainer — Engineering Showcase",
  description: "How BrainTrain is built: stack, architecture decisions, and verification approach.",
  robots: { index: false, follow: false },
};

const SHOWCASE_BLOBS = [
  { colorVar: "var(--color-maths)", sizeClass: "h-85 w-85", positionClass: "-right-15 -top-20", opacityClass: "opacity-20", durationS: 17 },
  { colorVar: "var(--color-pattern)", sizeClass: "h-30 w-30", positionClass: "-bottom-10 right-50", opacityClass: "opacity-15", durationS: 13, delayS: 4 },
];

const TECH_STACK = [
  "Next.js 16 (App Router, Server Actions)",
  "TypeScript",
  "Tailwind CSS v4",
  "Supabase (Auth + Postgres + Row Level Security)",
  "Vitest",
];

const TECHNICAL_HIGHLIGHTS = [
  {
    title: "Brain Elo",
    colorVar: "var(--color-maths)",
    desc:
      "A League-of-Legends-style ranked system (10 tiers, with divisions through Diamond) " +
      "with a real stakes multiplier — gains shrink and losses grow the higher your current " +
      "tier, so a flawless easy-difficulty round can't out-earn a solid hard-difficulty one. " +
      "Fully reconstructable by replaying every game_sessions row chronologically from " +
      "elo=0 — no dedicated history table needed.",
  },
  {
    title: "Adaptive difficulty",
    colorVar: "var(--color-memory)",
    desc:
      "A cross-session ramp: the accuracy from your last session sets the tier your next " +
      "session starts at (`nextDifficultyLevel`), layered under an explicit Warm Up → " +
      "Expert tier picker every game has, so you can always choose to play harder or " +
      "easier regardless of where the auto-ramp last left you.",
  },
  {
    title: "Insights engine",
    colorVar: "var(--color-focus)",
    desc:
      "Per-game trend charts, time-of-day performance breakdowns, and ranked improvement " +
      "suggestions — computed entirely from existing session rows via pure, unit-tested " +
      "functions. Charts are hand-built inline SVG (line charts, sparklines, bar charts) " +
      "rather than a charting library dependency.",
  },
  {
    title: "Verified against a real backend",
    colorVar: "var(--color-reaction)",
    desc:
      "Beyond unit tests for every pure-logic module (scoring, streak math, Elo, insights), " +
      "every one of the 5 games was played end-to-end via headless-browser smoke tests " +
      "against a real Supabase project, then confirmed correct by querying the database " +
      "directly afterward — not mocked.",
  },
];

export default function ShowcasePage() {
  return (
    <div className="relative overflow-hidden bg-bg">
      <AmbientBackground blobs={SHOWCASE_BLOBS} />

      <div className="relative mx-auto flex max-w-[1280px] items-center justify-between px-8 py-6">
        <Link href="/">
          <Logo />
        </Link>
        <a
          href="https://github.com/vukhanh732/BrainTrain"
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-xl border-2 border-white/20 px-5 py-2.5 text-sm font-bold text-text transition-colors hover:border-white/40"
        >
          View source on GitHub
        </a>
      </div>

      <div className="relative z-10 mx-auto max-w-[900px] px-8 pb-8 pt-10 text-center">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-memory/40 bg-memory/15 px-3.5 py-1.5 text-xs font-bold text-memory">
          <span className="h-1.5 w-1.5 rounded-full bg-memory" />
          ENGINEERING SHOWCASE
        </div>
        <h1 className="mb-5 font-display text-[clamp(32px,4.5vw,48px)] font-bold leading-[1.1] text-text">
          A full-stack brain-training app, built solo end to end.
        </h1>
        <p className="mx-auto mb-8 max-w-[640px] text-[16px] leading-relaxed text-text-dim">
          Five gamified cognitive-training games, a persistent Elo ranking system, adaptive
          difficulty, streaks, and a full analytics/insights engine — all running on Next.js
          and Supabase. This page is a quick technical tour; the README has full setup and
          testing instructions.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link
            href="/signup"
            className="rounded-2xl bg-maths px-7 py-3.5 text-base font-bold text-[#241000] transition-transform hover:-translate-y-1"
          >
            Try the live app
          </Link>
          <a
            href="https://github.com/vukhanh732/BrainTrain"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-2xl border-2 border-white/20 px-6.5 py-3 text-base font-bold text-text transition-colors hover:border-white/40"
          >
            Read the README
          </a>
        </div>
      </div>

      <div className="relative z-10 mx-auto max-w-[1100px] px-8 pb-14">
        <img
          src="/screenshots/landing.png"
          alt="Brain Trainer landing page"
          className="w-full rounded-[20px] border border-white/[0.08]"
        />
      </div>

      <div className="relative z-10 mx-auto max-w-[900px] px-8 pb-14">
        <div className="flex flex-wrap justify-center gap-2.5">
          {TECH_STACK.map((t) => (
            <span
              key={t}
              className="rounded-full bg-surface px-3.5 py-1.5 text-[12.5px] font-semibold text-text-dim"
            >
              {t}
            </span>
          ))}
        </div>
      </div>

      <div className="relative z-10 mx-auto max-w-[1100px] px-8 pb-14">
        <h2 className="mb-8 text-center font-display text-2xl font-semibold text-text">
          Technical highlights
        </h2>
        <div className="grid grid-cols-1 gap-4.5 sm:grid-cols-2">
          {TECHNICAL_HIGHLIGHTS.map((h) => (
            <div
              key={h.title}
              className="flex flex-col gap-3 rounded-[20px] border border-white/[0.08] bg-surface p-6"
            >
              <div className="h-8 w-8 rounded-[10px] opacity-85" style={{ background: h.colorVar }} />
              <div className="font-display text-base font-semibold text-text">{h.title}</div>
              <div className="text-[13.5px] leading-relaxed text-text-dim">{h.desc}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="relative z-10 mx-auto max-w-[1100px] px-8 pb-14">
        <h2 className="mb-8 text-center font-display text-2xl font-semibold text-text">
          In the app
        </h2>
        <div className="grid grid-cols-1 gap-4.5 sm:grid-cols-2">
          <img
            src="/screenshots/game-play.png"
            alt="A Brain Trainer game in progress"
            className="w-full rounded-[20px] border border-white/[0.08]"
          />
          <img
            src="/screenshots/insights.png"
            alt="Brain Trainer insights page with per-game trends and suggestions"
            className="w-full rounded-[20px] border border-white/[0.08]"
          />
        </div>
      </div>

      <div className="relative z-10 mx-auto max-w-[1100px] px-8 pb-16">
        <h2 className="mb-8 text-center font-display text-2xl font-semibold text-text">
          The five games
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {GAMES.map((game) => (
            <div key={game.id} className="flex flex-col items-start rounded-[18px] bg-surface p-5">
              <div
                className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-xl text-lg font-extrabold text-[#1a1a1a]"
                style={{ background: game.colorVar }}
              >
                {game.glyph}
              </div>
              <div className="mb-1.5 font-display text-base font-semibold text-text">{game.category}</div>
              <div className="text-[12.5px] leading-snug text-text-dim">{game.tagline}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] px-8 py-8">
        <Logo size={22} textClassName="text-base text-text-dim" />
        <div className="text-[13px] text-text-faint">Built by vukhanh732 — braintrain.space</div>
      </div>
    </div>
  );
}
