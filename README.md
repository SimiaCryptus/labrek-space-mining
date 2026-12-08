# Labrek Space Mining

**The asteroid is a ship you didn't build — and it doesn't want to be one.**

## What is this?

Labrek Space Mining is a browser-based microgravity physics sandbox about working with small, spinning, self-gravitating asteroids. On screen, you see a 3D voxel asteroid tumbling in space alongside a live physics inspector, an asteroid survey, an event log, and a set of experimental actions.

Pick a seed, asteroid class, radius, and gravity multiplier to generate a fresh body — anything from a loose rubble pile or contact binary to a dense metal fragment or icy cometary rock. Then put it under load: bolt on a 50 kN engine and fire it bare, spin the body up toward its breakup limit, throw a boulder into the surface, or trigger a dust burst, and watch how real stress, fracture, recoil, and mutual gravity respond.

There is no timer and no fail screen. A good run is whatever experiment you set out to test — seeing how much thrust a rubble pile can survive before it shears apart, finding the exact spin rate where a contact binary separates into two tumbling lobes, or watching a boulder impact scatter regolith into slow, drifting clouds.

## The idea in brief

Most space games treat asteroids as static scenery or convenient piles of ore. Labrek treats them as what real small asteroids are: fragile, weakly bound heaps of rock and dust in near-weightlessness. On a body a few dozen metres across, surface gravity is a tiny fraction of Earth's and escape speed can be just a few centimetres per second. A pebble kicked too hard simply leaves forever.

The central rule is that **physics is the game**. Nothing happens because a script says so; every outcome comes from mass, gravity, force, friction, and cohesion:

- Every 2-metre voxel has mass and material properties, and every rigid cluster pulls gravitationally on every other cluster.
- Every push has an equal push back. Firing an engine shoves the rock it is bolted to, and throwing a boulder imparts recoil.
- Voxels stay locked together only while local forces remain below their cohesion and friction limits. Exceed a limit and bonds snap, splitting the rock into independent tumbling clusters and loose debris particles.

That produces Labrek's signature lesson: bolt a bare 50 kN rocket onto a loose rubble pile and the pile tears itself apart around the nozzle; try the same burn on a solid monolith or dense metal fragment and the whole asteroid accelerates together.

## Why it's interesting

- **Failure is the spectacle.** Fragmentation, spin-up breakup, boulder impacts, and drifting debris clouds emerge directly from the simulation rather than canned animations. The inspector and bottom event log record every fracture and separation so you can trace what broke and why.
- **Real microgravity feel.** Gravity is a thousandth of a thousandth of Earth's, so fragments drift, tumble, precess, and wobble around their true inertia axes instead of snapping to cartoon trajectories. If you want faster-paced collisions, you can crank up the gravity multiplier (`G×10` or `G×100`) to compare.
- **Six distinct asteroid classes.** Generate a **Rubble pile**, **Monolith**, **Stratified** body, **Cometary** rock, **Metal fragment**, or two-lobed **Contact binary**, and compare how their internal structure and strength respond to the exact same engine burn or spin-up.
- **Diagnostic physics overlays.** Switch between material coloring and live per-voxel structural stress, or toggle relative velocity vectors and the body's rotation and angular-momentum axes to see loads travel through the rock in real time.
- **Deterministic and shareable.** Asteroids are generated from a seed and simulated deterministically, so the same seed and settings always produce the same rock.

## Who might enjoy this

- Fans of orbital-mechanics, physics-sandbox, and space-engineering games who love understanding *why* a structure holds or fails.
- Students, educators, and curious minds wanting an intuitive, hands-on feel for microgravity, angular momentum, escape speed, and structural load.
- Space enthusiasts interested in real rubble-pile asteroids, asteroid mining, and planetary-defence deflection challenges.
- Sandbox tinkerers who enjoy poking a live simulation with extreme inputs and watching emergent fractures unfold.

## Playing a game

Labrek runs directly in any modern desktop or mobile browser with WebGL2 — no installs, accounts, or downloads required.

### Generating an asteroid (top bar)

- **Seed:** Any text string (default `labrek-1`) for repeatable generation.
- **Class:** Choose between `Rubble pile`, `Monolith`, `Stratified`, `Cometary`, `Metal fragment`, and `Contact binary`.
- **Radius:** Set body radius from `8` to `60 m`.
- **G×:** Keep realistic `1×` microgravity, or boost gravity to `10×` or `100×` to speed up settling and impacts.
- Click **Generate** to build the body and view its mass, dimensions, spin period, breakup period, escape speed, and material breakdown in the **Survey** panel.

### Test actions (left panel)

- **Mount 50 kN engine (bare):** Attach an unbraced rocket thruster and fire it into the rock.
- **Engine off:** Cut thrust to observe the resulting drift, spin, or fragmentation.
- **Spin up ×1.25:** Increase angular velocity by 25% per click to test rotational breakup.
- **Throw boulder:** Launch a projectile into the asteroid to study impact cratering and recoil.
- **Dust burst:** Eject a plume of fine particles to watch microgravity dispersion.

### Camera & keyboard shortcuts

- **Orbit / Zoom:** Drag in the 3D viewport to orbit around the active cluster, scroll to zoom, and press **F** to re-focus the camera.
- **Overlays:** Press **1** for material view, **2** for live stress view, **4** to toggle relative velocity vectors, and **6** to toggle spin and angular-momentum axes.
- **Time control:** Press **Space** to pause or resume, and **,** or **.** to slow down or speed up time warp.

### Shareable URLs & themes

Your asteroid seed, class, radius, gravity multiplier, and active view/overlay settings are automatically synced into the page URL, so you can bookmark or share any exact setup with a single link. Color themes can be switched from either the top-right theme picker or the Cognotik game bar and stay synced across the catalog.
