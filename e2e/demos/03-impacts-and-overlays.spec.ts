import { test, expect } from "@playwright/test";
import {
  defineEpisode,
  demoClick,
  letSimRun,
  orbitViewport,
  pressSimKey,
  showIntroSplash,
  showOutroSplash,
  waitForSimReady,
} from "../fixtures/demoHarness.ts";

const NARRATION = {
  intro:
    "Beyond engines and spin, Labrek lets you test kinetic impacts, eject regolith plumes, and inspect internal forces with diagnostic overlays.",
  boulder:
    "Clicking Throw boulder spawns a silicate projectile on a collision course. Speeding up time warp with the period key brings the impact into view quickly.",
  dust:
    "Triggering a dust burst ejects three hundred fine regolith particles into microgravity, forming a slow drifting cloud around the tumbling body.",
  overlays:
    "Hotkeys reveal what is happening inside the rock: press two for live per-voxel stress, four for relative velocity vectors, and six for spin and angular-momentum axes.",
  timeControl:
    "Press one to return to material coloring, comma to step time warp back down, and Space to pause the simulation for a clean inspection frame.",
  closing:
    "These diagnostic views make it easy to trace every fracture and momentum exchange. In our final episode, we explore gravity multipliers, exotic classes, and color themes.",
} as const;

defineEpisode(
  test,
  {
    slug: "03-impacts-and-overlays",
    title: "Episode 3 — Impacts, Dust & Diagnostic Overlays",
    testTitle: "Episode 3: Boulder impacts, dust bursts, stress & vector overlays, and time warp",
    narrationLines: Object.values(NARRATION),
  },
  async ({ page, demo, narrator, appUrl, paced }) => {
    await showIntroSplash(page, narrator, {
      badge: "Episode 3",
      title: "Impacts & Diagnostic Overlays",
      subtitle:
        "Launch silicate boulders, eject microgravity dust plumes, inspect stress and vector overlays, and control time warp.",
      commands: ["Throw boulder", "Dust burst", "1 / 2 / 4 / 6", ", . Warp", "Space"],
    });

    await page.goto(`${appUrl}?seed=impact-7&class=rubble&radius=24`);
    await waitForSimReady(page, { cls: "rubble", seed: "impact-7" });

    await narrator.say(page, NARRATION.intro);

    await narrator.speakDuring(page, NARRATION.boulder, async () => {
      await demoClick(page, page.locator('button[data-cmd="throw"]'), paced, 300);
      await pressSimKey(page, ".", paced, 260);
      await page.waitForFunction(
        () => (document.getElementById("log")?.textContent ?? "").includes("throw"),
        undefined,
        { timeout: 10_000 },
      );
      await letSimRun(page, paced, 2600, 500);
    });
    await expect(page.locator("#log")).toContainText("throw");
    await expect(page.locator("#time")).toContainText("×10");
    await demo.capture(
      page,
      "01-boulder-throw",
      "Silicate boulder projectile thrown at ×10 time warp.",
    );

    await narrator.speakDuring(page, NARRATION.dust, async () => {
      await demoClick(page, page.locator('button[data-cmd="dust"]'), paced, 320);
      await page.waitForFunction(
        () => {
          const text = document.getElementById("insp")?.textContent ?? "";
          const match = text.match(/particles\s+(\d+)/);
          return Boolean(match && Number(match[1]) > 0);
        },
        undefined,
        { timeout: 10_000 },
      );
      await orbitViewport(page, paced, [0.62, 0.50], [0.40, 0.42]);
      await letSimRun(page, paced, 1800, 400);
    });
    await demo.capture(
      page,
      "02-dust-burst",
      "Three hundred regolith dust particles dispersing in microgravity.",
    );

    await narrator.speakDuring(page, NARRATION.overlays, async () => {
      await demoClick(page, page.locator('button[data-cmd="spin"]'), paced, 240);
      await pressSimKey(page, "2", paced, 350);
      await pressSimKey(page, "4", paced, 350);
      await pressSimKey(page, "6", paced, 350);
      await letSimRun(page, paced, 1600, 350);
    });
    await expect(page).toHaveURL(/view=stress/);
    await expect(page).toHaveURL(/vel=1/);
    await expect(page).toHaveURL(/axes=1/);
    await demo.capture(
      page,
      "03-stress-and-vectors",
      "Live stress coloring (2) with relative velocity vectors (4) and spin/angular-momentum axes (6).",
    );

    await narrator.speakDuring(page, NARRATION.timeControl, async () => {
      await pressSimKey(page, "1", paced, 300);
      await pressSimKey(page, ",", paced, 300);
      await pressSimKey(page, " ", paced, 350);
    });
    await expect(page.locator("#time")).toContainText("×1");
    await expect(page.locator("#time")).toContainText("PAUSED");
    await demo.capture(
      page,
      "04-paused-material-view",
      "Returned to material view (1) at ×1 warp and paused with Space.",
    );

    await pressSimKey(page, " ", paced, 200);
    await narrator.say(page, NARRATION.closing);
    await showOutroSplash(page, narrator);
  },
);
