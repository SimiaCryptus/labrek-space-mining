# Labrek Space Mining — Multiplayer Design

> **Pattern:** 4. Seeded Race (parallel local simulation on a shared asteroid blueprint)  
> **Players:** 1–4 (default 2–4; 1-player room allowed for timed practice)  
> **Server Primitives Used:** Monotonic `seq`, in-memory ring buffer (`?since=seq`), atomic `claimKey` (optional one-shot finish/rematch guards; `turnMode: false`)  
> **Hosting / Origin:** `games.cognotik.com/games/labrek-space-mining/` (same-origin `/api/mp/*` and `/ws/mp/*` via CloudFront)

---

## 1. Concept & Player Experience

Labrek Space Mining is a 3D voxel-asteroid physics sandbox where players bolt rockets onto fragile rocks, spin them toward breakup, and hurl boulders at them. In multiplayer, 2–4 friends open a shared invite link and receive the **exact same procedurally generated asteroid** (identical voxel lattice, material distribution, porosity, initial spin axis, and settled fractures).

Everyone plays simultaneously in their own local Web Worker simulation while a compact **Race Standings** section inside the existing `#right` panel shows live rival telemetry (intact mass %, primary cluster speed, fragment count, and survival/shatter status) updated at 1 Hz. The tension comes from pushing the same fragile rock harder than your friends without tearing it apart — or racing to shatter it first.

**Explicitly NOT synced over the network:**

- 60 Hz rigid-body transforms (`X`, `q`, `V`, `w`), voxel meshes, bond fractures, stress arrays, or particle pools.
- Camera orbit/zoom state (`OrbitControls`), color/overlay views (`material`/`stress`, `vel`, `axes`), or UI theme selection.
- Local sandbox experimentation when no `?room=` is active.

---

## 2. Codebase Readiness Audit

| Area                     | Current State in `games/labrek-space-mining/`                                                                                                                                                                                                                                                 | Multiplayer Impact                                                                                                                      |
| :----------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Architecture**         | `index.html` loads `src/main.js` (Three.js viewport `#view`, `#top`, `#left`, `#right`, `#log`) which spawns a module Web Worker at `src/sim/worker.js` running `World` (`src/sim/world.js`) at fixed `dt = 1/60` s. `src/physics/` is a staged next-gen core not yet wired into `worker.js`. | Clean worker/UI split. Challenge state and telemetry can live in `src/sim/worker.js` with zero Three.js coupling.                       |
| **Modes & URL Settings** | Pure open-ended sandbox ("no timer and no fail screen"). `src/urlSettings.js` (`createUrlSettings`) persists `?seed`, `?class`, `?radius`, `?g`, `?view`, `?vel`, `?axes` via `history.replaceState` without clobbering unrelated params (`?room=` is preserved automatically).               | Need an opt-in challenge harness (sim-tick horizon, intact-mass threshold, score calculation) that activates only in multiplayer rooms. |
| **RNG & Determinism**    | **Already 100% deterministic.** Zero `Math.random()` calls in `src/sim/`. `src/sim/rng.js` (`mulberry32`, `hashString`) seeds `World` (`hashString(seed + '                                                                                                                                   | vox')`) and `src/sim/gen/asteroid.js` (`hashString(seed + '                                                                             | ' + cls)`+ vendored`simplex-noise`). `World.prototype.stateHash()`is already unit-tested in`tests/sim.test.js`. | Identical blueprints produce bit-identical starting asteroids. **Key gap:** `worker.js` steps inside `setInterval(loop, 16)` with local `paused`, local `warp` (`[1, 10, 100]`), and a 12 ms wall-clock budget (`performance.now() - t0 < 12`). Multiplayer must measure progress/deadlines in **`world.tick` (sim time)** and lock `paused = false` and `warp` during active rounds. |
| **Local 2P / AI Hooks**  | None. All `[data-cmd]` actions (`engine`, `engineOff`, `spin`, `throw`, `dust`) act on `largest()` in `src/sim/worker.js`.                                                                                                                                                                    | No legacy 2P state to untangle; each player simply drives their own local worker.                                                       |
| **CSP / Origin & Bar**   | `index.html` has no restrictive `<meta http-equiv="Content-Security-Policy">` and already includes `<script src="/js/game-bar.js" defer>`. `style.css` already offsets `#top`, `#left`, `#right`, and `#view` using `--cognotik-bar-height` and `--cognotik-safe-left`.                       | Same-origin `/api/mp/*` and `/ws/mp/*` require zero CSP or layout rework.                                                               |

---

## 3. Multiplayer Modes & Rules

Both modes run as **Pattern 4: Seeded Race** with `turnMode: false`, `paused` disabled during an active round, and `warp` locked to the room setting (default `10×` so 600 sim-seconds ≈ 60 s real time on typical hardware, with a 120 s wall-clock grace timeout for slower devices).

### Mode 1: `survival` — Thruster Survival (Default)

- **Objective:** Accelerate the shared asteroid to the highest primary-cluster speed (`|main.V|` in cm/s) over **600 sim-seconds (`36,000` ticks)** without letting the primary cluster drop below **75% of initial mass** (`largest().M / world.systemMass0 >= 0.75`).
- **Gameplay:** Players pulse `engine` / `engineOff` (and watch the `2` stress heatmap) to keep peak stress below bond failure; leaving the 50 kN bare engine on rips rubble piles apart in ~1 sim-second.
- **Win / Scoring:**
  - Reaching `targetTicks` with `intactPct >= 0.75` completes the run as **Survived** (`intact: true`).
  - Dropping below `0.75` ends the run immediately as **Shattered** (`intact: false`, recording `survivedTicks = world.tick`).
  - **Ranking:** Survivors beat Shattered runs; survivors sort by highest `peakSpeedCmS` (tiebreaker: higher `intactPct`, then fewer `clusters`); shattered runs sort by highest `survivedTicks`.

### Mode 2: `demolition` — Demolition Derby

- **Objective:** Shatter the shared asteroid below **50% primary-cluster mass** (`largest().M / world.systemMass0 < 0.50`) in the **fewest simulation ticks** (`world.tick`), using any combination of `engine`, `spin`, and `throw`.
- **Win / Scoring:** First threshold crossing emits `asteroid:survived` (with `intact: false`, `survivedTicks: world.tick`). Lowest `survivedTicks` wins; reaching `targetTicks` without breaking 50% counts as DNF.

**Start & Rematch Rules:** Host configures the asteroid blueprint (`seed`, `class`, `radius`, `gmul`) and clicks **Start Match** in `<cognotik-game-bar>` (or room panel), broadcasting `match:start`. All clients reset their worker to the locked config and begin ticking together. Once all connected players submit a result (or the 120 s wall-clock cutoff expires), the leaderboard finalizes and the host may trigger `match:rematch` with a fresh derived seed.

---

## 4. Room Settings, Determinism & URL Format

### `getSettings()` Schema

```json
{
  "seed": "labrek-1",
  "cls": "rubble",
  "radius": 24,
  "gmul": 1,
  "warp": 10,
  "targetTicks": 36000
}
```

- `seed`, `cls`, `radius`, `gmul` map 1:1 to `readUiSettings()` in `src/main.js` and `generateAsteroid()` in `src/sim/gen/asteroid.js`.
- View-only URL params (`?view=`, `?vel=`, `?axes=`) are **excluded** from `getSettings()` so players can freely toggle stress/velocity overlays without desyncing the room.
- **Fairness via `seed`:** When the host creates a room, `applyRoomConfig({ settings, seed, mode })` derives the canonical asteroid seed string as `settings.seed || "mp-" + String(seed)` (and appends `"-r" + round` on rematches). Because `World` and `generateAsteroid` use `mulberry32` + `hashString`, every client constructs the exact same voxel grid and computes an identical initial `world.stateHash()` at tick `0`.

### Example Share URL

```text
https://games.cognotik.com/games/labrek-space-mining/?seed=labrek-42&class=binary&radius=28&g=10&room=k4x9m2-7p2q8r
```

`src/urlSettings.js` already preserves unknown query params, so updating `?view=stress` locally never strips `?room=`.

---

## 5. Event Bus Protocol

All events travel over `/ws/mp/rooms/:roomId` using the standard flat envelope (`seq`, `ts`, `senderId`, `type`, `claimKey`, `payload`). No payload exceeds ~250 bytes (well under the 4 KB limit).

| `type`              | Direction    | `claimKey` / `turnMode`                   | Payload JSON                                                                                                                              | Rate / Frequency                                                     |
| :------------------ | :----------- | :---------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------- |
| `match:start`       | Host → All   | `claimKey: "start:" + round`              | `{ "round": 1, "mode": "survival", "seed": "labrek-42", "cls": "binary", "radius": 28, "gmul": 10, "warp": 10, "targetTicks": 36000 }`    | Once per round                                                       |
| `run:progress`      | Player → All | `null`                                    | `{ "round": 1, "tick": 12000, "intactPct": 0.94, "speedCmS": 18.4, "clusters": 2, "engineOn": true }`                                     | ≤ 1 Hz per player (throttled in `main.js`; max 4 events/s room-wide) |
| `asteroid:survived` | Player → All | `claimKey: "finish:" + round + ":" + uid` | `{ "round": 1, "intact": true, "survivedTicks": 36000, "intactPct": 0.88, "peakSpeedCmS": 42.7, "clusters": 3, "stateHash": "9f3a1c02" }` | Once per player per round (atomic dedupe prevents double submission) |
| `match:rematch`     | Host → All   | `claimKey: "rematch:" + nextRound`        | `{ "round": 2, "seed": "labrek-42-r2" }`                                                                                                  | On host rematch click                                                |

### Reconnect & Replay (`?since=seq`)

- The client tracks `lastSeq` in memory. On WebSocket reconnect, `js/multiplayer.js` connects with `?since=<lastSeq>` and replays missed events from the server's 500-event ring buffer.
- Because `run:progress` is idempotent latest-value telemetry and `match:start` / `asteroid:survived` carry `round` and `claimKey`, replaying the log cleanly reconstructs the active round config and standings table without needing `state:snapshot`.
- If a player refreshes mid-round, their local worker restarts from tick `0` on the current `match:start` config; if they had already emitted `asteroid:survived` for that round, the replayed `asteroid:survived` event locks their UI to the completed state.

---

## 6. Client Integration Plan

### Files to Modify / Add

1. **Add `games/labrek-space-mining/src/multiplayerAdapter.js`** (~90 lines): registers with `window.CognotikMultiplayer`, manages round state, throttles `run:progress` to 1 Hz, and renders the rival standings table.
2. **Modify `games/labrek-space-mining/src/sim/worker.js`**:
   - Accept optional `challenge: { mode, targetTicks, warp, minIntact }` in `m.type === 'init'`.
   - Lock `paused = false` and `warp = challenge.warp` while a challenge is active.
   - Track `peakSpeedCmS` (`len(main.V) * 100`) and `intactPct` (`main.M / world.systemMass0`); include `{ intactPct, speedCmS, peakSpeedCmS }` in `hud` and emit a `challengeDone` message once `world.tick >= targetTicks` or `intactPct < minIntact` (including `world.stateHash()`).
3. **Modify `games/labrek-space-mining/src/main.js`**:
   - Import and initialize `initMultiplayerAdapter(...)` when `window.CognotikMultiplayer` is available (or on `cognotik:mp-ready`).
   - Expose thin callbacks (`startRoomBlueprint`, `lockControls`, `onSnap`, `onChallengeDone`) so single-player behavior is untouched when not in a room.
4. **Modify `games/labrek-space-mining/index.html` & `style.css`**:
   - Add `<div id="mp-panel" hidden><h3>Race Standings</h3><div id="mp-standings"></div></div>` at the top of `#right` (above `<h3>Inspector</h3>`).
   - Style `#mp-panel` using existing ThemeCAD tokens (`--color-surface-2`, `--color-border`, `--color-brand`, `--color-success`, `--color-danger`, `--color-text-muted`). No changes needed to `--cognotik-bar-height` or `--cognotik-safe-left` since `#right` already clears `<cognotik-game-bar>` + `#top`.

### `registerGame(...)` Integration Sketch (`src/multiplayerAdapter.js`)

```js
export function initMultiplayerAdapter({
  readUiSettings,
  applySettingsToUi,
  generate,
  worker,
  setControlsLocked,
  renderStandings,
}) {
  if (!window.CognotikMultiplayer) return null;
  let room = {
    active: false,
    round: 0,
    mode: 'survival',
    uid: null,
    players: new Map(),
    lastProgressAt: 0,
  };

  window.CognotikMultiplayer.registerGame({
    gameId: 'labrek-space-mining',
    modes: [
      { id: 'survival', label: 'Thruster Survival', minPlayers: 1, maxPlayers: 4 },
      { id: 'demolition', label: 'Demolition Derby', minPlayers: 1, maxPlayers: 4 },
    ],
    getSettings: () => {
      const s = readUiSettings();
      return {
        seed: s.seed,
        cls: s.cls,
        radius: s.radius,
        gmul: s.gmul,
        warp: 10,
        targetTicks: 36000,
      };
    },
    applyRoomConfig: ({ settings, seed, mode, selfId }) => {
      room = { active: true, round: 1, mode, uid: selfId, players: new Map(), lastProgressAt: 0 };
      const canonicalSeed = settings.seed || `mp-${seed}`;
      applySettingsToUi({ ...readUiSettings(), ...settings, seed: canonicalSeed });
      setControlsLocked(true); // disables #seed/#cls/#radius/#gmul/#gen + pause/warp keys
      generate({
        syncUrl: false,
        challenge: {
          mode,
          targetTicks: settings.targetTicks || 36000,
          warp: settings.warp || 10,
          minIntact: mode === 'demolition' ? 0.5 : 0.75,
        },
      });
    },
    onPresence: (roster) => {
      renderStandings(roster, room.players, room.mode);
    },
    onEvent: (ev) => {
      if (ev.type === 'match:start') {
        room.round = ev.payload.round;
        room.players.clear();
        applySettingsToUi({ ...readUiSettings(), ...ev.payload });
        generate({
          syncUrl: false,
          challenge: {
            mode: ev.payload.mode,
            targetTicks: ev.payload.targetTicks,
            warp: ev.payload.warp,
            minIntact: ev.payload.mode === 'demolition' ? 0.5 : 0.75,
          },
        });
      } else if (ev.type === 'run:progress' && ev.payload.round === room.round) {
        room.players.set(ev.senderId, {
          ...room.players.get(ev.senderId),
          ...ev.payload,
          done: false,
        });
        renderStandings(null, room.players, room.mode);
      } else if (ev.type === 'asteroid:survived' && ev.payload.round === room.round) {
        room.players.set(ev.senderId, { ...ev.payload, done: true });
        renderStandings(null, room.players, room.mode);
      }
    },
  });

  return {
    onSnap(snap) {
      if (!room.active || !snap.hud) return;
      const now = performance.now();
      if (now - room.lastProgressAt < 1000) return;
      room.lastProgressAt = now;
      window.CognotikMultiplayer.send('run:progress', {
        round: room.round,
        tick: snap.tick,
        intactPct: snap.hud.intactPct,
        speedCmS: snap.hud.speedCmS,
        clusters: snap.hud.clusters,
        engineOn: snap.hud.engineOn,
      });
    },
    onChallengeDone(result) {
      if (!room.active) return;
      window.CognotikMultiplayer.send(
        'asteroid:survived',
        { round: room.round, ...result },
        { claimKey: `finish:${room.round}:${room.uid}` }
      );
    },
  };
}
```

---

## 7. Edge Cases & Verification

### Edge Cases

- **Disconnects / Tab Backgrounding:** Browsers throttle `setInterval(loop, 16)` in hidden tabs. Because progress is measured in `world.tick`, backgrounded players simply lag behind in sim-time rather than gaining free survival time; a 120 s wall-clock round timeout marks non-finishers as DNF using their last `run:progress`.
- **Duplicate Finish Races:** `claimKey: "finish:<round>:<uid>"` guarantees the Rust relay accepts at most one `asteroid:survived` per player per round (rejecting duplicates with `409`).
- **Host Leaving:** Rooms continue uninterrupted for in-progress rounds since every client simulates locally. If the host disconnects before a rematch, `<cognotik-game-bar>` promotes the next connected seat (or players click **Host** to spin up a fresh room in 1 second).
- **Single-Player Offline Isolation:** When no `?room=` param is present and the user has not opened the Multiplayer menu, `js/multiplayer.js` is never loaded, `#mp-panel` stays `hidden`, `pause`/`warp` keys work normally, and Labrek remains 100% anonymous and offline.

### 2-Player Playwright E2E Verification Plan

Run against the local Rust relay (`cargo run`) and static dev server with two isolated Playwright `BrowserContext`s (Host A and Guest B, each with a valid dev session cookie):

1. **Room Creation & Blueprint Determinism:** Host A loads `/games/labrek-space-mining/?seed=e2e-rock&class=rubble&radius=16&g=10`, hosts a `survival` room, and copies the `?room=` invite URL. Guest B opens the invite URL; assert both `#survey` panels show identical mass/voxel counts and both workers emit the same initial `stateHash`.
2. **Live 1 Hz Telemetry:** Host A clicks `[data-cmd="engine"]`; assert Guest B's `#mp-standings` updates within 2 seconds showing Host A's `engineOn` / rising `speedCmS` without freezing Guest B's 3D render loop.
3. **Shatter vs. Survive & `claimKey` Dedupe:** Host A leaves the 50 kN bare engine running on the rubble pile until `intactPct < 0.75` (shattering within ~1–2 sim-seconds) and emits `asteroid:survived` (`intact: false`). Guest B leaves the engine off until a short test `targetTicks` (e.g., `600` ticks) completes (`intact: true`). Assert both clients rank Guest B #1 and Host A #2, and a duplicate `asteroid:survived` is rejected with `409`.
4. **Reconnect Replay:** Disconnect Guest B's WebSocket mid-round, trigger Host A's finish, reconnect Guest B with `?since=<lastSeq>`, and assert Guest B's standings table reflects Host A's final result.
5. **Offline Single-Player Regression:** Open a third context with no `?room=` and offline network emulation; assert `Generate`, `Space` pause, and `,`/`.` warp all work with zero console errors.
