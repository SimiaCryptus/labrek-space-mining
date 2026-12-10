import { test, expect } from "@playwright/test";
import {
  defineEpisode,
  demoClick,
  generateAsteroid,
  letSimRun,
  orbitViewport,
  pressSimKey,
  showIntroSplash,
  showOutroSplash,
  waitForSimReady,
} from "../fixtures/demoHarness.ts";

const NARRATION = {
  intro:
    "In Labrek, physics is the game. Every push has an equal push back, and bonds snap whenever local load exceeds rock cohesion.",
  engineBurn:
    "Let's bolt a bare fifty-kilonewton engine onto this loose rubble pile and fire it. Watch the event log and cluster count as thrust shears the rock right around the nozzle.",
  engineOffAndSpin:
    "Cutting the engine lets the debris drift in near-weightlessness. Next, we spin the asteroid up by twenty-five percent per click to push it toward rotational breakup.",
  monolithCompare:
    "Now compare the exact same fifty-kilonewton burn on a solid monolith. Instead of tearing apart, the cohesive rock holds together and accelerates cleanly as one body.",
  closing:
    "Understanding how thrust and spin load an asteroid is the heart of Labrek. Next, we throw boulders, trigger dust bursts, and inspect live physics overlays.",
} as const;

defineEpisode(
  test,
  {
    slug: "02-thrust-and-fracture",
    title: "Episode 2 — Thrust, Spin & Microgravity Fracture",
    testTitle: "Episode 2: Bare 50 kN engine burn, spin-up breakup, and monolith comparison",
    narrationLines: Object.values(NARRATION),
  },
  async ({ page, demo, narrator, appUrl, paced }) => {
    await showIntroSplash(page, narrator, {
      badge: "Episode 2",
      title: "Thrust, Spin & Fracture",
      subtitle:
        "Fire a bare 50 kN rocket into loose rubble, cut thrust, spin toward breakup, and compare against a solid monolith.",
      commands: ["Mount 50 kN engine", "Engine off", "Spin up ×1.25"],
    });

    await page.goto(`${appUrl}?seed=labrek-1&class=rubble&radius=24`);
    await waitForSimReady(page, { cls: "rubble", seed: "labrek-1" });

    await narrator.say(page, NARRATION.intro);
    await demo.capture(
      page,
      "01-rubble-ready",
      "Intact rubble pile before mounting the bare 50 kN engine.",
    );

    await narrator.speakDuring(page, NARRATION.engineBurn, async () => {
      await demoClick(page, page.locator('button[data-cmd="engine"]'), paced, 300);
      await page.waitForFunction(
        () => (document.getElementById("log")?.textContent ?? "").includes("engine"),
        undefined,
        { timeout: 10_000 },
      );
      await letSimRun(page, paced, 2600, 500);
    });
    await expect(page.locator("#log")).toContainText("engine");
    await demo.capture(
      page,
      "02-rubble-engine-burn",
      "Bare 50 kN engine firing into the rubble pile and logging fracture events.",
    );

    await narrator.speakDuring(page, NARRATION.engineOffAndSpin, async () => {
      await demoClick(page, page.locator('button[data-cmd="engineOff"]'), paced, 300);
      for (let i = 0; i < 4; i++) {
        await demoClick(page, page.locator('button[data-cmd="spin"]'), paced, 260);
      }
      await page.waitForFunction(
        () => (document.getElementById("log")?.textContent ?? "").includes("spin"),
        undefined,
        { timeout: 10_000 },
      );
      await letSimRun(page, paced, 2000, 450);
    });
    await expect(page.locator("#log")).toContainText("spin");
    await demo.capture(
      page,
      "03-spin-up-breakup",
      "After cutting thrust and spinning up by ×1.25 per click.",
    );

    await narrator.speakDuring(page, NARRATION.monolithCompare, async () => {
      await generateAsteroid(page, paced, {
        seed: "iron-core",
        cls: "monolith",
        radius: 22,
      });
      await demoClick(page, page.locator('button[data-cmd="engine"]'), paced, 300);
      await pressSimKey(page, "2", paced, 250);
      await letSimRun(page, paced, 2400, 500);
      await orbitViewport(page, paced, [0.62, 0.52], [0.42, 0.44]);
    });
    await expect(page.locator("#survey")).toContainText("class monolith");
    await expect(page.locator("#log")).toContainText("engine");
    await demo.capture(
      page,
      "04-monolith-thrust",
      "Solid monolith sustaining the 50 kN burn intact under live stress coloring.",
    );

    await demoClick(page, page.locator('button[data-cmd="engineOff"]'), paced, 200);
    await narrator.say(page, NARRATION.closing);
    await showOutroSplash(page, narrator);
  },
);
