# Recruiter showcase + deployment — design

Date: 2026-07-27

## Goal

Get BrainTrain live on a real domain and presentable to recruiters: a working deployment,
a portfolio-quality README, and a dedicated page that pitches the engineering work
specifically (not the product pitch the landing page already does).

## 1. Deployment

- Host: Vercel (free tier), connecting the existing GitHub repo
  (`github.com/vukhanh732/BrainTrain`). Native Next.js support, no config needed for
  server actions / `src/proxy.ts`.
- Env vars: copy the Supabase values from `.env.local` into Vercel's project env vars
  (publishable key, secret key, project URL — see `.env.local.example` for the full list).
- Domain: user already owns `braintrain.space` (GoDaddy). Add it as a custom domain in
  Vercel's dashboard, then point GoDaddy's DNS at Vercel per Vercel's instructions
  (A/CNAME records Vercel provides once the domain is added).
- No code changes required for deployment itself.

## 2. README overhaul

Rewrite `README.md` into a portfolio-quality doc:
- Hero section: what it is, live demo link (`braintrain.space`), screenshot/GIF.
- Tech badges: Next.js 16, TypeScript, Tailwind v4, Supabase, Vitest.
- Feature list (tightened from the current status log).
- "Technical highlights" section — the things actually worth a recruiter's attention:
  - Brain Elo: LoL-style tiers + divisions, stakes multiplier by difficulty, replayable
    from `game_sessions` with no dedicated history table.
  - Adaptive difficulty (`nextDifficultyLevel`) and per-game customization.
  - Insights engine: hand-built inline SVG charts (no charting library dependency).
  - Verification approach: unit tests (Vitest, pure logic) + real end-to-end smoke
    tests against a live Supabase project for every game, not just unit coverage.
- Keep existing setup/testing instructions, moved below the fold.
- Screenshots embedded from a new `docs/screenshots/` (or `public/`) directory.

## 3. `/showcase` route

New page, `src/app/showcase/page.tsx` (outside the `(app)` auth group — no login
required, outside `(auth)` too since it's not part of the auth flow):
- Not linked from any nav or footer. Reachable only via direct URL
  (`braintrain.space/showcase`).
- `noindex` meta (via Next's `robots` metadata field) so it's excluded from search
  engines and any sitemap — unlisted, not access-controlled. Decision: a hidden
  subdomain was considered and rejected — TLS certs for subdomains are logged publicly
  in Certificate Transparency logs regardless of DNS visibility, so a subdomain doesn't
  actually hide anything; a plain unlisted route with `noindex` achieves the same
  practical goal (recruiters with the link can see it, search engines/casual browsers
  won't) with no extra DNS/hosting complexity.
- Content: same "technical highlights" list as the README, expanded slightly (3-4
  concrete engineering decisions), plus a link back to the GitHub repo for depth.
  Built to be skimmed in ~60 seconds.

## 4. Screenshots

- Use Playwright against the local dev server to capture: dashboard (with real play
  history), a game mid-round, the Insights page, and the Leaderboard.
- Requires a logged-in session with some game history. The existing Supabase Admin API
  (`createUser`) is broken on this project (JWT signing-key migration issue, logged in
  `docs/OPEN_QUESTIONS.md`), so a throwaway account will be created through the real
  sign-up form instead, with credentials supplied by the user for this purpose only.
- Screenshots saved to `docs/screenshots/` and referenced from both the README and the
  `/showcase` page.

## Out of scope

- No changes to game logic, scoring, or existing app routes beyond adding `/showcase`.
- No access gate (password, etc.) on `/showcase` — unlisted-only, per the discussion above.
- No CI/CD pipeline changes beyond what Vercel's GitHub integration sets up automatically.
