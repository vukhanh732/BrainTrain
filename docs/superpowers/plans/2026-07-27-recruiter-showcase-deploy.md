# Recruiter Showcase + Deploy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Get BrainTrain live at `braintrain.space` on Vercel, with a portfolio-quality README and an unlisted `/showcase` page that pitches the engineering work to recruiters.

**Architecture:** No changes to app logic. One new static page (`/showcase`), a rewritten `README.md`, a small committed Playwright script to generate real screenshots from a live session, and a deployment runbook (`docs/DEPLOY.md`) for the manual Vercel/GoDaddy steps only the account owner can perform.

**Tech Stack:** Next.js 16 App Router (existing), Tailwind v4 (existing), Playwright (new devDependency, screenshot capture only).

## Global Constraints

- Domain: `braintrain.space`, already purchased on GoDaddy — do not suggest a different name or registrar.
- Host: Vercel, connecting the existing GitHub repo `github.com/vukhanh732/BrainTrain` — user already has a Vercel account.
- `/showcase` must NOT appear in any nav/footer link and must set `robots: { index: false, follow: false }` — unlisted, not access-gated (see design spec for why a hidden subdomain was rejected).
- No new runtime dependencies. `playwright` is a `devDependency` only, used solely by `scripts/capture-screenshots.mjs` — never imported from app code.
- Match existing visual conventions: `AmbientBackground`, `Logo` (`src/components/logo-mark.tsx`), and the CSS color vars in `src/app/globals.css` (`--color-maths`, `--color-memory`, `--color-focus`, `--color-pattern`, `--color-reaction`). Do not introduce new colors.
- Screenshots live in `docs/screenshots/` and are committed to the repo (GitHub renders README images from the repo itself, not external hosting).

---

### Task 1: Deployment runbook (`docs/DEPLOY.md`)

**Files:**
- Create: `docs/DEPLOY.md`
- Modify: `README.md:1-20` (add one line pointing to it — full rewrite happens in Task 4, this is just a forward reference so the doc isn't orphaned in the meantime)

**Interfaces:**
- Consumes: env var names from `.env.local.example` (read the file, copy names verbatim — do not invent new ones).
- Produces: nothing consumed by later tasks; this is a standalone instructional doc for the human user to execute in the Vercel/GoDaddy dashboards (cannot be automated — no CLI access to either from this environment).

- [ ] **Step 1: Read `.env.local.example` to get the exact env var names**

Run: `cat .env.local.example`

Confirm the variable names (should include `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, and `NEXT_PUBLIC_BUY_ME_A_COFFEE_URL` — use whatever the file actually contains, verbatim).

- [ ] **Step 2: Write `docs/DEPLOY.md`**

```markdown
# Deploying BrainTrain

## 1. Vercel project

1. Go to https://vercel.com/new and import `vukhanh732/BrainTrain` from GitHub.
2. Framework preset: Vercel auto-detects Next.js — leave build/output settings default.
3. Before the first deploy, add environment variables (Project Settings → Environment
   Variables), copying the values from your local `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY`
   - `NEXT_PUBLIC_BUY_ME_A_COFFEE_URL` (optional — omit to hide the coffee link)
   Set all for "Production", "Preview", and "Development" environments.
4. Click Deploy. First build takes ~2-3 minutes.

## 2. Custom domain (braintrain.space, registered on GoDaddy)

1. In the Vercel project, go to Settings → Domains → Add, enter `braintrain.space`.
2. Vercel shows the DNS records it needs (typically an `A` record for the apex domain
   pointing at `76.76.21.21`, and a `CNAME` for `www` pointing at
   `cname.vercel-dns.com` — use whatever Vercel's dashboard actually displays, it can
   change).
3. In GoDaddy: DNS Management for `braintrain.space` → edit/add those exact records.
   Remove any conflicting default GoDaddy "parked domain" A/CNAME records first.
4. Back in Vercel, wait for the domain status to flip to "Valid Configuration"
   (DNS propagation is usually minutes, can take up to ~24h).
5. Vercel auto-provisions HTTPS via Let's Encrypt once DNS validates — no action needed.

## 3. Supabase auth callback URL

The password reset / OAuth callback flow (`src/app/auth/callback/route.ts`) redirects
using the request's own origin, so no code change is needed — but Supabase must allow
the new domain:

1. Supabase Dashboard → Authentication → URL Configuration.
2. Add `https://braintrain.space` to "Site URL" (or "Redirect URLs" allow-list,
   depending on which the dashboard shows) alongside the existing localhost entry.
3. If Google OAuth is configured, also add `https://braintrain.space/auth/callback`
   to the Google Cloud Console's authorized redirect URIs.

## 4. Verify

- Visit `https://braintrain.space` — landing page loads.
- Sign up / log in with a real account — confirm the whole auth round trip works on
  the live domain, not just localhost.
- Play one game, confirm the dashboard updates.
```

- [ ] **Step 3: Add a forward reference from the README**

In `README.md`, find the `## Setup` bullet line (the one mentioning `docs/SETUP.md`) and add a sibling bullet immediately after it:

```markdown
- **Deploying**: see `docs/DEPLOY.md` for the Vercel + custom domain steps.
```

- [ ] **Step 4: Commit**

```bash
git add docs/DEPLOY.md README.md
git commit -m "Add Vercel + braintrain.space deployment runbook"
```

---

### Task 2: `/showcase` page

**Files:**
- Create: `src/app/showcase/page.tsx`

**Interfaces:**
- Consumes: `GAMES` from `src/lib/games.ts` (`GameDef[]`, fields `id`, `name`, `category`, `tagline`, `colorVar`, `glyph`, `route`), `AmbientBackground`/`AmbientBlob` from `src/components/ambient-background.tsx`, `Logo` from `src/components/logo-mark.tsx`.
- Produces: route `/showcase`, reachable only via direct URL (no nav link anywhere). Referenced by Task 4's README (`docs/superpowers/plans` cross-reference: the README's live-demo section links to `/showcase`).

- [ ] **Step 1: Create the page**

```tsx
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
      "A League-of-Legends-style ranked system (10 tiers, 4 divisions each) with a real " +
      "stakes multiplier — gains shrink and losses grow the higher your current tier, so a " +
      "flawless easy-difficulty round can't out-earn a solid hard-difficulty one. Fully " +
      "reconstructable by replaying every game_sessions row chronologically from elo=0 — " +
      "no dedicated history table needed.",
  },
  {
    title: "Adaptive difficulty",
    colorVar: "var(--color-memory)",
    desc:
      "Cross-session difficulty ramps from accuracy thresholds, layered under an in-round " +
      "streak-based pace mechanic in Quick Fire (speeds up on 3-correct-in-a-row, eases off " +
      "on 2-wrong-in-a-row) — two independent difficulty systems, one persistent and one " +
      "momentary, that don't interfere with each other.",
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
```

- [ ] **Step 2: Typecheck and lint**

Run: `npx tsc --noEmit`
Expected: no errors.

Run: `npx eslint src/app/showcase/page.tsx`
Expected: no errors.

- [ ] **Step 3: Start the dev server and verify the route**

Run: `npm run dev &` (or restart if already running — this project's dev server on `/mnt/d` doesn't reliably hot-reload new route files, a fresh restart is safest), then:

```bash
curl -s http://127.0.0.1:3000/showcase | grep -o 'name="robots" content="noindex, nofollow"'
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/showcase
```

Expected: the `robots` meta tag string is found, and the status code is `200`.

Also grep the nav/footer files to confirm no link to `/showcase` was accidentally added:

```bash
grep -rn "showcase" src/app/page.tsx "src/app/(app)/layout.tsx"
```

Expected: no matches (empty output).

- [ ] **Step 4: Commit**

```bash
git add src/app/showcase/page.tsx
git commit -m "Add unlisted /showcase page for recruiter-facing engineering overview"
```

---

### Task 3: Screenshot capture

**Files:**
- Create: `scripts/capture-screenshots.mjs`
- Create (output, generated by running the script): `docs/screenshots/dashboard.png`, `docs/screenshots/game-play.png`, `docs/screenshots/insights.png`, `docs/screenshots/leaderboard.png`, `docs/screenshots/landing.png`
- Modify: `package.json` (add `playwright` devDependency)

**Interfaces:**
- Consumes: a throwaway Supabase account's email/password, provided by the user at run time via `SCREENSHOT_EMAIL` / `SCREENSHOT_PASSWORD` env vars (never hardcoded, never committed). The account must already exist and be pre-confirmed — created via the Supabase Dashboard's Authentication → Users → Add User (the method already confirmed to work on this project; the public sign-up form requires email confirmation and would block automation).
- Produces: 5 PNG files in `docs/screenshots/`, consumed by Task 4's README image references.

- [ ] **Step 1: Ask the user for a throwaway test account**

Before writing any code, tell the user:

> "I need a throwaway login to capture real screenshots. Please create one via your Supabase Dashboard → Authentication → Users → Add User (same method you used before — mark it pre-confirmed), and give me the email/password. I'll only use it to log in and play one quick round for the screenshots; delete the account afterward if you want."

Wait for the credentials before proceeding to Step 2.

- [ ] **Step 2: Add `playwright` as a devDependency**

Run: `npm install -D playwright`

Chromium is already cached on this machine (`~/.cache/ms-playwright`), so `npx playwright install chromium` should be a no-op verification rather than a fresh download — run it anyway to be sure:

Run: `npx playwright install chromium`
Expected: either downloads or reports the browser is already installed. No error.

- [ ] **Step 3: Write the capture script**

```js
// scripts/capture-screenshots.mjs
// One-off tool: logs into a throwaway test account and captures real app screenshots for
// the README / /showcase page. Run with SCREENSHOT_EMAIL and SCREENSHOT_PASSWORD set,
// against a `npm run dev` server already running on port 3000.
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const BASE_URL = "http://127.0.0.1:3000";
const OUT_DIR = "docs/screenshots";
const EMAIL = process.env.SCREENSHOT_EMAIL;
const PASSWORD = process.env.SCREENSHOT_PASSWORD;

if (!EMAIL || !PASSWORD) {
  console.error("Set SCREENSHOT_EMAIL and SCREENSHOT_PASSWORD env vars first.");
  process.exit(1);
}

await mkdir(OUT_DIR, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

// 1. Landing page (logged out)
await page.goto(BASE_URL + "/");
await page.screenshot({ path: `${OUT_DIR}/landing.png` });

// 2. Log in
await page.goto(BASE_URL + "/login");
await page.fill('input[name="email"]', EMAIL);
await page.fill('input[name="password"]', PASSWORD);
await page.click('button:has-text("Log in")');
await page.waitForURL(/\/(username|dashboard)/, { timeout: 15000 });

// 3. Set a username if this is the account's first login
if (page.url().includes("/username")) {
  await page.fill('input[name="username"]', `showcase_${Date.now().toString(36)}`);
  await page.click('button:has-text("Continue")');
  await page.waitForURL(/\/dashboard/, { timeout: 15000 });
}

// 4. Play one full Go/No-Go round (shortest 20s option) to generate real session data
await page.goto(BASE_URL + "/games/go-no-go");
await page.click('button:has-text("20s")');
await page.click('button:has-text("Start")');

// GameShell also renders a small quit button during play, so target the tap button
// specifically by the "Last: ..." reaction-time label it always renders, unlike the quit button.
const tapButton = page.locator("button", { hasText: "Last:" });
const roundEnd = Date.now() + 20_000;
let midRoundShot = false;
while (Date.now() < roundEnd) {
  const tapNow = page.locator("text=TAP NOW");
  if (await tapNow.isVisible().catch(() => false)) {
    if (!midRoundShot) {
      await page.screenshot({ path: `${OUT_DIR}/game-play.png` });
      midRoundShot = true;
    }
    await tapButton.click({ force: true }).catch(() => {});
  }
  await page.waitForTimeout(120);
}
await page.waitForSelector('text=Round complete, text=New personal best!', { timeout: 10000 }).catch(() => {});
await page.waitForTimeout(1000); // let the "Saving…" overlay clear

// 5. Dashboard (now has real play history)
await page.goto(BASE_URL + "/dashboard");
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT_DIR}/dashboard.png` });

// 6. Insights
await page.goto(BASE_URL + "/insights");
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT_DIR}/insights.png` });

// 7. Leaderboard (opt in first for a nicer screenshot showing this account's own row)
await page.goto(BASE_URL + "/leaderboard");
const joinButton = page.locator('button:has-text("Join leaderboard")');
if (await joinButton.isVisible().catch(() => false)) {
  await joinButton.click();
  await page.waitForTimeout(500);
}
await page.screenshot({ path: `${OUT_DIR}/leaderboard.png` });

await browser.close();
console.log(`Done. Screenshots written to ${OUT_DIR}/`);
```

- [ ] **Step 4: Run it**

Make sure `npm run dev` is running on port 3000 first, then:

```bash
SCREENSHOT_EMAIL="<the email the user gave you>" SCREENSHOT_PASSWORD="<the password the user gave you>" node scripts/capture-screenshots.mjs
```

Expected output: `Done. Screenshots written to docs/screenshots/`, and 5 files present:

```bash
ls -la docs/screenshots/
```

Expected: `landing.png`, `game-play.png`, `dashboard.png`, `insights.png`, `leaderboard.png` all present and non-zero size.

- [ ] **Step 5: Visually confirm the screenshots**

Read each of the 5 PNG files with the Read tool and eyeball them — confirm the dashboard shows a played game (not the empty state), the game-play screenshot shows the green "TAP NOW" circle mid-round, and insights/leaderboard aren't showing error states. If the dashboard looks empty (the round finished too fast to save before the screenshot), re-run Step 4 — the script is idempotent.

- [ ] **Step 6: Commit**

```bash
git add scripts/capture-screenshots.mjs docs/screenshots/ package.json package-lock.json
git commit -m "Add screenshot capture script and real app screenshots for README/showcase"
```

---

### Task 4: README overhaul

**Files:**
- Modify: `README.md` (full rewrite)

**Interfaces:**
- Consumes: `docs/screenshots/*.png` from Task 3, `/showcase` route from Task 2, `docs/DEPLOY.md` reference from Task 1.
- Produces: nothing (terminal task).

- [ ] **Step 1: Rewrite `README.md`**

```markdown
# Brain Trainer

**[Live demo](https://braintrain.space)** · **[Engineering showcase](https://braintrain.space/showcase)**

![Dashboard](docs/screenshots/dashboard.png)

Gamified brain-training web app, free forever: 5 games (math, memory, focus, pattern
recognition, reaction), a persistent Elo ranking system, streaks, per-game customization,
detailed insights, and a global/per-game leaderboard. No paid tier — an optional Buy Me a
Coffee link is the only monetization.

`Next.js 16` `TypeScript` `Tailwind CSS v4` `Supabase` `Vitest`

## What's here

- **5 fully built games** — Mental Maths, Memory, Focus, Pattern Recognition, Reaction —
  each with its own adaptive-difficulty tiers, per-game customization, and a results screen.
- **Brain Elo** — a League-of-Legends-style ranked system (10 tiers × 4 divisions) with a
  real stakes multiplier: gains shrink and losses grow the higher your tier, reconstructed
  by replaying session history rather than stored as a separate ledger.
- **Streaks** with a weekly-refill freeze, so one missed day doesn't reset your progress.
- **Insights** — per-game trend charts, time-of-day performance breakdowns, and ranked
  improvement suggestions, computed from session data via pure, unit-tested functions.
- **Global leaderboard**, opt-in.

| Game in progress | Insights | Leaderboard |
| --- | --- | --- |
| ![Game](docs/screenshots/game-play.png) | ![Insights](docs/screenshots/insights.png) | ![Leaderboard](docs/screenshots/leaderboard.png) |

## Technical highlights

- **Brain Elo** (`src/lib/elo.ts`): tier/division math plus a difficulty-stakes multiplier
  (`eloDeltaForSession`), fully unit-tested, no dedicated Elo-history table — it's replayed
  chronologically from `game_sessions` whenever needed (see `replayEloHistory` in
  `src/lib/insights.ts`).
- **Insights charts are hand-built inline SVG** (`src/components/insights-charts.tsx`) —
  no charting library dependency for a line chart, sparkline, and bar chart.
- **Verification approach**: Vitest covers every pure-logic module (scoring, difficulty
  ramp, streak date math, Elo, insights, and each game's problem/sequence/puzzle
  generators). Beyond unit tests, all 5 games were verified end-to-end via headless-browser
  smoke tests against a real Supabase project, with results confirmed directly against the
  database afterward — not mocked.
- **Adaptive difficulty** operates on two independent layers: a cross-session ramp based on
  session accuracy (`nextDifficultyLevel`), and — in Quick Fire specifically — an in-round
  streak-based pace mechanic that speeds up or eases off mid-round.

- **Stack**: Next.js 16 (App Router, TypeScript), Tailwind CSS v4, Supabase (Auth +
  Postgres). Charts are hand-built inline SVG, no charting library dependency.
- **Design source**: `design/` — mockups exported as `.dc.html`, not runnable code. The
  palette, fonts, and component shapes in `src/app/globals.css` and the UI components are
  derived from `design/Brain Trainer - Design System.dc.html`.

## Running locally

```bash
npm install
cp .env.local.example .env.local   # fill in Supabase values, see docs/SETUP.md
npm run dev
```

- **Setup**: see `docs/SETUP.md` for what you need to create (Supabase project, Google
  OAuth client) before this runs against real data.
- **Deploying**: see `docs/DEPLOY.md` for the Vercel + custom domain steps.
- **Open questions / assumptions log**: `docs/OPEN_QUESTIONS.md` — every product/technical
  decision made without a direct answer from the project owner, so nothing was silently
  guessed and forgotten.

## Database

SQL migrations live in `supabase/migrations/`, applied in filename order. Either
`supabase link && supabase db push` (Supabase CLI) or paste each file into the Dashboard's
SQL Editor.

## Testing

`npm test` runs Vitest against the pure logic (Brain Score normalization, adaptive
difficulty, streak date math, Elo, insights, and each game's problem/sequence/trial/puzzle
generators). The gameplay → save → dashboard round trip has been verified end-to-end
against a real Supabase project for all 5 games via headless-browser smoke tests — see
`docs/OPEN_QUESTIONS.md` for exactly what was checked.

## Status

All 9 planned build steps are complete:

1. ✅ Project scaffold + Supabase auth + protected routes
2. ✅ Database schema + Go/No-Go working end-to-end
3. ✅ All 5 games, verified end-to-end against a real Supabase project
4. ✅ Leaderboard (global rank, dashboard preview, full page, opt-in)
5. ✅ Free-forever pivot — every feature unlocked for every account
6. ✅ Per-game customization (round length/lives/pace)
7. ✅ Streaks (current/longest, weekly-refill freeze)
8. ✅ Insights engine (per-game + overall stats, Elo-over-time, suggestions)
9. ✅ Final polish + deployment
```

- [ ] **Step 2: Verify every referenced file actually exists**

```bash
for f in dashboard game-play insights leaderboard; do test -f "docs/screenshots/$f.png" && echo "OK: $f" || echo "MISSING: $f"; done
test -f docs/DEPLOY.md && echo "OK: DEPLOY.md" || echo "MISSING: DEPLOY.md"
```

Expected: every line prints `OK:` — if anything prints `MISSING`, fix the reference or the missing file before continuing.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "Rewrite README as a portfolio-quality doc with real screenshots and technical highlights"
```
