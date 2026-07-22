# Setup — things only you can do

Everything code-level is being built regardless of whether these exist yet. This is the
checklist for turning it into something that actually runs against real services.

## 1. Supabase (needed to run auth/DB locally at all)

1. Create a project at https://supabase.com/dashboard (free tier is fine for dev).
2. Project Settings -> API Keys: use the **API Keys** tab (publishable/secret), not the
   "Legacy API Keys" tab (anon/service_role — being retired). Copy the **Project URL**, the
   **publishable key** (`sb_publishable_...`), and the **secret key** (`sb_secret_...`, keep this
   server-side only, never in a `NEXT_PUBLIC_*` var — it has the same elevated access the old
   service_role key had).
3. Copy `.env.local.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY`
4. Run the SQL migrations against your project: either
   `supabase link --project-ref <ref> && supabase db push` (if you install the Supabase CLI), or
   paste each file in `supabase/migrations/` into the Supabase Dashboard's SQL Editor, in filename
   order.
5. **Google OAuth**: Supabase Dashboard -> Authentication -> Providers -> Google. You'll need a
   Google Cloud OAuth Client ID/Secret (console.cloud.google.com -> APIs & Services ->
   Credentials -> OAuth client ID -> Web application). Add the Supabase-provided callback URL
   (`https://<project-ref>.supabase.co/auth/v1/callback`) to the Google client's "Authorized
   redirect URIs", then paste the Google client ID/secret into the Supabase provider settings.
6. Auth -> URL Configuration: set Site URL to `http://localhost:3000` for dev (add your Vercel
   production URL later too).

## 2. Stripe (only needed starting at build step 5)

Not needed yet. When we get there: create a Product + Price (monthly and/or annual) in the
Stripe Dashboard, and set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, and the Price ID(s) as env vars. You said you'll create
the account and add these to Vercel/Supabase yourself — the code will just read
`process.env.*`.

## 3. Resend (only needed starting at build step 8)

Not needed yet. When we get there: create a Resend account + verified sending domain, set
`RESEND_API_KEY`.

## Running locally

```bash
npm install
npm run dev
```

Requires `.env.local` (see step 1) to do anything beyond render static/unauthenticated pages.
