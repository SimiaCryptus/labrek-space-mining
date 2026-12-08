// ThemeCAD theme module for Labrek Space Mining — open in https://pcad.cognotik.com/
// or solve directly with: npm run solve:theme
export default {
  project: 'Labrek Space Mining',

  output: {
    css: 'tokens.css',
    manifest: 'themes.js',
    prefix: 'color-',
    format: 'oklch',
    scope: ':root',
    switchMode: ['attribute', 'class'],
    defaultTheme: 'mainMenu',
    fallback: false,
  },

  pcad: `# Labrek Space Mining — parametric OKLab color system
# 8 Canonical Core Cognotik themes, 14 Core UI Tokens + 3D orbital scene tokens.
space oklab
units none deg
gamut srgb

var canvasL    = 0.16  locked
var canvasC    = 0.025 locked
var canvasH    = 252   locked
var brandL     = 0.78  locked
var brandC     = 0.13  locked
var brandH     = 238   locked
var stepL      = 0.055 locked
var hoverStep  = 0.07  locked
var textL      = 0.92  locked
var mutedL     = 0.75  locked
var borderL    = 0.52  locked
var accentDH   = 155   locked
var accentC    = 0.14  locked
var accentL    = 0.80  locked
var onAccentL  = 0.16  locked
var onBrandL   = 0.16  locked
var statusL    = 0.80  locked
var overlayL   = 0.80  locked
var dustL      = 0.72  locked
var stressOverL = 0.96 locked
var ambientL   = 0.42  locked
var sunL       = 0.97  locked

# orientation references (not exported)
point readingGray at oklch(86% 0.02 245)  orientation
point dangerRef   at oklch(78% 0.16 25)   orientation
point warningRef  at oklch(82% 0.15 78)   orientation
point successRef  at oklch(80% 0.15 148)  orientation
point velRef      at oklch(80% 0.14 225)  orientation
point momRef      at oklch(78% 0.16 330)  orientation
point sLowRef     at oklch(68% 0.15 250)  orientation
point sMidRef     at oklch(76% 0.16 55)   orientation

# primary tokens
point canvas          at oklch(16% 0.025 252) derived
point brand           at oklch(78% 0.13 238)  derived

# 14 Core UI Tokens
point surface1        at oklch(22% 0.025 258) derived
point surface2        at oklch(28% 0.025 264) derived
point text            at oklch(92% 0.02 245)  derived
point textMuted       at oklch(75% 0.02 245)  derived
point border          at oklch(52% 0.05 245)  derived
point brandHover      at oklch(85% 0.13 238)  derived
point accent          at oklch(80% 0.14 33)   derived
point onAccent        at oklch(16% 0.02 33)   derived
point onBrand         at oklch(16% 0.02 238)  derived
point link            at oklch(78% 0.13 238)  derived
point success         at oklch(80% 0.15 148)  derived
point warning         at oklch(82% 0.15 78)   derived
point danger          at oklch(78% 0.16 25)   derived

# 3D scene & orbital telemetry tokens
point sceneAmbient    at oklch(42% 0.03 252)  derived
point sceneSun        at oklch(97% 0.03 82)   derived
point particleDust    at oklch(72% 0.04 75)   derived
point overlayVel      at oklch(80% 0.14 225)  derived
point overlayMomentum at oklch(78% 0.16 330)  derived
point stressLow       at oklch(68% 0.15 250)  derived
point stressMid       at oklch(76% 0.16 55)   derived
point stressOver      at oklch(96% 0.01 245)  derived

# anchor targets (soft in L so contrast + gamut win; strong in C/H)
L canvas = canvasL weight 0.6
C canvas = canvasC weight 6
H canvas = canvasH weight 5
L brand  = brandL  weight 0.6
C brand  = brandC  weight 4
H brand  = brandH  weight 5

# strict sRGB gamut enforcement on all exported tokens
gamut canvas          <= 0 weight 30
gamut brand           <= 0 weight 30
gamut surface1        <= 0 weight 30
gamut surface2        <= 0 weight 30
gamut text            <= 0 weight 30
gamut textMuted       <= 0 weight 30
gamut border          <= 0 weight 30
gamut brandHover      <= 0 weight 30
gamut accent          <= 0 weight 30
gamut onAccent        <= 0 weight 30
gamut onBrand         <= 0 weight 30
gamut link            <= 0 weight 30
gamut success         <= 0 weight 30
gamut warning         <= 0 weight 30
gamut danger          <= 0 weight 30
gamut sceneAmbient    <= 0 weight 30
gamut sceneSun        <= 0 weight 30
gamut particleDust    <= 0 weight 30
gamut overlayVel      <= 0 weight 30
gamut overlayMomentum <= 0 weight 30
gamut stressLow       <= 0 weight 30
gamut stressMid       <= 0 weight 30
gamut stressOver      <= 0 weight 30

# chromatic surface ramp
dL canvas surface1   = stepL weight 2.5
dL surface1 surface2 = stepL weight 2.5
distance canvas surface1   >= 0.04 weight 5
distance surface1 surface2 >= 0.04 weight 5
dH canvas surface1   = 6 weight 0.5
dH surface1 surface2 = 6 weight 0.5
lock C canvas surface1 surface2 weight 1.2

# reading family
lock H readingGray text textMuted
lock C readingGray text textMuted weight 1.5
L text      = textL  weight 0.3
L textMuted = mutedL weight 0.3
contrast text canvas        >= 7   weight 5
contrast text surface1      >= 5.5 weight 4
contrast text surface2      >= 4.5 weight 4
contrast textMuted canvas   >= 4.5 weight 4
contrast textMuted surface1 >= 4   weight 3
contrast textMuted surface2 >= 3.5 weight 3

# borders, brand, brandHover, link, accent
lock H brand border weight 1.2
C border = 0.06 weight 1.2
L border = borderL weight 0.3
contrast border canvas >= 3 weight 3

contrast brand canvas >= 4.5 weight 4
dL brand brandHover = hoverStep weight 1.5
lock H brand brandHover weight 1.5
lock C brand brandHover weight 0.8
contrast brandHover canvas >= 4.5 weight 4

lock H brand link
lock L brand link weight 0.5
lock C brand link weight 0.5
contrast link canvas   >= 4.5 weight 4
contrast link surface1 >= 4   weight 3

dH brand accent = accentDH weight 1.2
L accent = accentL weight 0.4
C accent = accentC weight 2
contrast accent canvas >= 4.5 weight 4

# on-accent and on-brand foregrounds
lock H accent onAccent weight 0.4
C onAccent = 0.015 weight 1.0
L onAccent = onAccentL weight 0.3
contrast onAccent accent >= 4.5 weight 5

lock H brand onBrand weight 0.4
C onBrand = 0.015 weight 1.0
L onBrand = onBrandL weight 0.3
contrast onBrand brand >= 4.5 weight 5

# semantic status
lock H dangerRef danger
L danger = statusL weight 0.4
C danger = 0.15 weight 2
contrast danger canvas >= 4.5 weight 4

lock H warningRef warning
L warning = statusL weight 0.4
C warning = 0.14 weight 2
contrast warning canvas >= 4.5 weight 4

lock H successRef success
L success = statusL weight 0.4
C success = 0.14 weight 2
contrast success canvas >= 4.5 weight 4

# 3D scene & orbital telemetry
lock H canvas sceneAmbient weight 1.0
C sceneAmbient = 0.03 weight 1.0
L sceneAmbient = ambientL weight 1.0

H sceneSun = 82 weight 1.0
C sceneSun = 0.03 weight 1.0
L sceneSun = sunL weight 1.0

H particleDust = 75 weight 0.8
C particleDust = 0.04 weight 0.8
L particleDust = dustL weight 0.4
contrast particleDust canvas >= 3 weight 3

lock H velRef overlayVel
L overlayVel = overlayL weight 0.4
C overlayVel = 0.14 weight 1.5
contrast overlayVel canvas >= 4.5 weight 4

lock H momRef overlayMomentum
L overlayMomentum = overlayL weight 0.4
C overlayMomentum = 0.15 weight 1.5
contrast overlayMomentum canvas >= 4.5 weight 4

lock H sLowRef stressLow
L stressLow = 0.62 weight 0.5
C stressLow = 0.15 weight 1.5

lock H sMidRef stressMid
L stressMid = 0.72 weight 0.5
C stressMid = 0.16 weight 1.5

lock H readingGray stressOver weight 0.5
C stressOver = 0.01 weight 1.0
L stressOver = stressOverL weight 0.4
contrast stressOver canvas >= 7 weight 5

# =========================================================================
# CANONICAL CORE THEMES (8 REQUIRED)
# =========================================================================

theme mainMenu {
  var canvasL = 0.16
  var canvasC = 0.025
  var canvasH = 252
  var brandL  = 0.78
  var brandC  = 0.13
  var brandH  = 238
  canvas          at oklch(16% 0.025 252)
  brand           at oklch(78% 0.13 238)
  readingGray     at oklch(86% 0.02 245)
  surface1        at oklch(22% 0.025 258)
  surface2        at oklch(28% 0.025 264)
  text            at oklch(92% 0.02 245)
  textMuted       at oklch(75% 0.02 245)
  border          at oklch(52% 0.06 238)
  brandHover      at oklch(85% 0.13 238)
  accent          at oklch(80% 0.14 33)
  onAccent        at oklch(16% 0.015 33)
  onBrand         at oklch(16% 0.015 238)
  link            at oklch(78% 0.13 238)
}

theme newGame {
  var canvasL     = 0.94
  var canvasC     = 0.015
  var canvasH     = 248
  var brandL      = 0.46
  var brandC      = 0.15
  var brandH      = 248
  var stepL       = -0.045
  var hoverStep   = -0.07
  var textL       = 0.20
  var mutedL      = 0.42
  var borderL     = 0.52
  var accentDH    = 155
  var accentC     = 0.13
  var accentL     = 0.44
  var onAccentL   = 0.98
  var onBrandL    = 0.98
  var statusL     = 0.45
  var overlayL    = 0.45
  var dustL       = 0.44
  var stressOverL = 0.18
  var ambientL    = 0.78
  var sunL        = 0.98
  canvas          at oklch(94% 0.015 248)
  brand           at oklch(46% 0.15 248)
  readingGray     at oklch(25% 0.02 250)
  surface1        at oklch(89% 0.015 254)
  surface2        at oklch(84% 0.015 260)
  text            at oklch(20% 0.02 250)
  textMuted       at oklch(42% 0.02 250)
  border          at oklch(52% 0.06 248)
  brandHover      at oklch(39% 0.15 248)
  accent          at oklch(44% 0.13 43)
  onAccent        at oklch(98% 0.015 43)
  onBrand         at oklch(98% 0.015 248)
  link            at oklch(46% 0.15 248)
  success         at oklch(45% 0.14 148)
  warning         at oklch(45% 0.13 78)
  danger          at oklch(45% 0.16 25)
  sceneAmbient    at oklch(78% 0.03 248)
  sceneSun        at oklch(98% 0.02 82)
  particleDust    at oklch(44% 0.04 75)
  overlayVel      at oklch(45% 0.14 225)
  overlayMomentum at oklch(45% 0.15 330)
  stressOver      at oklch(18% 0.01 250)
}

theme hardcoreMode {
  var canvasL     = 0.08
  var canvasC     = 0.005
  var canvasH     = 260
  var brandL      = 0.90
  var brandC      = 0.16
  var brandH      = 95
  var stepL       = 0.06
  var hoverStep   = -0.06
  var textL       = 0.98
  var mutedL      = 0.86
  var borderL     = 0.78
  var accentDH    = 175
  var accentC     = 0.15
  var accentL     = 0.88
  var onAccentL   = 0.12
  var onBrandL    = 0.12
  var statusL     = 0.86
  var overlayL    = 0.86
  var dustL       = 0.82
  var stressOverL = 0.99
  var ambientL    = 0.48
  var sunL        = 0.99
  canvas          at oklch(8% 0.005 260)
  brand           at oklch(90% 0.16 95)
  readingGray     at oklch(96% 0.005 260)
  surface1        at oklch(14% 0.005 266)
  surface2        at oklch(20% 0.005 272)
  text            at oklch(98% 0.005 260)
  textMuted       at oklch(86% 0.005 260)
  border          at oklch(78% 0.06 95)
  brandHover      at oklch(84% 0.16 95)
  accent          at oklch(88% 0.15 270)
  onAccent        at oklch(12% 0.01 270)
  onBrand         at oklch(12% 0.01 95)
  link            at oklch(90% 0.16 95)
  success         at oklch(86% 0.15 148)
  warning         at oklch(88% 0.15 78)
  danger          at oklch(84% 0.16 25)
  sceneAmbient    at oklch(48% 0.01 260)
  particleDust    at oklch(82% 0.04 75)
  overlayVel      at oklch(86% 0.14 225)
  overlayMomentum at oklch(86% 0.15 330)
  stressOver      at oklch(99% 0.005 260)
}

theme synthwave {
  var canvasL   = 0.22
  var canvasC   = 0.10
  var canvasH   = 305
  var brandL    = 0.80
  var brandC    = 0.16
  var brandH    = 340
  var stepL     = 0.06
  var hoverStep = 0.06
  var accentDH  = 175
  var accentC   = 0.14
  var accentL   = 0.82
  canvas          at oklch(22% 0.10 305)
  brand           at oklch(80% 0.16 340)
  readingGray     at oklch(88% 0.03 315)
  surface1        at oklch(28% 0.10 311)
  surface2        at oklch(34% 0.10 317)
  text            at oklch(94% 0.03 315)
  textMuted       at oklch(80% 0.03 315)
  border          at oklch(66% 0.08 340)
  brandHover      at oklch(86% 0.15 340)
  accent          at oklch(82% 0.14 155)
  onAccent        at oklch(16% 0.02 155)
  onBrand         at oklch(16% 0.02 340)
  link            at oklch(80% 0.16 340)
}

theme hydroZone {
  var canvasL   = 0.24
  var canvasC   = 0.11
  var canvasH   = 260
  var brandL    = 0.82
  var brandC    = 0.15
  var brandH    = 78
  var stepL     = 0.06
  var hoverStep = 0.06
  var accentDH  = 160
  var accentC   = 0.14
  var accentL   = 0.82
  canvas          at oklch(24% 0.11 260)
  brand           at oklch(82% 0.15 78)
  readingGray     at oklch(88% 0.03 225)
  surface1        at oklch(30% 0.11 266)
  surface2        at oklch(36% 0.11 272)
  text            at oklch(95% 0.03 225)
  textMuted       at oklch(82% 0.03 225)
  border          at oklch(68% 0.08 78)
  brandHover      at oklch(88% 0.14 78)
  accent          at oklch(82% 0.14 238)
  onAccent        at oklch(16% 0.02 238)
  onBrand         at oklch(16% 0.02 78)
  link            at oklch(82% 0.15 78)
}

theme jungleBiome {
  var canvasL   = 0.23
  var canvasC   = 0.07
  var canvasH   = 165
  var brandL    = 0.82
  var brandC    = 0.15
  var brandH    = 132
  var stepL     = 0.06
  var hoverStep = 0.06
  var accentDH  = 175
  var accentC   = 0.14
  var accentL   = 0.82
  canvas          at oklch(23% 0.07 165)
  brand           at oklch(82% 0.15 132)
  readingGray     at oklch(88% 0.03 150)
  surface1        at oklch(29% 0.07 171)
  surface2        at oklch(35% 0.07 177)
  text            at oklch(95% 0.03 150)
  textMuted       at oklch(82% 0.03 150)
  border          at oklch(68% 0.08 132)
  brandHover      at oklch(88% 0.14 132)
  accent          at oklch(82% 0.14 307)
  onAccent        at oklch(16% 0.02 307)
  onBrand         at oklch(16% 0.02 132)
  link            at oklch(82% 0.15 132)
}

theme questLog {
  var canvasL     = 0.92
  var canvasC     = 0.042
  var canvasH     = 64
  var brandL      = 0.46
  var brandC      = 0.15
  var brandH      = 28
  var stepL       = -0.05
  var hoverStep   = -0.07
  var textL       = 0.22
  var mutedL      = 0.42
  var borderL     = 0.50
  var accentDH    = 175
  var accentC     = 0.12
  var accentL     = 0.45
  var onAccentL   = 0.98
  var onBrandL    = 0.98
  var statusL     = 0.46
  var overlayL    = 0.45
  var dustL       = 0.44
  var stressOverL = 0.18
  var ambientL    = 0.78
  var sunL        = 0.98
  canvas          at oklch(92% 0.042 64)
  brand           at oklch(46% 0.15 28)
  readingGray     at oklch(26% 0.03 45)
  surface1        at oklch(87% 0.042 70)
  surface2        at oklch(82% 0.042 76)
  text            at oklch(22% 0.03 45)
  textMuted       at oklch(42% 0.03 45)
  border          at oklch(50% 0.07 28)
  brandHover      at oklch(39% 0.15 28)
  accent          at oklch(45% 0.12 203)
  onAccent        at oklch(98% 0.015 203)
  onBrand         at oklch(98% 0.015 28)
  link            at oklch(46% 0.15 28)
  success         at oklch(46% 0.13 148)
  warning         at oklch(46% 0.12 78)
  danger          at oklch(46% 0.15 25)
  sceneAmbient    at oklch(78% 0.03 64)
  sceneSun        at oklch(98% 0.03 82)
  particleDust    at oklch(44% 0.04 75)
  overlayVel      at oklch(45% 0.13 225)
  overlayMomentum at oklch(45% 0.14 330)
  stressOver      at oklch(18% 0.02 45)
}

theme powerUp {
  var canvasL     = 0.93
  var canvasC     = 0.040
  var canvasH     = 132
  var brandL      = 0.44
  var brandC      = 0.14
  var brandH      = 152
  var stepL       = -0.05
  var hoverStep   = -0.07
  var textL       = 0.22
  var mutedL      = 0.42
  var borderL     = 0.50
  var accentDH    = 175
  var accentC     = 0.13
  var accentL     = 0.45
  var onAccentL   = 0.98
  var onBrandL    = 0.98
  var statusL     = 0.45
  var overlayL    = 0.45
  var dustL       = 0.44
  var stressOverL = 0.18
  var ambientL    = 0.78
  var sunL        = 0.98
  canvas          at oklch(93% 0.040 132)
  brand           at oklch(44% 0.14 152)
  readingGray     at oklch(26% 0.03 140)
  surface1        at oklch(88% 0.040 138)
  surface2        at oklch(83% 0.040 144)
  text            at oklch(22% 0.03 140)
  textMuted       at oklch(42% 0.03 140)
  border          at oklch(50% 0.07 152)
  brandHover      at oklch(37% 0.14 152)
  accent          at oklch(45% 0.13 327)
  onAccent        at oklch(98% 0.015 327)
  onBrand         at oklch(98% 0.015 152)
  link            at oklch(44% 0.14 152)
  success         at oklch(45% 0.13 148)
  warning         at oklch(45% 0.12 78)
  danger          at oklch(45% 0.15 25)
  sceneAmbient    at oklch(78% 0.03 132)
  sceneSun        at oklch(98% 0.03 82)
  particleDust    at oklch(44% 0.04 75)
  overlayVel      at oklch(45% 0.13 225)
  overlayMomentum at oklch(45% 0.14 330)
  stressOver      at oklch(18% 0.02 140)
}

solver gauss-newton iterations 250 tolerance 1e-6`,

  preview: {
    html: `<h2>Labrek Space Mining</h2>
<p>Orbital telemetry on <code>canvas</code>. <span class="muted">Microgravity survey readout.</span></p>
<div class="card"><b>surface1</b><div class="card"><b>surface2</b></div></div>
<p><span class="btn">Generate</span> <span class="badge">Accent</span></p>`,
    css: `body { margin: 0; padding: 20px; font: 14px/1.5 system-ui, sans-serif; background: var(--color-canvas); color: var(--color-text); }
.muted { color: var(--color-text-muted); }
.card { background: var(--color-surface-1); border: 1px solid var(--color-border); border-radius: 6px; padding: 12px; margin: 12px 0; }
.card .card { background: var(--color-surface-2); }
.btn { display: inline-block; background: var(--color-brand); color: var(--color-on-brand); border-radius: 4px; padding: 6px 12px; font-weight: 700; }
.badge { display: inline-block; background: var(--color-accent); color: var(--color-on-accent); border-radius: 4px; padding: 6px 12px; font-weight: 700; }`,
  },
};
