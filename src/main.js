import { createRenderer } from './render/renderer.js';
import { ClusterView, setStressPalette } from './render/clusterMesh.js';
import { ParticleView } from './render/particles.js';
import { Overlays } from './render/overlays.js';
import { themes, applyTheme } from '../themes.js';
import { createThemeSync } from './color/themeSync.js';
import { parseOklchToOklab, tokenToLinearSrgb } from './color/oklab.js';
import { createUrlSettings, parsers } from './urlSettings.js';

const $ = (id) => document.getElementById(id);

let isPaused = false;
let pausedBeforeContextLoss = false;
let classicMode = false;
let colorMode = 'material';
let lastSnap = null;
let gmul = 1;

const { renderer, scene, camera, controls, applyPalette, setCameraMode, setReducedMotion, resize } =
  createRenderer($('view'), {
    onContextLost() {
      pausedBeforeContextLoss = isPaused;
      $('webgl-banner')?.classList.remove('hidden');
      setSimPaused(true);
    },
    onContextRestored() {
      $('webgl-banner')?.classList.add('hidden');
      if (!pausedBeforeContextLoss && !isAnyModalOpen()) {
        setSimPaused(false);
      }
    },
  });

const reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
if (reducedMotionQuery?.addEventListener) {
  reducedMotionQuery.addEventListener('change', (e) => setReducedMotion(e.matches));
}

const views = new Map();
const particles = new ParticleView(scene);
const overlays = new Overlays(scene);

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
let closeThemeMenu = () => {};
let isThemeMenuOpen = () => false;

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

  closeThemeMenu = closeMenu;
  isThemeMenuOpen = () => menu.classList.contains('open');

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const next = !menu.classList.contains('open');
    menu.classList.toggle('open', next);
    btn.setAttribute('aria-expanded', String(next));
  });

  document.addEventListener('click', (e) => {
    if (!container.contains(e.target)) closeMenu();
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

/* Mode-isolated personal best records in localStorage */
function bestStorageKey(isClassic) {
  return `cognotik:labrek-space-mining:best:${isClassic ? 'classic' : 'signature'}`;
}

function loadBest(isClassic) {
  try {
    const raw = localStorage.getItem(bestStorageKey(isClassic));
    if (!raw) return { bestDv: 0, maxClusters: 1 };
    const parsed = JSON.parse(raw);
    return {
      bestDv: Number.isFinite(parsed?.bestDv) ? parsed.bestDv : 0,
      maxClusters: Number.isFinite(parsed?.maxClusters) ? parsed.maxClusters : 1,
    };
  } catch {
    return { bestDv: 0, maxClusters: 1 };
  }
}

function saveBest(isClassic, best) {
  try {
    localStorage.setItem(bestStorageKey(isClassic), JSON.stringify(best));
  } catch {
    /* ignore storage quota/privacy errors */
  }
}

function updateBestDisplay() {
  const best = loadBest(classicMode);
  const modeLabel = classicMode ? 'Classic 2D' : 'Signature 3D';
  const bestPanel = $('best-panel');
  if (bestPanel) {
    bestPanel.textContent = `mode ${modeLabel}\nmax Δv ${fmt(best.bestDv)} m/s\nmax fragments ${best.maxClusters}`;
  }
  const welcomeBest = $('welcome-best');
  if (welcomeBest) {
    welcomeBest.textContent =
      best.bestDv > 0 || best.maxClusters > 1
        ? `${modeLabel} Best · Δv ${fmt(best.bestDv)} m/s · ${best.maxClusters} fragments`
        : `${modeLabel} · No records yet`;
  }
}

function recordSessionStats(hud) {
  if (!hud) return;
  const dvMag = Math.hypot(...hud.dv);
  const clusters = hud.clusters || 1;
  const best = loadBest(classicMode);
  let changed = false;
  if (dvMag > best.bestDv) {
    best.bestDv = dvMag;
    changed = true;
  }
  if (clusters > best.maxClusters) {
    best.maxClusters = clusters;
    changed = true;
  }
  if (changed) {
    saveBest(classicMode, best);
    updateBestDisplay();
  }
}

const worker = new Worker(new URL('./sim/worker.js', import.meta.url), { type: 'module' });
worker.onerror = (e) => {
  const msg =
    e.message ||
    'worker failed to load (missing vendor/simplex-noise? run node scripts/vendor.mjs)';
  console.error(msg);
  $('survey').textContent = 'Simulation error: ' + msg;
};
worker.onmessage = (e) => {
  const m = e.data;
  if (m.type === 'error') {
    $('survey').textContent = 'Simulation error: ' + m.message;
    log({ tick: '-', type: 'error', message: m.message });
  } else if (m.type === 'survey') {
    gmul = m.gmul;
    showSurvey(m.survey);
  } else if (m.type === 'snap') {
    applySnap(m);
  }
};

function setSimPaused(nextPaused) {
  isPaused = !!nextPaused;
  worker.postMessage({ type: 'setPaused', paused: isPaused });
  const btn = $('btn-pause');
  if (btn) {
    btn.textContent = isPaused ? '▶' : '❚❚';
    btn.setAttribute('aria-label', isPaused ? 'Resume simulation' : 'Pause simulation');
  }
}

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
    classic: {
      key: 'classic',
      default: false,
      parse: parsers.bool,
      serialize: (v) => (v ? '1' : null),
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

function readInitialUrlSettings() {
  const s = urlSettings.read();
  const rawParams = new URLSearchParams(window.location.search);
  if (!s.classic && rawParams.get('mode') === 'classic') {
    s.classic = true;
  }
  return s;
}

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
    classic: classicMode,
    colorMode,
    vel: overlays.show.vel,
    axes: overlays.show.axes,
  };
}

function syncClassicUi() {
  const toggleBtn = $('classic-toggle');
  if (toggleBtn) {
    toggleBtn.setAttribute('aria-pressed', String(classicMode));
    toggleBtn.textContent = classicMode ? 'Classic 2D ✓' : 'Classic 2D';
  }
  const badge = $('classic-badge');
  if (badge) {
    badge.classList.toggle('hidden', !classicMode);
  }
  const sigBtn = $('welcome-mode-signature');
  const clsBtn = $('welcome-mode-classic');
  if (sigBtn && clsBtn) {
    sigBtn.classList.toggle('active', !classicMode);
    sigBtn.setAttribute('aria-checked', String(!classicMode));
    clsBtn.classList.toggle('active', classicMode);
    clsBtn.setAttribute('aria-checked', String(classicMode));
  }
  const desc = $('welcome-mode-desc');
  if (desc) {
    desc.textContent = classicMode
      ? 'Flat 2D cross-section slice (depth=1) · locked overhead view & simple thrust/impact controls'
      : '3D voxel asteroid · free orbit camera & full 3D fracture physics';
  }
  const pauseClassicBtn = $('btn-pause-classic');
  if (pauseClassicBtn) {
    pauseClassicBtn.textContent = classicMode ? 'Switch to Signature 3D' : 'Switch to Classic 2D';
  }
  updateBestDisplay();
}

function applySettingsToUi(s) {
  $('seed').value = s.seed;
  $('cls').value = s.cls;
  if ($('welcome-cls')) $('welcome-cls').value = s.cls;
  $('radius').value = String(s.radius);
  $('gmul').value = String(s.gmul);
  classicMode = !!s.classic;
  colorMode = s.colorMode;
  overlays.show.vel = s.vel;
  overlays.show.axes = s.axes;
  syncClassicUi();
}

function syncUrlSettings() {
  urlSettings.write(readUiSettings());
}

let activeGenKey = '';

function generate({ syncUrl = true } = {}) {
  const s = readUiSettings();
  $('seed').value = s.seed;
  $('radius').value = String(s.radius);
  if ($('welcome-cls')) $('welcome-cls').value = s.cls;
  activeGenKey = `${s.seed}|${s.cls}|${s.radius}|${s.gmul}|${s.classic ? 1 : 0}`;
  if (syncUrl) urlSettings.write(s);
  for (const v of views.values()) v.dispose(scene);
  views.clear();
  setCameraMode(s.classic, s.radius);
  worker.postMessage({
    type: 'init',
    seed: s.seed,
    cls: s.cls,
    radius: s.radius,
    gmul: s.gmul,
    classic: s.classic,
  });
}

function setClassicMode(nextClassic, { regenerate = true } = {}) {
  const next = !!nextClassic;
  if (classicMode === next && !regenerate) return;
  classicMode = next;
  syncClassicUi();
  if (regenerate) {
    generate({ syncUrl: true });
  } else {
    syncUrlSettings();
  }
}

$('gen').onclick = () => generate();
for (const id of ['seed', 'cls', 'radius', 'gmul']) {
  $(id).addEventListener('change', () => {
    if (id === 'cls' && $('welcome-cls')) $('welcome-cls').value = $('cls').value;
    syncUrlSettings();
  });
}

$('classic-toggle')?.addEventListener('click', () => {
  setClassicMode(!classicMode, { regenerate: true });
});

$('welcome-cls')?.addEventListener('change', () => {
  $('cls').value = $('welcome-cls').value;
  generate({ syncUrl: true });
});

document.querySelectorAll('[data-classic-choice]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const next = btn.dataset.classicChoice === '1';
    if (next !== classicMode) {
      setClassicMode(next, { regenerate: true });
    }
  });
});

urlSettings.onNavigate((next) => {
  const rawParams = new URLSearchParams(window.location.search);
  if (!next.classic && rawParams.get('mode') === 'classic') next.classic = true;
  applySettingsToUi(next);
  for (const v of views.values()) v.recolor(colorMode);
  const nextKey = `${next.seed}|${next.cls}|${next.radius}|${next.gmul}|${next.classic ? 1 : 0}`;
  if (nextKey !== activeGenKey) generate({ syncUrl: false });
});

document.querySelectorAll('[data-cmd]').forEach((b) => {
  b.addEventListener('click', () => {
    worker.postMessage({ type: 'cmd', cmd: b.dataset.cmd });
  });
});

function resetCamera() {
  const s = readUiSettings();
  setCameraMode(classicMode, s.radius);
}

$('btn-reset-cam')?.addEventListener('click', resetCamera);
$('btn-mobile-cam')?.addEventListener('click', resetCamera);

/* Modals & Drawer Lifecycle */
const welcomeOverlay = $('welcome-overlay');
const pauseModal = $('pause-modal');
const helpModal = $('help-modal');
let lastFocusEl = null;

function isWelcomeOpen() {
  return !!welcomeOverlay && !welcomeOverlay.classList.contains('hidden');
}

function isPauseOpen() {
  return !!pauseModal && !pauseModal.classList.contains('hidden');
}

function isHelpOpen() {
  return !!helpModal && !helpModal.classList.contains('hidden');
}

function isAnyModalOpen() {
  return isWelcomeOpen() || isPauseOpen() || isHelpOpen();
}

function setMobileDrawer(open) {
  document.body.classList.toggle('drawer-open', open);
  const btn = $('btn-mobile-drawer');
  if (btn) btn.setAttribute('aria-expanded', String(open));
  resize();
}

$('btn-mobile-drawer')?.addEventListener('click', () => {
  setMobileDrawer(!document.body.classList.contains('drawer-open'));
});

function closeWelcome() {
  if (!welcomeOverlay) return;
  welcomeOverlay.classList.add('hidden');
  setSimPaused(false);
}

function openWelcome() {
  if (!welcomeOverlay) return;
  pauseModal?.classList.add('hidden');
  helpModal?.classList.add('hidden');
  setMobileDrawer(false);
  welcomeOverlay.classList.remove('hidden');
  updateBestDisplay();
  $('btn-play')?.focus();
}

function openPause() {
  if (!pauseModal) return;
  lastFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  setSimPaused(true);
  const summary = $('pause-summary');
  if (summary) {
    const s = readUiSettings();
    summary.textContent = `${s.classic ? 'Classic 2D Cross-Section' : 'Signature 3D'} · ${s.cls} · R=${s.radius} m`;
  }
  pauseModal.classList.remove('hidden');
  $('btn-resume')?.focus();
}

function closePause({ resume = true } = {}) {
  if (!pauseModal) return;
  pauseModal.classList.add('hidden');
  if (resume) setSimPaused(false);
  if (lastFocusEl && document.contains(lastFocusEl)) lastFocusEl.focus();
}

let pausedBeforeHelp = false;
function openHelp() {
  if (!helpModal) return;
  lastFocusEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  pausedBeforeHelp = isPaused;
  if (!isWelcomeOpen()) setSimPaused(true);
  helpModal.classList.remove('hidden');
  $('btn-help-ok')?.focus();
}

function closeHelp() {
  if (!helpModal) return;
  helpModal.classList.add('hidden');
  if (!isWelcomeOpen() && !isPauseOpen() && !pausedBeforeHelp) {
    setSimPaused(false);
  }
  if (lastFocusEl && document.contains(lastFocusEl)) lastFocusEl.focus();
}

$('btn-play')?.addEventListener('click', closeWelcome);
$('btn-welcome-help')?.addEventListener('click', openHelp);

$('btn-pause')?.addEventListener('click', () => {
  if (isPauseOpen()) closePause({ resume: true });
  else if (isPaused) setSimPaused(false);
  else openPause();
});

$('btn-resume')?.addEventListener('click', () => closePause({ resume: true }));
$('btn-pause-regen')?.addEventListener('click', () => {
  generate({ syncUrl: true });
  closePause({ resume: true });
});
$('btn-pause-classic')?.addEventListener('click', () => {
  setClassicMode(!classicMode, { regenerate: true });
  closePause({ resume: true });
});
$('btn-pause-help')?.addEventListener('click', openHelp);
$('btn-pause-menu')?.addEventListener('click', openWelcome);

$('btn-help')?.addEventListener('click', () => {
  if (isHelpOpen()) closeHelp();
  else openHelp();
});
$('btn-help-close')?.addEventListener('click', closeHelp);
$('btn-help-ok')?.addEventListener('click', closeHelp);

for (const overlayEl of [pauseModal, helpModal]) {
  overlayEl?.addEventListener('click', (e) => {
    if (e.target === overlayEl) {
      if (overlayEl === helpModal) closeHelp();
      else if (overlayEl === pauseModal) closePause({ resume: true });
    }
  });
}

/* Auto-pause on background tab */
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !isPaused && !isWelcomeOpen()) {
    openPause();
  }
});

function applySnap(s) {
  lastSnap = s;
  isPaused = !!s.paused;
  const pauseBtn = $('btn-pause');
  if (pauseBtn) {
    pauseBtn.textContent = isPaused ? '▶' : '❚❚';
    pauseBtn.setAttribute('aria-label', isPaused ? 'Resume simulation' : 'Pause simulation');
  }
  const sel = s.clusters.find((c) => s.hud && c.id === s.hud.id);
  const origin = sel ? sel.X : [0, 0, 0];
  const alive = new Set();
  for (const c of s.clusters) {
    alive.add(c.id);
    let v = views.get(c.id);
    if (!v) {
      v = new ClusterView(scene);
      views.set(c.id, v);
    }
    let recolor = false;
    if (c.voxels) {
      v.setVoxels(c.voxels);
      recolor = true;
    }
    if (c.stress) {
      v.stress = c.stress;
      if (colorMode === 'stress') recolor = true;
    }
    if (recolor) v.recolor(colorMode);
    v.setTransform(c.X, c.q, origin);
  }
  for (const [id, v] of views) {
    if (!alive.has(id)) {
      v.dispose(scene);
      views.delete(id);
    }
  }
  particles.update(s.particles, origin);
  overlays.update(s, sel, origin);
  const d = Math.floor(s.time / 86400);
  const hms = new Date((s.time % 86400) * 1000).toISOString().slice(11, 19);
  $('time').textContent = `T+${d}d ${hms}  ×${s.warp}${s.paused ? ' PAUSED' : ''}`;
  if (s.hud) {
    showHud(s.hud);
    recordSessionStats(s.hud);
  }
  for (const ev of s.events) log(ev);
}

const fmt = (x, d = 3) =>
  Math.abs(x) >= 1e4 || (Math.abs(x) < 1e-2 && x !== 0) ? x.toExponential(d - 1) : x.toFixed(d);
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
    `class ${s.cls}  seed ${s.seed}${s.classic ? '  [2D slice]' : ''}\nmass ${fmt(s.mass)} kg (${s.voxels} voxels)\n` +
    `dims ${s.dims.map((x) => x.toFixed(0)).join('×')} m\nspin ${(s.period / 3600).toFixed(2)} h\n` +
    `breakup ${(s.breakup / 3600).toFixed(2)} h\nescape ${fmt(s.escape * 100)} cm/s\n` +
    Object.entries(s.materials)
      .map(([k, v]) => `${k}: ${v}`)
      .join('  ');
}
function log(ev) {
  const div = document.createElement('div');
  const { tick, type, ...rest } = ev;
  if (type === 'error') div.className = 'log-error';
  div.textContent = `[${tick}] ${type} ${JSON.stringify(rest)}`;
  $('log').prepend(div);
  while ($('log').childElementCount > 200) $('log').lastChild.remove();
}

function isEditableTarget(el) {
  if (!el || !(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || el.isContentEditable;
}

addEventListener('keydown', (e) => {
  // Never swallow browser shortcuts (Ctrl/Cmd/Alt) or <cognotik-game-bar> Alt+G
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  if (e.key === 'Escape') {
    if (isEditableTarget(document.activeElement)) {
      document.activeElement.blur();
      return;
    }
    if (isThemeMenuOpen()) {
      closeThemeMenu();
      return;
    }
    if (isHelpOpen()) {
      closeHelp();
      return;
    }
    if (document.body.classList.contains('drawer-open')) {
      setMobileDrawer(false);
      return;
    }
    if (isPauseOpen()) {
      closePause({ resume: true });
      return;
    }
    if (isWelcomeOpen()) {
      closeWelcome();
      return;
    }
    openPause();
    return;
  }

  if (isEditableTarget(e.target) || isEditableTarget(document.activeElement)) return;

  if (e.key === '?' || e.key === 'F1') {
    e.preventDefault();
    if (isHelpOpen()) closeHelp();
    else openHelp();
    return;
  }

  if (isWelcomeOpen()) {
    if (e.key === 'Enter' || e.key === ' ') {
      const active = document.activeElement;
      if (!active || active === document.body || active === $('btn-play')) {
        e.preventDefault();
        closeWelcome();
      }
    }
    return;
  }

  if (isHelpOpen()) return;

  if (isPauseOpen()) {
    if (e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      closePause({ resume: true });
    }
    return;
  }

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
  } else if (e.key === ' ' || e.key === 'p' || e.key === 'P') {
    setSimPaused(!isPaused);
    e.preventDefault();
  } else if (e.key === ',') {
    worker.postMessage({ type: 'warp', dir: -1 });
  } else if (e.key === '.') {
    worker.postMessage({ type: 'warp', dir: 1 });
  } else if (e.key === 'f' || e.key === 'F') {
    resetCamera();
  } else if (e.key === 'c' || e.key === 'C') {
    setClassicMode(!classicMode, { regenerate: true });
  }
});

let xrSession = null;
let xrLastTime = performance.now();

function frame(now = performance.now()) {
  const dt = Math.min(0.05, (now - xrLastTime) / 1000);
  xrLastTime = now;
  if (controls.enabled) controls.update();
  if (xrSession) xrSession.update(dt);
  renderer.render(scene, camera);
}

const initialSettings = readInitialUrlSettings();
applySettingsToUi(initialSettings);
renderer.setAnimationLoop(frame);
generate({ syncUrl: false });

const bootParams = new URLSearchParams(window.location.search);
const bypassWelcome = bootParams.get('autostart') === '1' || bootParams.has('room');
if (bypassWelcome) {
  closeWelcome();
} else {
  $('btn-play')?.focus();
}

// ---- WebXR (Lazy-loaded via CognotikXR) ----------------------------------
async function enterLabrekXR(ctx = {}) {
  const { CognotikXR } = await import('cognotik-xr');
  closeWelcome();
  const contentObjects = scene.children.filter((c) => !c.isLight && c.name !== 'cognotik-xr-root');
  xrSession = await CognotikXR.start({
    renderer,
    scene,
    camera,
    controls,
    contentObjects,
    tabletopSizeMeters: 0.72,
    tabletopHeightMeters: 1.05,
    tabletopDistanceMeters: -0.82,
    simulator: Boolean(ctx.simulator),
    hud: {
      controls: [
        { id: 'pause', label: 'Play/Pause', onClick: () => setSimPaused(!isPaused) },
        {
          id: 'color',
          label: 'Stress View',
          onClick: () => {
            colorMode = colorMode === 'material' ? 'stress' : 'material';
            for (const v of views.values()) v.recolor(colorMode);
          },
        },
        { id: 'gen', label: 'Regenerate', onClick: () => generate({ syncUrl: false }) },
      ],
    },
    onSessionEnd: () => {
      xrSession = null;
    },
  });
  return xrSession;
}

if (window.CognotikGameBar && typeof window.CognotikGameBar.registerXR === 'function') {
  window.CognotikGameBar.registerXR({
    enter: enterLabrekXR,
    exit: () => xrSession && xrSession.end(),
  });
}
document.addEventListener('cognotik:xrrequest', (ev) => {
  enterLabrekXR((ev && ev.detail) || {}).catch((err) =>
    console.warn('[labrek-space-mining XR]', err)
  );
});
