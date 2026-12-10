import { test, expect } from "@playwright/test";
import {
  defineEpisode,
  generateAsteroid,
  orbitViewport,
  pressSimKey,
  showIntroSplash,
  showOutroSplash,
  waitForSimReady,
} from "../fixtures/demoHarness.ts";

const NARRATION = {
  intro:
    "Welcome to Labrek Space Mining, a microgravity physics sandbox where every two-meter voxel has real mass, cohesion, and self-gravity.",
  orbit:
    "Drag anywhere in the viewport to orbit the tumbling rubble pile, and press F to re-center. On the right, the Inspector and Survey panels track live mass, spin period, escape speed, and material composition.",
  monolith:
    "The top bar builds deterministic bodies from any seed, class, and radius. Let's generate a thirty-meter solid monolith under the seed ceres-nine.",
  binary:
    "Switching to a contact binary creates two weakly joined lobes with a much slower breakup limit—ideal for testing tidal and rotational stress.",
  closing:
    "Every parameter stays synced in the URL so you can share exact asteroids with a single link. Next up, we bolt on a rocket engine and test structural fracture.",
} as const;

defineEpisode(
  test,
  {
    slug: "01-asteroid-survey",
    title: "Episode 1 — Asteroid Generation & Survey",
    testTitle: "Episode 1: Asteroid generation, orbit inspection, and survey telemetry",
    narrationLines: Object.values(NARRATION),
  },
  async ({ page, demo, narrator, appUrl, paced }) => {
    await showIntroSplash(page, narrator, {
      badge: "Episode 1",
      title: "Asteroid Generation & Survey",
      subtitle:
        "Generate deterministic 3D voxel asteroids across structural classes, orbit the body, and read live survey telemetry.",
      commands: ["Seed", "Class", "Radius", "Generate", "Orbit / F"],
    });

    await page.goto(appUrl);
    await waitForSimReady(page, { cls: "rubble", seed: "labrek-1" });
    await expect(page.locator("#survey")).toContainText("class rubble");
    await expect(page.locator("#insp")).toContainText("v_esc");

    await narrator.say(page, NARRATION.intro);
    await demo.capture(
      page,
      "01-rubble-default",
      "Default labrek-1 rubble pile with live Inspector and Survey panels.",
    );

    await narrator.speakDuring(page, NARRATION.orbit, async () => {
      await orbitViewport(page, paced, [0.66, 0.54], [0.32, 0.38]);
      await orbitViewport(page, paced, [0.36, 0.42], [0.58, 0.56]);
      await pressSimKey(page, "f", paced, 300);
    });
    await demo.capture(
      page,
      "02-orbit-inspect",
      "Orbited 3D view showing tumbling voxels and live Survey breakdown.",
    );

    await narrator.speakDuring(page, NARRATION.monolith, async () => {
      await generateAsteroid(page, paced, {
        seed: "ceres-9",
        cls: "monolith",
        radius: 30,
      });
    });
    await expect(page.locator("#survey")).toContainText("class monolith");
    await expect(page.locator("#survey")).toContainText("seed ceres-9");
    await expect(page).toHaveURL(/seed=ceres-9/);
    await expect(page).toHaveURL(/class=monolith/);
    await demo.capture(
      page,
      "03-monolith-generated",
      "Thirty-meter solid monolith generated from seed ceres-9.",
    );

    await narrator.speakDuring(page, NARRATION.binary, async () => {
      await generateAsteroid(page, paced, {
        seed: "twin-7",
        cls: "binary",
        radius: 26,
      });
      await orbitViewport(page, paced, [0.64, 0.52], [0.36, 0.42]);
    });
    await expect(page.locator("#survey")).toContainText("class binary");
    await demo.capture(
      page,
      "04-contact-binary",
      "Two-lobed contact binary asteroid orbiting in microgravity.",
    );

    await narrator.say(page, NARRATION.closing);
    await showOutroSplash(page, narrator);
  },
);
