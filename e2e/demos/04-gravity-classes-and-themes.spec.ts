import { test, expect } from "@playwright/test";
import {
  defineEpisode,
  demoClick,
  generateAsteroid,
  letSimRun,
  orbitViewport,
  selectTheme,
  showIntroSplash,
  showOutroSplash,
  waitForSimReady,
} from "../fixtures/demoHarness.ts";

const NARRATION = {
  intro:
    "Labrek includes six distinct asteroid classes and an adjustable gravity multiplier so you can compare realistic microgravity against accelerated dynamics.",
  stratified:
    "Here is a stratified asteroid with layered internal materials, visible right in the Survey composition breakdown.",
  cometaryHighG:
    "Now let's generate an icy cometary body and boost gravity to one hundred times normal. The Inspector flags unphysical gravity while escape speed jumps tenfold, pulling ejected dust right back toward the surface.",
  binaryThemes:
    "Finally, Labrek supports full perceptual color themes that restyle both the HUD and the Three.js lighting live. Let's inspect a contact binary in Synthwave.",
  lightTheme:
    "Switching to New Game transforms the entire sandbox into a crisp daylight palette while keeping stress overlays and telemetry legible.",
  closing:
    "That wraps up our tour of Labrek Space Mining. Pick a seed, fire a thruster, and see what survives microgravity.",
} as const;

defineEpisode(
  test,
  {
    slug: "04-gravity-classes-and-themes",
    title: "Episode 4 — Gravity, Asteroid Classes & Themes",
    testTitle:
      "Episode 4: Gravity multiplier, stratified & cometary bodies, and ThemeCAD themes",
    narrationLines: Object.values(NARRATION),
  },
  async ({ page, demo, narrator, appUrl, paced }) => {
    await showIntroSplash(page, narrator, {
      badge: "Episode 4",
      title: "Gravity, Classes & Themes",
      subtitle:
        "Compare stratified, cometary, and contact binary bodies, boost gravity to 100×, and switch ThemeCAD palettes live.",
      commands: ["Stratified", "Cometary", "G× 100", "Theme Picker"],
    });

    await page.goto(`${appUrl}?seed=strata-3&class=stratified&radius=26&g=1`);
    await waitForSimReady(page, { cls: "stratified", seed: "strata-3" });
    await expect(page.locator("#survey")).toContainText("class stratified");

    await narrator.say(page, NARRATION.intro);

    await narrator.speakDuring(page, NARRATION.stratified, async () => {
      await orbitViewport(page, paced, [0.64, 0.50], [0.34, 0.42]);
    });
    await demo.capture(
      page,
      "01-stratified-body",
      "Stratified asteroid body at realistic 1× microgravity.",
    );

    await narrator.speakDuring(page, NARRATION.cometaryHighG, async () => {
      await generateAsteroid(page, paced, {
        seed: "comet-4",
        cls: "cometary",
        radius: 24,
        gmul: 100,
      });
      await demoClick(page, page.locator('button[data-cmd="dust"]'), paced, 300);
      await letSimRun(page, paced, 2000, 450);
    });
    await expect(page.locator("#survey")).toContainText("class cometary");
    await expect(page.locator("#insp")).toContainText("unphysical G×100");
    await demo.capture(
      page,
      "02-cometary-high-g",
      "Cometary asteroid at 100× gravity with active dust burst and unphysical gravity warning.",
    );

    await narrator.speakDuring(page, NARRATION.binaryThemes, async () => {
      await generateAsteroid(page, paced, {
        seed: "twin-8",
        cls: "binary",
        radius: 26,
        gmul: 10,
      });
      await selectTheme(page, "synthwave", paced);
      await orbitViewport(page, paced, [0.64, 0.52], [0.38, 0.44]);
    });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "synthwave");
    await demo.capture(
      page,
      "03-theme-synthwave",
      "Contact binary rendered with the Synthwave ThemeCAD palette.",
    );

    await narrator.speakDuring(page, NARRATION.lightTheme, async () => {
      await selectTheme(page, "newGame", paced);
      await letSimRun(page, paced, 1200, 250);
    });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "newGame");
    await demo.capture(
      page,
      "04-theme-newgame",
      "Same contact binary scene restyled live with the light New Game palette.",
    );

    await selectTheme(page, "mainMenu", paced);
    await narrator.say(page, NARRATION.closing);
    await showOutroSplash(page, narrator);
  },
);
