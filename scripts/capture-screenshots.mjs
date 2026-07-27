// scripts/capture-screenshots.mjs
// One-off tool: logs into a throwaway test account and captures real app screenshots for
// the README / /showcase page. Run with SCREENSHOT_EMAIL and SCREENSHOT_PASSWORD set,
// against a production build (`next build && next start`) already running at BASE_URL below —
// not `next dev`: dev's HMR websocket reload breaks in-progress game state (a proxy.ts matcher
// gap), which corrupts the mid-round/dashboard captures below.
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const BASE_URL = process.env.SCREENSHOT_BASE_URL || "http://127.0.0.1:3100";
const OUT_DIR = "public/screenshots";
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
let roundEnd = Date.now() + 20_000;
let midRoundShot = false;
let sawTapNow = false;
while (Date.now() < roundEnd) {
  const tapNow = page.locator("text=TAP NOW");
  if (await tapNow.isVisible().catch(() => false)) {
    sawTapNow = true;
    if (!midRoundShot) {
      // The stimulus circle has a CSS `transition-all` (~150ms) from transparent to green, so
      // grabbing the screenshot the instant the text appears can catch it mid-fade. A short
      // wait lets the color settle before capturing; the response window (>=800ms) has room.
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${OUT_DIR}/game-play.png` });
      midRoundShot = true;
    }
    await tapButton.click({ force: true }).catch(() => {});
  }
  await page.waitForTimeout(120);
}

// Deviation from brief: headless timing can miss every "TAP NOW" flash within the 20s window
// (e.g. if the round hasn't produced one yet by the time we stop polling). If we never saw one,
// extend the poll loop up to two more short windows rather than falling through to a results
// screen with an empty/incomplete mid-round screenshot.
let extraAttempts = 0;
while (!midRoundShot && extraAttempts < 2) {
  extraAttempts++;
  roundEnd = Date.now() + 5_000;
  while (Date.now() < roundEnd) {
    const tapNow = page.locator("text=TAP NOW");
    if (await tapNow.isVisible().catch(() => false)) {
      sawTapNow = true;
      if (!midRoundShot) {
        await page.waitForTimeout(200);
        await page.screenshot({ path: `${OUT_DIR}/game-play.png` });
        midRoundShot = true;
      }
      await tapButton.click({ force: true }).catch(() => {});
    }
    await page.waitForTimeout(120);
  }
}
if (!sawTapNow) {
  console.warn("Warning: never observed a TAP NOW stimulus during the round.");
}

await page.waitForSelector('text=Round complete, text=New personal best!', { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(1000); // let the "Saving…" overlay clear

// 4b. Play one Quick Fire round (shortest 30s option) so the dashboard/insights show a second
// game category with real data instead of "Not played yet". The problem is plain text
// (`${a} ${op} ${b}`, mixed mode never uses the "²" squares glyph) inside the one div sized
// text-[64px], so it's read directly and solved for real instead of guessed — typing the
// correct digits auto-submits (see press() in quick-fire-game.tsx), no need to click "✓".
await page.goto(BASE_URL + "/games/quick-fire");
await page.click('button:has-text("30s")');
await page.click('button:has-text("Start")');

const quickFireEnd = Date.now() + 30_000;
while (Date.now() < quickFireEnd) {
  const done =
    (await page.locator("text=Round complete").isVisible().catch(() => false)) ||
    (await page.locator("text=New personal best!").isVisible().catch(() => false));
  if (done) break;

  const problemText = await page
    .evaluate(() => document.querySelector('div[class*="64px"]')?.textContent ?? "")
    .catch(() => "");
  const match = problemText.match(/^(\d+)\s*([+\-×÷])\s*(\d+)$/);
  if (match) {
    const [, aStr, op, bStr] = match;
    const a = Number(aStr);
    const b = Number(bStr);
    const answer = op === "+" ? a + b : op === "-" ? a - b : op === "×" ? a * b : a / b;
    for (const digit of String(answer)) {
      await page.click(`button:has-text("${digit}")`, { timeout: 1000 }).catch(() => {});
      await page.waitForTimeout(60);
    }
  }
  await page.waitForTimeout(150);
}
await page.waitForSelector('text=Round complete, text=New personal best!', { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(1000);

// 4c. Play one Matrix Puzzle round (shortest 30s option) for a third game category. Unlike Quick
// Fire, the correct choice isn't derivable from the DOM before picking (it's only revealed by a
// border highlight after you've already answered), so this just clicks the first available
// choice each time — real session data with whatever accuracy that produces, good enough for a
// populated dashboard/insights screenshot per the brief (doesn't need to be a good score).
//
// IMPORTANT: don't use a bare `page.locator("button").first()` here. The (app) layout's persistent
// nav bar (Dashboard/Insights/Settings/Sign out) and GameShell's quit "✕" button both render
// *before* the puzzle's own choice buttons in DOM order, so `.first()` actually hits the nav —
// worst case, "Sign out" — and kills the whole session (this was caught by hand: it silently
// logged the account out mid-run and every later screenshot in this script came out showing the
// login page instead of dashboard/insights/leaderboard). `w-17` is a Tailwind class unique to
// the choice buttons in matrix-puzzle-game.tsx, so scope to that instead.
await page.goto(BASE_URL + "/games/matrix-puzzle");
await page.click('button:has-text("30s")');
await page.click('button:has-text("Start")');

const matrixEnd = Date.now() + 25_000;
while (Date.now() < matrixEnd) {
  const done =
    (await page.locator("text=Round complete").isVisible().catch(() => false)) ||
    (await page.locator("text=New personal best!").isVisible().catch(() => false));
  if (done) break;
  await page.locator("button.w-17").first().click({ force: true }).catch(() => {});
  await page.waitForTimeout(700); // choose() disables buttons for 500ms before the next puzzle
}
await page.waitForSelector('text=Round complete, text=New personal best!', { timeout: 15000 }).catch(() => {});
await page.waitForTimeout(1000);

// 5. Dashboard (now has real play history across three game categories)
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
// Hide every row that isn't this throwaway test account's own row before capturing — the
// leaderboard is a real, shared table, so anyone else's row here would be a real third party's
// display name and score about to be committed to a public repo. LeaderboardRow's root div
// always carries this exact class set (see src/components/leaderboard-row.tsx); the current
// user's row is the only one whose label is literally "You" (src/app/(app)/leaderboard/page.tsx).
await page.evaluate(() => {
  document.querySelectorAll(".flex.items-center.gap-3.rounded-xl").forEach((row) => {
    if (!row.textContent?.includes("You")) {
      row.style.display = "none";
    }
  });
});
await page.screenshot({ path: `${OUT_DIR}/leaderboard.png` });

await browser.close();
console.log(`Done. Screenshots written to ${OUT_DIR}/`);
