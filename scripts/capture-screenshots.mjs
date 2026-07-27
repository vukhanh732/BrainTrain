// scripts/capture-screenshots.mjs
// One-off tool: logs into a throwaway test account and captures real app screenshots for
// the README / /showcase page. Run with SCREENSHOT_EMAIL and SCREENSHOT_PASSWORD set,
// against a `npm run dev` server already running (BASE_URL below).
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const BASE_URL = process.env.SCREENSHOT_BASE_URL || "http://127.0.0.1:3100";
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
