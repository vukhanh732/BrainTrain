import Link from "next/link";
import { redirect } from "next/navigation";
import { GAMES } from "@/lib/games";
import { createClient } from "@/lib/supabase/server";
import { AmbientBackground } from "@/components/ambient-background";
import { Logo } from "@/components/logo-mark";

const LANDING_BLOBS = [
  { colorVar: "var(--color-maths)", sizeClass: "h-85 w-85", positionClass: "-right-15 -top-20", opacityClass: "opacity-20", durationS: 17 },
  { colorVar: "var(--color-memory)", sizeClass: "h-30 w-30", positionClass: "-bottom-10 right-50", opacityClass: "opacity-15", durationS: 13, delayS: 4 },
  { colorVar: "var(--color-reaction)", sizeClass: "h-40 w-40", positionClass: "left-10 top-1/2", opacityClass: "opacity-10", durationS: 22, delayS: 8 },
];

const PREMIUM_FEATURES = [
  {
    title: "Game customization",
    desc: "Tune difficulty, round length, and content for every game.",
    colorVar: "var(--color-maths)",
  },
  {
    title: "Streaks & freezes",
    desc: "Build a daily habit with a streak that forgives one missed day.",
    colorVar: "var(--color-memory)",
  },
  {
    title: "Daily challenge",
    desc: "A fresh quest every day, with live progress and a celebration on completion.",
    colorVar: "var(--color-focus)",
  },
  {
    title: "Email reminders",
    desc: "A gentle nudge at the time of day you actually play.",
    colorVar: "var(--color-pattern)",
  },
  {
    title: "On-demand insights",
    desc: "Best category, biggest improvement, and your best time of day — any range, any time.",
    colorVar: "var(--color-reaction)",
  },
];

export default async function LandingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Logged-in users have no use for the marketing pitch — send them straight to their dashboard.
  if (user) {
    redirect("/dashboard");
  }

  return (
    <div className="relative overflow-hidden bg-bg">
      <AmbientBackground blobs={LANDING_BLOBS} />
      <div className="relative mx-auto flex max-w-[1280px] items-center justify-between px-8 py-6">
        <Link href="/">
          <Logo />
        </Link>
        <div className="flex items-center gap-8">
          <a href="#games" className="text-sm font-semibold text-text-dim transition-colors hover:text-text">
            Games
          </a>
          <a href="#premium" className="text-sm font-semibold text-text-dim transition-colors hover:text-text">
            Premium
          </a>
          <Link href="/login" className="text-sm font-semibold text-text-dim transition-colors hover:text-text">
            Log in
          </Link>
          <Link
            href="/signup"
            className="rounded-xl bg-maths px-5.5 py-2.5 text-sm font-bold text-[#241000] transition-transform hover:-translate-y-0.5"
          >
            Get Started Free
          </Link>
        </div>
      </div>

      <div className="relative mx-auto flex max-w-[1280px] flex-col items-center gap-14 px-8 py-16 lg:flex-row lg:py-24">
        <div className="relative z-10 max-w-[600px] flex-1">
          <div className="mb-5.5 inline-flex items-center gap-2 rounded-full border border-memory/40 bg-memory/15 px-3.5 py-1.5 text-xs font-bold text-memory">
            <span className="h-1.5 w-1.5 rounded-full bg-memory" />5 GAMES · FREE FOREVER
          </div>
          <h1 className="mb-5 font-display text-[clamp(38px,5.2vw,60px)] font-bold leading-[1.08] text-text">
            Train your brain.
            <br />
            Actually enjoy it.
          </h1>
          <p className="mb-8 max-w-[480px] text-[17px] leading-relaxed text-text-dim">
            Five fast, gamified games for math, memory, focus, patterns, and reaction time. Every
            game, free forever — upgrade only if you want streaks, daily quests, and deeper
            insights.
          </p>
          <div className="flex flex-wrap gap-3.5">
            <Link
              href="/signup"
              className="rounded-2xl bg-maths px-7 py-4 text-base font-bold text-[#241000] transition-transform hover:-translate-y-1"
            >
              Start training free
            </Link>
            <a
              href="#premium"
              className="rounded-2xl border-2 border-white/20 px-6.5 py-3.5 text-base font-bold text-text transition-colors hover:border-[#FFD76A]"
            >
              See Premium
            </a>
          </div>
        </div>
      </div>

      <div id="games" className="relative z-10 mx-auto max-w-[1280px] px-8 pb-24">
        <div className="mb-12 text-center">
          <div className="mb-3 text-xs font-bold tracking-wide text-memory">FREE FOREVER</div>
          <h2 className="mb-3 font-display text-4xl font-semibold text-text">
            All 5 games. Zero cost. No catch.
          </h2>
          <p className="mx-auto max-w-[520px] text-[15px] text-text-dim">
            No trial, no ad walls, no paywalled games — ever. Premium only adds extras on top.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {GAMES.map((game) => (
            <div key={game.id} className="flex flex-col items-start rounded-[18px] bg-surface p-5">
              <div
                className="mb-3.5 flex h-10 w-10 items-center justify-center rounded-xl text-lg font-extrabold text-[#1a1a1a]"
                style={{ background: game.colorVar }}
              >
                {game.glyph}
              </div>
              <div className="mb-1.5 font-display text-base font-semibold text-text">
                {game.category}
              </div>
              <div className="mb-4 text-[12.5px] leading-snug text-text-dim">{game.tagline}</div>
              <div
                className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[10.5px] font-bold"
                style={{ color: game.colorVar }}
              >
                Free forever
              </div>
            </div>
          ))}
        </div>
      </div>

      <div id="premium" className="relative z-10 mx-auto max-w-[1280px] px-8 pb-24">
        <div className="mb-12 text-center">
          <div className="mb-3 text-xs font-bold tracking-wide text-[#FFD76A]">
            BRAIN TRAINER PREMIUM
          </div>
          <h2 className="mb-3 font-display text-4xl font-semibold text-text">
            Unlock the tools that make progress stick.
          </h2>
          <p className="mx-auto max-w-[540px] text-[15px] text-text-dim">
            The games are free forever. These extras help you build a habit — and see how much
            you&apos;re improving.
          </p>
        </div>

        <div className="mb-5 grid grid-cols-1 gap-4.5 sm:grid-cols-2 lg:grid-cols-3">
          {PREMIUM_FEATURES.map((f) => (
            <div
              key={f.title}
              className="flex flex-col gap-3 rounded-[20px] border border-[#FFD76A]/15 bg-surface p-6 transition-transform hover:-translate-y-1"
            >
              <div className="flex items-center justify-between">
                <div className="h-8 w-8 rounded-[10px] opacity-85" style={{ background: f.colorVar }} />
                <div className="rounded-full bg-gradient-to-br from-premium-from to-premium-to px-2.5 py-1 text-[10px] font-bold text-[#3a1c00]">
                  PRO
                </div>
              </div>
              <div className="font-display text-base font-semibold text-text">{f.title}</div>
              <div className="text-[13px] leading-relaxed text-text-dim">{f.desc}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="relative z-10 mx-auto max-w-[1280px] px-8 pb-24">
        <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-surface to-surface-raised px-12 py-16 text-center">
          <h2 className="relative mb-3.5 font-display text-[34px] font-bold text-text">
            Ready to get sharper?
          </h2>
          <p className="relative mb-7 text-[15px] text-text-dim">
            Free forever. Thirty seconds to your first game.
          </p>
          <Link
            href="/signup"
            className="relative inline-block rounded-2xl bg-maths px-8 py-4 text-base font-bold text-[#241000] transition-transform hover:-translate-y-1"
          >
            Start training free
          </Link>
        </div>
      </div>

      <div className="mx-auto flex max-w-[1280px] items-center justify-between border-t border-white/[0.08] px-8 py-8">
        <Logo size={22} textClassName="text-base text-text-dim" />
        <div className="text-[13px] text-text-faint">© 2026 Brain Trainer. Five games, free forever.</div>
      </div>
    </div>
  );
}
