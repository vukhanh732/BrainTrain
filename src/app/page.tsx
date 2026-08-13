import Link from "next/link";
import { redirect } from "next/navigation";
import { GAMES } from "@/lib/games";
import { createClient } from "@/lib/supabase/server";
import { AmbientBackground } from "@/components/ambient-background";
import { Logo } from "@/components/logo-mark";
import { CoffeeLink } from "@/components/coffee-link";

const LANDING_BLOBS = [
  { colorVar: "var(--color-maths)", sizeClass: "h-85 w-85", positionClass: "-right-15 -top-20", opacityClass: "opacity-20", durationS: 17 },
  { colorVar: "var(--color-memory)", sizeClass: "h-30 w-30", positionClass: "-bottom-10 right-50", opacityClass: "opacity-15", durationS: 13, delayS: 4 },
  { colorVar: "var(--color-reaction)", sizeClass: "h-40 w-40", positionClass: "left-10 top-1/2", opacityClass: "opacity-10", durationS: 22, delayS: 8 },
];

const HIGHLIGHTS = [
  {
    title: "Brain Elo",
    desc: "A real, persistent rank that grinds like ranked play — the higher you climb, the harder it is to gain.",
    colorVar: "var(--color-maths)",
  },
  {
    title: "Streaks & freezes",
    desc: "Build a daily habit with a streak that forgives one missed day.",
    colorVar: "var(--color-memory)",
  },
  {
    title: "Detailed insights",
    desc: "Per-game trends, your strongest and weakest categories, and concrete suggestions on what to train next.",
    colorVar: "var(--color-focus)",
  },
  {
    title: "Global leaderboard",
    desc: "See where you rank against everyone else training, opt-in any time.",
    colorVar: "var(--color-pattern)",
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
          <a href="#highlights" className="text-sm font-semibold text-text-dim transition-colors hover:text-text">
            Features
          </a>
          <CoffeeLink />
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
            <span className="h-1.5 w-1.5 rounded-full bg-memory" />FREE FOREVER · NO CATCH
          </div>
          <h1 className="mb-5 font-display text-[clamp(38px,5.2vw,60px)] font-bold leading-[1.08] text-text">
            Train your brain.
            <br />
            Actually enjoy it.
          </h1>
          <p className="mb-8 max-w-[480px] text-[17px] leading-relaxed text-text-dim">
            Fast, gamified games for maths, memory, focus, patterns, reaction time, and typing. Every
            game, every feature, free forever — no trial, no paywall, no catch.
          </p>
          <div className="flex flex-wrap gap-3.5">
            <Link
              href="/signup"
              className="rounded-2xl bg-maths px-7 py-4 text-base font-bold text-[#241000] transition-transform hover:-translate-y-1"
            >
              Start training free
            </Link>
            <a
              href="#highlights"
              className="rounded-2xl border-2 border-white/20 px-6.5 py-3.5 text-base font-bold text-text transition-colors hover:border-white/40"
            >
              See what&apos;s included
            </a>
          </div>
        </div>
      </div>

      <div id="games" className="relative z-10 mx-auto max-w-[1280px] px-8 pb-24">
        <div className="mb-12 text-center">
          <div className="mb-3 text-xs font-bold tracking-wide text-memory">FREE FOREVER</div>
          <h2 className="mb-3 font-display text-4xl font-semibold text-text">
            All games. Zero cost. No catch.
          </h2>
          <p className="mx-auto max-w-[520px] text-[15px] text-text-dim">
            No trial, no ad walls, no paywalled games — ever. Nothing to unlock.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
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

      <div id="highlights" className="relative z-10 mx-auto max-w-[1280px] px-8 pb-24">
        <div className="mb-12 text-center">
          <div className="mb-3 text-xs font-bold tracking-wide text-memory">
            ALL INCLUDED
          </div>
          <h2 className="mb-3 font-display text-4xl font-semibold text-text">
            The tools that make progress stick.
          </h2>
          <p className="mx-auto max-w-[540px] text-[15px] text-text-dim">
            No upgrade required — every one of these ships free with your account.
          </p>
        </div>

        <div className="mb-5 grid grid-cols-1 gap-4.5 sm:grid-cols-2 lg:grid-cols-4">
          {HIGHLIGHTS.map((f) => (
            <div
              key={f.title}
              className="flex flex-col gap-3 rounded-[20px] border border-white/[0.08] bg-surface p-6 transition-transform hover:-translate-y-1"
            >
              <div className="h-8 w-8 rounded-[10px] opacity-85" style={{ background: f.colorVar }} />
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

      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] px-8 py-8">
        <Logo size={22} textClassName="text-base text-text-dim" />
        <div className="flex items-center gap-4">
          <div className="text-[13px] text-text-faint">© 2026 Brain Trainer. Free forever, no catch.</div>
          <CoffeeLink />
        </div>
      </div>
    </div>
  );
}
