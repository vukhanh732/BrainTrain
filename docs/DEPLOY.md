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

   Caution: `SUPABASE_SECRET_KEY` is a service-role key that bypasses Row Level Security.
   Setting it for "Preview" deployments means it's reachable from preview-deploy URLs
   (which can be guessable or shared inadvertently) — only set it for Preview if you
   understand that tradeoff. Production is required; Preview is optional.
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
- Visit `https://braintrain.space/showcase` — confirm it loads and, via view-source,
  confirm the page's robots meta tag contains `noindex, nofollow`.
