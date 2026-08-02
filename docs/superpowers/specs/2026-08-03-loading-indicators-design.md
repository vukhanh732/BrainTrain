# Loading indicators

## Problem

No loading UI exists anywhere in the app: no `loading.tsx` files, no spinner component. Forms show pending state via text-only swaps (e.g. "Please wait…"), and all 5 games already overlay "Saving…" while posting results to Supabase, but none of it has a visual icon. Route navigations that fetch data server-side (dashboard, insights, leaderboard, settings, game pages) show a blank wait with nothing.

## Scope

1. A shared `Spinner` component.
2. Route-level `loading.tsx` for every segment that does a real server-side data fetch.
3. A spinner icon added to the existing "Saving…" overlay in all 5 games.
4. A spinner icon added to the existing pending-state text in all forms using `useActionState`.
5. `leaderboard-optin-form.tsx` gains pending state (it currently has none) so it can show a spinner too.

Out of scope: content-shaped skeletons (plain spinner was chosen over per-page skeletons), and restructuring `(app)/layout.tsx`'s own auth check to be Suspense-covered (see limitation below).

## Design

### 1. `Spinner` component — `src/components/spinner.tsx`

A ring spinner built from Tailwind's `animate-spin` utility plus a `border-t-current` trick, using `currentColor` so it inherits whatever text color surrounds it (button text color, or an explicit `text-*` class passed by the caller). Single `size` prop (pixels) and an optional `className` for color/margin. No color prop — callers control color via `className`/ambient text color, keeping the API minimal.

```tsx
export function Spinner({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 animate-spin rounded-full border-2 border-current/25 border-t-current ${className}`}
      style={{ width: size, height: size }}
    />
  );
}
```

`aria-hidden` because every usage site already has adjacent text ("Saving…", "Please wait…") or a page-level `role="status"` wrapper carrying the accessible name.

### 2. Route-level loading states

One `loading.tsx` per route segment, each rendering:

```tsx
import { Spinner } from "@/components/spinner";

export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex min-h-[60vh] items-center justify-center">
      <Spinner size={32} className="text-text-dim" />
    </div>
  );
}
```

Added to: `(app)/dashboard/`, `(app)/insights/`, `(app)/leaderboard/`, `(app)/settings/`, `(app)/games/quick-fire/`, `(app)/games/go-no-go/`, `(app)/games/matrix-puzzle/`, `(app)/games/recall-sprint/`, `(app)/games/stroop-test/`, `username/`, `(auth)/update-password/`.

Not added to `login/`, `signup/`, `reset-password/`, `showcase/` — these render instantly (no real network fetch, or only an inert `searchParams` await).

**Known limitation:** `(app)/layout.tsx` performs its own `auth.getUser()` + profile fetch before rendering `{children}`, outside any Suspense boundary a per-route `loading.tsx` creates. Navigation into any `(app)` route still blocks briefly on that shared check; these loading states cover each page's *own* additional fetching (stats, streaks, insights rows, leaderboard entries), which is often the larger cost, but do not make the very first paint instant. Fixing that fully would mean restructuring the layout's auth check — a separate, larger change, not attempted here.

### 3. Game "Saving…" overlays

All 5 games (`quick-fire-game.tsx`, `go-no-go-game.tsx`, `matrix-puzzle-game.tsx`, `recall-sprint-game.tsx`, `stroop-test-game.tsx`) already have:

```tsx
{submitting && phase === "play" && (
  <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-sm text-text">
    Saving…
  </div>
)}
```

Add `<Spinner size={16} className="mr-2" />` before the text in each (recall-sprint's condition is `submitting && subPhase === "recall"`, otherwise identical).

### 4. Form pending buttons

`auth-form.tsx`, `reset-password-form.tsx`, `update-password-form.tsx`, `settings-form.tsx`, `username-form.tsx` all follow:

```tsx
{pending ? "Please wait…" : "Log in"}
```

Change to render the spinner inline alongside the existing label, e.g.:

```tsx
{pending ? (
  <span className="inline-flex items-center justify-center gap-2">
    <Spinner size={16} />
    Please wait…
  </span>
) : (
  "Log in"
)}
```

(exact pending label text unchanged per file — only wrapping it with the spinner when `pending`.)

### 5. `leaderboard-optin-form.tsx`

Currently a plain server-action form (`<form action={optInToLeaderboard}>`) with no pending state. Add a `"use client"` submit button subcomponent using `useFormStatus` (kept inside the same file) so it can read `pending` from the form and show the spinner + disable itself, without needing to convert the whole form or the server action itself.

## Testing

- `npm run lint` / `npx tsc --noEmit` (project's existing type-check path) to confirm no type errors.
- Manual check via dev server: trigger a game round to see the Saving overlay spinner, submit a form to see the button spinner, and navigate to a data-fetching route to see the route-level spinner (throttle network if needed since fetches are fast locally).
