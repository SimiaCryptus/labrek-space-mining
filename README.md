# Labrek Space Mining

[![CI](https://github.com/Simiacryptus/labrek-space-mining/actions/workflows/ci.yml/badge.svg)](https://github.com/Simiacryptus/labrek-space-mining/actions/workflows/ci.yml)
[![Play on GitHub Pages](https://img.shields.io/badge/Play-GitHub%20Pages-brightgreen)](https://simiacryptus.github.io/labrek-space-mining/)
[![Cognotik Games](https://img.shields.io/badge/Arcade-Cognotik%20Games-blue)](https://games.cognotik.com/games/labrek-space-mining/)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

> **Build tumbling 3D asteroids of rubble, ice, or metal, then bolt on a rocket, spin them faster, or hurl boulders at them—and watch real microgravity voxel physics tear them apart.**

![Labrek Space Mining screenshot](demo/series/02-thrust-and-fracture/screenshots/02-02-rubble-engine-burn.png)

## Play Online

- **Play this repo (GitHub Pages):** https://simiacryptus.github.io/labrek-space-mining/
- **Play in the arcade:** https://games.cognotik.com/games/labrek-space-mining/
- **Player guide & game overview:** See [`COGNOTIK.md`](COGNOTIK.md).

## Quick Start (Local Development)

Requires **Node.js 20+** ([download here](https://nodejs.org/)).

```bash
git clone https://github.com/Simiacryptus/labrek-space-mining.git
cd labrek-space-mining
./setup
./serve
```

Open **http://localhost:8080** in your browser.
_(On Windows PowerShell/CMD, run `npm run setup` and `npm run serve`.)_

## Fork & Make It Yours

This repo is designed to be forked, customized, and self-hosted for free on GitHub Pages:

1. Click **Fork** at the top right of this repository.
2. In your fork, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Push any change to `main` — your live playable version will automatically deploy to `https://<your-username>.github.io/labrek-space-mining/`!

### Easy First Tweaks (5-Minute Experiments)

- **Change the colors & themes:** Edit `theme.themecad.js` and run `npm run solve:theme` to regenerate `tokens.css` and `themes.js`.
- **Tweak material strengths & densities:** Adjust regolith, ice, silicate, metal, and composite constants in `src/sim/voxels.js` or `src/physics/materials.js`.
- **Modify rocket thrust or fracture limits:** Tune bond-breaking thresholds and test actions in `src/sim/stress.js`, `src/sim/world.js`, and `src/main.js`.
- **Add a new asteroid generator preset:** Inspect the asteroid generators under `src/sim/gen/` and add a matching unit test in `tests/sim.test.js`.

## Project Map

```text
├── index.html          # Main entry page, import map, and HUD layout
├── style.css           # UI and overlay styles
├── src/
│   ├── main.js         # Browser entrypoint, UI wiring, and camera controls
│   ├── urlSettings.js  # Shareable URL query parameter state
│   ├── sim/            # Headless voxel rigid-body, gravity & fracture simulation
│   ├── physics/        # Deterministic physics kernel & math modules
│   ├── render/         # Three.js cluster meshes, particles, and stress overlays
│   └── color/          # Theme synchronization and OKLab helpers
├── tests/              # Fast unit tests (run with ./test)
├── e2e/                # Playwright browser tests & narrated demo scripts
├── scripts/            # Standalone dist builder (build.mjs) & vendor script
├── vendor/             # Local vendored Three.js and simplex-noise libraries
├── theme.themecad.js   # ThemeCAD color palette definitions
├── COGNOTIK.md         # Player-facing arcade description
├── setup / serve / build / test / check  # Standard lifecycle scripts
└── .github/workflows/  # CI validation & GitHub Pages auto-deploy
```

## Scripts

| Command   | Windows / npm   | What it does                                            |
| :-------- | :-------------- | :------------------------------------------------------ |
| `./setup` | `npm run setup` | Checks Node version and installs dev dependencies       |
| `./serve` | `npm run serve` | Starts local dev server at `http://localhost:8080`      |
| `./test`  | `npm test`      | Runs fast unit tests (`./test --coverage` for coverage) |
| `./build` | `npm run build` | Builds standalone static bundle in `dist/`              |
| `./check` | `npm run check` | Runs format, lint, theme checks, tests, and build       |

## Contributing & License

Ideas, bug reports, new asteroid presets, and pull requests are all welcome! See [`CONTRIBUTING.md`](CONTRIBUTING.md) for a beginner-friendly walkthrough.

Licensed under the [Apache License 2.0](LICENSE).
