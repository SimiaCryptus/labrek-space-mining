import { createRenderer } from './render/renderer.js';
import { ClusterView, setStressPalette } from './render/clusterMesh.js';
import { ParticleView } from './render/particles.js';
import { Overlays } from './render/overlays.js';
import { themes, applyTheme } from '../themes.js';
import { createThemeSync } from './color/themeSync.js';
import { parseOklchToOklab, tokenToLinearSrgb } from './color/oklab.js';
import { createUrlSettings, parsers } from './urlSettings.js';

const $ = (id) => document.getElementById(id);
const { renderer, scene, camera, controls, applyPalette } = createRenderer($('view'));
const views = new Map();
const particles = new ParticleView(scene);
const overlays = new Overlays(scene);
let colorMode = 'material', lastSnap = null, gmul = 1;

const themesById = new Map(themes.map((t) => [t.id, t]));

function buildScenePalette(themeId) {
  const entry = themesById.get(themeId) || themes[0];
  const tok = entry.tokens;
  return {
    isLight: entry.colorScheme === 'light',
    canvas: tokenToLinearSrgb(tok['--color-canvas']),
    sceneAmbient: tokenToLinearSrgb(tok['--color-scene-ambient']),
    sceneSun: tokenToLinearSrgb(tok['--color-scene-sun']),
    particleDust: tokenToLinearSrgb(tok['--color-particle-dust']),
    warning: tokenToLinearSrgb(tok['--color-warning']),
    success: tokenToLinearSrgb(tok['--color-success']),
    overlayMomentum: tokenToLinearSrgb(tok['--color-overlay-momentum']),
    overlayVel: tokenToLinearSrgb(tok['--color-overlay-vel']),
    stressLowLab: parseOklchToOklab(tok['--color-stress-low']),
    stressMidLab: parseOklchToOklab(tok['--color-stress-mid']),
    stressOver: tokenToLinearSrgb(tok['--color-stress-over']),
  };
}

let updatePickerUI = () => {};

const themeSync = createThemeSync({
  gameId: 'labrek-space-mining',
  themes,
  onApply(themeId) {
    applyTheme(themeId);
    const palette = buildScenePalette(themeId);
    applyPalette(palette);
    particles.applyPalette(palette);
    overlays.applyPalette(palette);
    setStressPalette(palette);
    if (colorMode === 'stress') {
      for (const v of views.values()) v.recolor(colorMode);
    }
    updatePickerUI(themeId);
  },
});

function initThemePicker(container) {
  if (!container) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'theme-picker-btn';
  btn.setAttribute('aria-haspopup', 'menu');
  btn.setAttribute('aria-expanded', 'false');

  const btnSwatches = document.createElement('span');
  btnSwatches.className = 'theme-swatches';
  const btnLabel = document.createElement('span');
  btn.append(btnSwatches, btnLabel);

  const menu = document.createElement('div');
  menu.className = 'theme-picker-menu';
  menu.setAttribute('role', 'menu');

  const optionEls = new Map();
  for (const t of themes) {
    const opt = document.createElement('button');
    opt.type = 'button';
    opt.className = 'theme-option';
    opt.setAttribute('role', 'menuitemradio');
    opt.dataset.themeOption = t.id;

    const label = document.createElement('span');
    label.textContent = t.label;

    const dots = document.createElement('span');
    dots.className = 'theme-swatches';
    for (const color of [t.swatches.canvas, t.swatches.brand, t.swatches.accent]) {
      const dot = document.createElement('span');
      dot.className = 'theme-swatch-dot';
      dot.style.background = color;
      dots.appendChild(dot);
    }

    opt.append(label, dots);
    opt.addEventListener('click', () => {
      themeSync.select(t.id);
      closeMenu();
    });
    menu.appendChild(opt);
    optionEls.set(t.id, opt);
  }

  function closeMenu() {
    menu.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
  }

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const next = !menu.classList.contains('open');
    menu.classList.toggle('open', next);
    btn.setAttribute('aria-expanded', String(next));
  });

  document.addEventListener('click', (e) => {
    if (!container.contains(e.target)) closeMenu();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
  });

  updatePickerUI = (activeId) => {
    const active = themesById.get(activeId) || themes[0];
    btnLabel.textContent = active.label;
    btnSwatches.replaceChildren();
    for (const color of [active.swatches.canvas, active.swatches.brand, active.swatches.accent]) {
      const dot = document.createElement('span');
      dot.className = 'theme-swatch-dot';
      dot.style.background = color;
      btnSwatches.appendChild(dot);
    }
    for (const [id, el] of optionEls) {
      el.setAttribute('aria-checked', String(id === active.id));
    }
  };

  container.append(btn, menu);
  updatePickerUI(themeSync.getTheme());
}

initThemePicker($('theme-picker'));

const worker = new Worker(new URL('./sim/worker.js', import.meta.url), { type: 'module' });
worker.onerror = (e) => {
  const msg = e.message || 'worker failed to load (missing vendor/simplex-noise? run node scripts/vendor.mjs)';
  console.error(msg); $('survey').textContent = 'Simulation error: ' + msg;
};
worker.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'error') { $('survey').textContent = 'Simulation error: ' + m.message; log({ tick: '-', type: 'error', message: m.message }); }
  else if (m.type === 'survey') { gmul = m.gmul; showSurvey(m.survey); }
  else if (m.type === 'snap') applySnap(m);
};

const ASTEROID_CLASSES = ['rubble', 'monolith', 'stratified', 'cometary', 'metal', 'binary'];
const urlSettings = createUrlSettings({
  schema: {
    seed: {
      key: 'seed',
      default: 'labrek-1',
      parse: (raw) => raw.trim() || 'labrek-1',
    },
    cls: {
      key: 'class',
      default: 'rubble',
      parse: parsers.enumOf(ASTEROID_CLASSES, 'rubble'),
    },
    radius: {
      key: 'radius',
      default: 24,
      parse: parsers.int(8, 60, 24),
    },
    gmul: {
      key: 'g',
      default: 1,
      parse: (raw) => {
        const n = Number.parseInt(raw, 10);
        return n === 10 || n === 100 ? n : 1;
      },
    },
    colorMode: {
      key: 'view',
      default: 'material',
      parse: parsers.enumOf(['material', 'stress'], 'material'),
    },
    vel: {
      key: 'vel',
      default: false,
      parse: parsers.bool,
      serialize: (v) => (v ? '1' : null),
    },
    axes: {
      key: 'axes',
      default: false,
      parse: parsers.bool,
      serialize: (v) => (v ? '1' : null),
    },
  },
});

function readUiSettings() {
  const seed = $('seed').value.trim() || 'labrek-1';
  const cls = ASTEROID_CLASSES.includes($('cls').value) ? $('cls').value : 'rubble';
  const rawRadius = Number.parseInt($('radius').value, 10);
  const radius = Number.isFinite(rawRadius) ? Math.min(60, Math.max(8, rawRadius)) : 24;
  const rawG = Number.parseInt($('gmul').value, 10);
  const gmulVal = rawG === 10 || rawG === 100 ? rawG : 1;
  return {
    seed,
    cls,
    radius,
    gmul: gmulVal,
    colorMode,
    vel: overlays.show.vel,
    axes: overlays.show.axes,
  };
}

function applySettingsToUi(s) {
  $('seed').value = s.seed;
  $('cls').value = s.cls;
  $('radius').value = String(s.radius);
  $('gmul').value = String(s.gmul);
  colorMode = s.colorMode;
  overlays.show.vel = s.vel;
  overlays.show.axes = s.axes;
}

function syncUrlSettings() {
  urlSettings.write(readUiSettings());
}

let activeGenKey = '';

function generate({ syncUrl = true } = {}) {
  const s = readUiSettings();
  $('seed').value = s.seed;
  $('radius').value = String(s.radius);
  activeGenKey = `${s.seed}|${s.cls}|${s.radius}|${s.gmul}`;
  if (syncUrl) urlSettings.write(s);
  for (const v of views.values()) v.dispose(scene);
  views.clear();
  worker.postMessage({ type: 'init', seed: s.seed, cls: s.cls, radius: s.radius, gmul: s.gmul });
}
$('gen').onclick = () => generate();
for (const id of ['seed', 'cls', 'radius', 'gmul']) {
  $(id).addEventListener('change', syncUrlSettings);
}
urlSettings.onNavigate((next) => {
  applySettingsToUi(next);
  for (const v of views.values()) v.recolor(colorMode);
  const nextKey = `${next.seed}|${next.cls}|${next.radius}|${next.gmul}`;
  if (nextKey !== activeGenKey) generate({ syncUrl: false });
});
document.querySelectorAll('[data-cmd]').forEach((b) => (b.onclick = () => worker.postMessage({ type: 'cmd', cmd: b.dataset.cmd })));

function applySnap(s) {
  lastSnap = s;
  const sel = s.clusters.find((c) => s.hud && c.id === s.hud.id);
  const origin = sel ? sel.X : [0, 0, 0];
  const alive = new Set();
  for (const c of s.clusters) {
    alive.add(c.id);
    let v = views.get(c.id);
    if (!v) { v = new ClusterView(scene); views.set(c.id, v); }
    let recolor = false;
    if (c.voxels) { v.setVoxels(c.voxels); recolor = true; }
    if (c.stress) { v.stress = c.stress; if (colorMode === 'stress') recolor = true; }
    if (recolor) v.recolor(colorMode);
    v.setTransform(c.X, c.q, origin);
  }
  for (const [id, v] of views) if (!alive.has(id)) { v.dispose(scene); views.delete(id); }
  particles.update(s.particles, origin);
  overlays.update(s, sel, origin);
  const d = Math.floor(s.time / 86400), hms = new Date((s.time % 86400) * 1000).toISOString().slice(11, 19);
  $('time').textContent = `T+${d}d ${hms}  ×${s.warp}${s.paused ? ' PAUSED' : ''}`;
  if (s.hud) showHud(s.hud);
  for (const ev of s.events) log(ev);
}

const fmt = (x, d = 3) => (Math.abs(x) >= 1e4 || (Math.abs(x) < 1e-2 && x !== 0) ? x.toExponential(d - 1) : x.toFixed(d));
function showHud(h) {
  $('insp').textContent =
    `cluster #${h.id}\nmass ${fmt(h.M)} kg\nvoxels ${h.n}\nradius ${fmt(h.rad)} m\n` +
    `spin period ${(h.period / 3600).toFixed(2)} h\nω ${h.w.map((x) => fmt(x)).join(', ')}\n` +
    `v_esc ${fmt(h.vesc * 100)} cm/s\nclusters ${h.clusters}  particles ${h.particles}\n` +
    `gravity grid ${h.grid ? 'yes' : 'no'}${h.gridBuilding ? ' (building)' : ''}\n|L| ${fmt(Math.hypot(...h.L))}\n` +
    `Δv booked ${fmt(Math.hypot(...h.dv))} m/s${gmul !== 1 ? '\n⚠ unphysical G×' + gmul : ''}`;
}
function showSurvey(s) {
  $('survey').textContent =
    `class ${s.cls}  seed ${s.seed}\nmass ${fmt(s.mass)} kg (${s.voxels} voxels)\n` +
    `dims ${s.dims.map((x) => x.toFixed(0)).join('×')} m\nspin ${(s.period / 3600).toFixed(2)} h\n` +
    `breakup ${(s.breakup / 3600).toFixed(2)} h\nescape ${fmt(s.escape * 100)} cm/s\n` +
    Object.entries(s.materials).map(([k, v]) => `${k}: ${v}`).join('  ');
}
function log(ev) {
  const div = document.createElement('div');
  const { tick, type, ...rest } = ev;
  if (type === 'error') div.className = 'log-error';
  div.textContent = `[${tick}] ${type} ${JSON.stringify(rest)}`;
  $('log').prepend(div);
  while ($('log').childElementCount > 200) $('log').lastChild.remove();
}

addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
  if (e.key === '1' || e.key === '2') {
    colorMode = e.key === '1' ? 'material' : 'stress';
    for (const v of views.values()) v.recolor(colorMode);
    syncUrlSettings();
  } else if (e.key === '4') {
    overlays.show.vel = !overlays.show.vel;
    syncUrlSettings();
  } else if (e.key === '6') {
    overlays.show.axes = !overlays.show.axes;
    syncUrlSettings();
  }
  else if (e.key === ' ') { worker.postMessage({ type: 'pause' }); e.preventDefault(); }
  else if (e.key === ',') worker.postMessage({ type: 'warp', dir: -1 });
  else if (e.key === '.') worker.postMessage({ type: 'warp', dir: 1 });
  else if (e.key === 'f' || e.key === 'F') controls.target.set(0, 0, 0);
});

function frame() {
  requestAnimationFrame(frame);
  controls.update();
  renderer.render(scene, camera);
}
applySettingsToUi(urlSettings.read());
frame();
generate({ syncUrl: false });
