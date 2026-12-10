import path from "node:path";
import type { Page } from "@playwright/test";
import {
  createDemoHarness,
  demoClick,
  demoClickCanvas,
  demoClickPoint,
  demoDragCanvas,
  demoHoverPoint,
  demoPressKey,
  demoSelect,
  demoSetRange,
  demoType,
  installDemoCursor,
  type EpisodeContext,
} from "@cognotik/e2e-demo-kit";

export {
  demoClick,
  demoClickCanvas,
  demoClickPoint,
  demoDragCanvas,
  demoHoverPoint,
  demoPressKey,
  demoSelect,
  demoSetRange,
  demoType,
  installDemoCursor,
  type EpisodeContext,
};

const E2E_ROOT = path.resolve(import.meta.dirname, "..");
const REPO_ROOT = path.resolve(E2E_ROOT, "..");

export const harness = createDemoHarness({
  projectName: "Labrek Space Mining",
  brandLabel: "Labrek Space Mining · Microgravity Voxel Sandbox",
  repoRoot: REPO_ROOT,
  repoUrl: "https://games.cognotik.com/games/labrek-space-mining/",
  installCmd: "python3 -m http.server 8766",
  tokensCssPath: path.join(REPO_ROOT, "tokens.css"),
  defaultTheme: "mainMenu",
});

export const {
  DEMO_ROOT,
  SERIES_DIR,
  setupEpisode,
  defineEpisode,
  showIntroSplash,
  showOutroSplash,
  buildSeriesIndex,
} = harness;

// --- Game-specific helpers ---

export interface AsteroidConfig {
  seed?: string;
  cls?: "rubble" | "monolith" | "stratified" | "cometary" | "metal" | "binary";
  radius?: number;
  gmul?: 1 | 10 | 100;
}

/**
 * Waits until the WebGL canvas is mounted with non-zero dimensions, the
 * simulation worker has posted both the survey and at least one snapshot, and
 * Three.js has rendered frames.
 */
export async function waitForSimReady(
  page: Page,
  expected?: { cls?: string; seed?: string },
): Promise<void> {
  await page.waitForFunction(
    (exp) => {
      const canvas = document.querySelector("#view canvas") as HTMLCanvasElement | null;
      if (!canvas) return false;
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 100 || rect.height < 100) return false;

      const survey = document.getElementById("survey")?.textContent ?? "";
      const insp = document.getElementById("insp")?.textContent ?? "";
      const time = document.getElementById("time")?.textContent ?? "";

      if (!survey.includes("voxels)") || !insp.includes("cluster #") || !time.includes("T+")) {
        return false;
      }
      if (exp?.cls && !survey.includes(`class ${exp.cls}`)) return false;
      if (exp?.seed && !survey.includes(`seed ${exp.seed}`)) return false;
      return true;
    },
    expected ?? {},
    { timeout: 20_000 },
  );

  // Allow two animation frames for cluster meshes to upload & render
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/**
 * Blurs any focused form control or button so global keyboard shortcuts
 * (1, 2, 4, 6, Space, ',', '.', F) dispatch cleanly without activating buttons
 * or getting ignored inside inputs.
 */
export async function blurActiveElement(page: Page): Promise<void> {
  await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (el && typeof el.blur === "function") el.blur();
  });
}

/**
 * Configures the top-bar asteroid generator fields, clicks Generate, and waits
 * for the worker to produce the matching survey and snapshot.
 */
export async function generateAsteroid(
  page: Page,
  paced: boolean,
  config: AsteroidConfig,
): Promise<void> {
  if (config.seed !== undefined) {
    await demoType(page, page.locator("#seed"), config.seed, paced, 200);
  }
  if (config.cls !== undefined) {
    await demoSelect(page, page.locator("#cls"), config.cls, paced, 240);
  }
  if (config.radius !== undefined) {
    await demoType(page, page.locator("#radius"), String(config.radius), paced, 200);
  }
  if (config.gmul !== undefined) {
    await demoSelect(page, page.locator("#gmul"), String(config.gmul), paced, 240);
  }

  await demoClick(page, page.locator("#gen"), paced, 320);
  await waitForSimReady(page, { cls: config.cls, seed: config.seed });
  await blurActiveElement(page);
}

/**
 * Smoothly orbits the 3D camera across the `#view canvas` viewport.
 */
export async function orbitViewport(
  page: Page,
  paced: boolean,
  fromNorm: [number, number] = [0.64, 0.52],
  toNorm: [number, number] = [0.34, 0.40],
): Promise<void> {
  await demoDragCanvas(page, "#view canvas", fromNorm, toNorm, paced, {
    steps: paced ? 20 : 5,
    stepDelayMs: paced ? 24 : 0,
    postPauseMs: paced ? 300 : 0,
  });
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/**
 * Presses a global Labrek hotkey after blurring any focused control.
 */
export async function pressSimKey(
  page: Page,
  key: string,
  paced: boolean,
  postPauseMs = 280,
): Promise<void> {
  await blurActiveElement(page);
  await demoPressKey(page, key, paced, postPauseMs);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/**
 * Opens the ThemeCAD swatch picker in the top bar and selects the given theme.
 */
export async function selectTheme(
  page: Page,
  themeId: string,
  paced: boolean,
): Promise<void> {
  await demoClick(page, page.locator(".theme-picker-btn"), paced, 240);
  const option = page.locator(`.theme-option[data-theme-option="${themeId}"]`);
  await option.waitFor({ state: "visible", timeout: 5_000 });
  await demoClick(page, option, paced, 360);
  await page.waitForFunction(
    (id) => document.documentElement.getAttribute("data-theme") === id,
    themeId,
    { timeout: 5_000 },
  );
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/**
 * Lets the physics simulation run for a short interval: longer when recording
 * video so motion is readable, shorter in fast CI mode.
 */
export async function letSimRun(
  page: Page,
  paced: boolean,
  pacedMs: number,
  fastMs = 350,
): Promise<void> {
  await page.waitForTimeout(paced ? pacedMs : fastMs);
}
