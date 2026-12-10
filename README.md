# Labrek Space Mining

**The asteroid is a ship you didn't build — and it doesn't want to be one.**

## What is this?

Labrek Space Mining is a 3D space-physics sandbox in your browser where you experiment with small, tumbling asteroids floating in near-weightless space. On screen, you see a rotating 3D asteroid built from hundreds of individual rock blocks, alongside a live readout panel, an asteroid survey, an event log, and a row of hands-on test buttons.

Pick a seed word, asteroid type, size, and gravity strength to build a fresh rock — anything from a loose rubble pile or a peanut-shaped two-lobed rock to a solid boulder, icy comet chunk, or dense metal fragment. Then put it to the test: bolt on a rocket thruster and fire it, spin the asteroid faster until it starts to fly apart, hurl a boulder into its surface, or kick up a burst of dust, and watch how the rock bends, cracks, recoils, and drifts.

There is no timer and no fail screen. A good run is whatever experiment you want to try — seeing how much rocket push a rubble pile can take before it rips apart, finding the exact spin speed where a two-lobed asteroid splits into two tumbling halves, or watching a boulder hit send surface dust and gravel drifting slowly into space.

## The idea in brief

Most space games treat asteroids as solid scenery or easy piles of treasure. Labrek treats them as what real small asteroids actually are: fragile, loosely held heaps of rock and dust in near-weightlessness. On an asteroid only a few dozen metres wide, gravity is a tiny fraction of Earth's — kick a pebble a little too hard and it floats away forever.

The central rule is that **physics is the game**. Nothing breaks on cue; every crack and tumble comes straight from weight, gravity, grip, and recoil:

- Every 2-metre block has real weight and material strength, and every floating chunk pulls gently on every other chunk with its own gravity.
- Every push pushes back. Firing a rocket shoves the rock it is bolted to, and throwing a boulder knocks the asteroid in return.
- Blocks stay stuck together only while the force on them stays below what the rock can hold. Push too hard and the rock snaps, splitting into separate tumbling chunks and loose drifting debris.

That leads to Labrek's signature surprise: bolt an unbraced rocket onto a loose rubble pile and the blast tears the pile apart around the nozzle; try the exact same burn on a solid boulder or dense metal chunk and the whole asteroid accelerates together.

## Why it's interesting

- **Watching things break is half the fun.** Cracks, spin breakups, boulder craters, and drifting dust clouds happen naturally from the simulation rather than canned animations. The readout panel and bottom event log track every split so you can see what gave way and why.
- **True weightless feel.** Gravity is a tiny fraction of Earth's, so broken chunks drift, tumble, and wobble naturally instead of snapping to cartoon paths. If you want faster collisions and settling, you can boost gravity (`G×10` or `G×100`) and compare.
- **Six distinct asteroid types.** Build a **Rubble pile**, solid **Monolith**, layered **Stratified** rock, icy **Cometary** body, dense **Metal fragment**, or two-lobed **Contact binary**, and compare how each one handles the exact same rocket burn or spin-up.
- **Live stress & motion views.** Switch between rock-material colors and a live stress heat map to see where the rock is straining under load, or turn on arrows showing which way pieces are drifting and spinning.
- **Repeatable and shareable.** Every asteroid is built from a short text seed, so the same seed and settings always recreate the exact same rock and experiment.

## Who might enjoy this

- Curious tinkerers who enjoy poking a live sandbox with extreme tests to see what holds together and what shatters.
- Fans of space, astronomy, and physics toys who like experimenting with rockets, collisions, and weightless motion.
- Students, teachers, and anyone who wants an intuitive, hands-on feel for weak gravity, spinning bodies, and how objects push back.
- Players looking for a relaxed, open-ended space toy with no timer, no score pressure, and plenty of satisfying chain reactions.

## Playing a game

Labrek runs right in any modern desktop or mobile browser — no installs, accounts, or downloads required.

### Building an asteroid (top bar)

- **Seed:** Any word or label (default `labrek-1`) so you can recreate the exact same rock later.
- **Class:** Choose between `Rubble pile`, `Monolith`, `Stratified`, `Cometary`, `Metal fragment`, and `Contact binary`.
- **Radius:** Set the asteroid's radius from `8` to `60 m`.
- **G×:** Keep realistic `1×` weak gravity, or boost it to `10×` or `100×` to speed up settling and collisions.
- Click **Generate** to build the rock and inspect its size, weight, spin rate, escape speed, and material mix in the **Survey** panel.

### Test actions (left panel)

- **Mount 50 kN engine (bare):** Bolt an unbraced rocket thruster onto the surface and fire it.
- **Engine off:** Cut the rocket to watch the resulting drift, spin, or breakup.
- **Spin up ×1.25:** Boost the asteroid's spin speed by 25% per click to test when it flies apart.
- **Throw boulder:** Launch a rock into the asteroid to watch cratering, spray, and recoil.
- **Dust burst:** Release a puff of fine dust to watch it drift slowly through space.

### Camera & keyboard shortcuts

- **Orbit / Zoom:** Drag in the 3D view to orbit around the active chunk, scroll to zoom, and press **F** to re-center the camera.
- **Views:** Press **1** for material colors, **2** for the live stress view, **4** to toggle drift-speed arrows, and **6** to toggle spin axes.
- **Time control:** Press **Space** to pause or resume, and **,** or **.** to slow down or speed up time.

### Shareable URLs & themes

Your asteroid seed, class, radius, gravity setting, and active views are automatically saved in the page URL, so you can bookmark or share any exact setup with a single link. Color themes can be switched from the top-right theme picker or the Cognotik game bar and stay synced across the site.

## Have an idea? Make it real on GitHub

This game is open source on [GitHub](https://github.com/Simiacryptus/labrek-space-mining). Whether you spotted a bug, want to share feedback, have an idea for a new asteroid type, tool, or challenge mode, or want to fork the project and turn your own twist into a playable version, you're warmly invited to jump in — opening an issue with a rough idea (no coding required!) is just as welcome as a pull request.
