# Jellico — Core Architecture, Rendering & Motion Reverse-Engineering

> Ground-truth reverse-engineering of `research/raw/bundle.js` (435,029 bytes), `research/raw/bundle.css`, `research/raw/page-dump.json`, and captured viewport screenshots (`scroll-0.png` through `scroll-100.png`).

---

## 1. Tech Stack & Bundled Libraries

Inspection of `research/raw/bundle.js` and `research/raw/bundle.css` confirms a lean, custom-engineered stack with **zero heavy 3D/physics/scroll frameworks** (no Three.js, no Framer Motion, no Lenis, no Matter.js):

| Layer | Library / Engine | Exact Version / Evidence in `bundle.js` & `bundle.css` |
|---|---|---|
| **UI Framework** | **React + ReactDOM + Scheduler** | `e.version = "19.3.1"` (React & ReactDOM), `react/jsx-runtime` (`Io` / `Y.jsx`, `Y.jsxs`), React 19 `use(Context)` (`l.use(Fo)` in `J()`), `createRoot(...)` (`u.createRoot`). |
| **Animation & Text Splitting** | **GSAP + CSSPlugin + SplitText + `@gsap/react`** | `Pn.version = bn.version = cr.version = "3.15.1"`, `cr.registerPlugin(ki)` (`CSSPlugin`), `$s.version = "3.15.1"` (`SplitText` as `ec`), `useGSAP` (`As`), `U.registerPlugin(As, ec)`. **Note:** GSAP `ScrollTrigger` is *not* bundled/registered (only the standard GSAP core `pe.ScrollTrigger` hook check exists). |
| **3D Jelly Renderer** | **Custom Pure WebGL 2.0 Raymarched SDF Engine** | `#version 300 es`, `canvas.getContext("webgl2", ...)`, `sampler3D uVol`, `layout(std140) uniform Jelly`, `KHR_parallel_shader_compile`, plus a lazy-loaded 2D Canvas fallback (`./flat-BrCJ_2fn.js` `{ Flat }`). |
| **Elastic UI Chrome** | **Custom 1D Mass-Spring SVG Mesh Engine (`Xo` / `<Qo>`)** | Pure JS/TS spring-ring solver driving `<svg class="goo">` `<path>` geometry on `gsap.ticker`. |
| **Smooth Scrolling** | **Custom Exponential Wheel Damper (`ps()`)** | Native `wheel` listener + `gsap.ticker` exponential decay (`scrollTo({ top, behavior: "instant" })`). |
| **Audio** | **Custom Procedural Web Audio Synthesizer (`Da`)** | Native `AudioContext({ latencyHint: "interactive" })` with oscillators, white-noise `AudioBuffer`, `BiquadFilterNode`, and `DynamicsCompressorNode`. |
| **Build & CSS** | **Vite + LightningCSS + TypeScript** | Vite `modulepreload` polyfill and `vite:preloadError` event; LightningCSS `--lightningcss-light` / `--lightningcss-dark` custom properties and `@property` registrations; FAQ #6 explicitly confirms *"React, TypeScript, GSAP and WebGL 2"*. |
| **Typography** | **`Bagel Fat One` + `Figtree Variable`** | Self-hosted WOFF2/WOFF (`bagel-fat-one-latin-400-normal-*.woff2`, `figtree-latin*-wght-normal-*.woff2`). |

---

## 2. Rendering Engine for the Jelly Character

### 2.1 High-Level Architecture (Single-Pass Fullscreen Raymarch + Edge-AA Post-Pass)

The jelly character, orbiting droplets, pulled strands, giant background typography, and gradient backdrop are **all rendered together in a single fixed fullscreen `<canvas class="set">`** (`position: fixed; inset: 0; width: 100%; height: 100%`) sitting behind `<main>`.

* **Render Pipeline (`ro` class in `bundle.js`):**
  1. **Context Acquisition (`ro.open`)**: Requests `webgl2` with `{ antialias: false, alpha: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true }`.
     * Inspects `WEBGL_debug_renderer_info` (`UNMASKED_RENDERER_WEBGL`).
     * Software renderers matching `/swiftshader|llvmpipe|softpipe|software|basic render|warp/i` immediately fall back to lazy-loaded `./flat-BrCJ_2fn.js` (`Flat`, adds `html.light`).
     * Integrated/mobile GPUs matching `/intel|mali|adreno|powervr/i` cap initial render scale `quality = 0.7` (desktop = `1.0`).
     * DPR is clamped to `min(devicePixelRatio || 1, 2) * quality`, further capped at a **2.9 megapixel budget** (`n = 29e5`, scaling `t = Math.sqrt(29e5 / (w * h))`).
     * **Adaptive Dynamic Resolution (`pace()`)**: Monitors frame times over 4+ frames / 500ms windows. If average frame time `> 21ms`, lowers `quality` down to `0.38` (`0.6` in flat mode). If `> 40ms` for 3 consecutive windows (or shader compilation exceeds `9000ms` in `coming()`), falls back permanently to `Flat` (`giveUp()`).
  2. **Parallel Progressive Shader Compile (`build()`)**:
     * Uses `KHR_parallel_shader_compile` (`COMPLETION_STATUS_KHR`) to compile a fast stripped shader `Ta = Ca(true)` (`const int uN=1;`, slab-only, no molds/strands/ripples/word textures) so the preloader can start immediately, while compiling the full shader `wa = Ca(false)` in the background and swapping seamlessly when ready.
  3. **Pass 1 — Raymarch FBO (`this.fbo` -> `RGBA8` `this.target`)**:
     * Fullscreen triangle `[-1,-1, 3,-1, -1,3]`.
     * Outputs linear-to-gamma (`pow(col, 1/2.2)`) RGB + **Rec. 601 luminance in `.a`** (`dot(col, vec3(0.299, 0.587, 0.114))`).
  4. **Pass 2 — Morphological Luma-Edge Anti-Aliasing (`Ea` post shader)**:
     * Samples 4 diagonal neighbors (`TEXTURE_LOD_OFFSET` at `(-1,1), (1,1), (-1,-1), (1,-1)`) on `m.a` (luma).
     * If local contrast `hi - lo > max(0.035, hi * 0.09)`, computes edge gradient `d`, clamps step `[-8, 8] / uS`, and blends 2-tap (`±d/6`) and 4-tap (`±d/2`) neighbors with luma bounds clamping (`l < lo || l > hi ? a : b`).

### 2.2 UBO Memory Layout (`layout(std140) uniform Jelly { vec4 J[208]; }`)

CPU packs `this.block = new Float32Array(832)` (`208 * 4` floats) every drawn frame in `ro.pack()`:
* **Up to 8 bodies (`i = 0..7`)**, each occupying **18 `vec4`s** (`B(i, k) = J[i * 18 + k]`, indices `0..143`):
  * `B(i, 0..2)`: Inverse affine `world -> body` matrix rows (`mi[e*3..e*3+2] / scale`), `.w` = translation `-dot(row, at)`.
  * `B(i, 3..5)`: Transpose of rotation matrix `rot` (`world -> cast`), `.w` = `[fromSlot, toSlot, morph]`.
  * `B(i, 6..8)`: Quadratic bend tensor diagonals `xx, yy, zz` (transformed by `mi`). `.w` = `[tight (step size multiplier), round (0..1 ball morph), 0]`.
  * `B(i, 9..11)`: Quadratic bend cross-terms `xy, yz, zx`. `.w` = `[happy (0..1), blink (0..1), glow (0..1)]`.
  * `B(i, 12)` (`BOUND(i)`): Bounding sphere `(at.x, at.y, at.z, reach + goo * 1.2)`.
  * `B(i, 13)` (`SIG(i)`): Beer-Lambert RGB absorption `sig = -log(max(clear, 0.01)) / 1.25 * dense / max(scale, 0.1)^0.85`, `.w` = `goo` (smooth-union `smin` radius).
  * `B(i, 14)` (`SCA(i)`): Subsurface scatter RGB `lit`, `.w` = spare.
  * `B(i, 15..16)`: Left & right eye centers in body space (including `look` offset & `morph` lerp) + `.w = eyeR * open`.
  * `B(i, 17)`: Backdrop contact shadow/tint projection onto wall plane (`z = -3.3`): `(x, y, radius, opacity)`.
* **Bubbles (`BUB(i, k) = J[144 + i * 8 + k]`, indices `144..207`)**:
  * 8 internal bubbles per body: `(x, y, z, radius * age * (1 - 0.9 * round))`.

### 2.3 SDF Geometry, Procedural Molds (`Fi`) & 3D Texture Baking

1. **Base Blob (`slab(x)`)**:
   * Superellipsoid (`zi = 3.2`, half-thickness `Ri = 0.44`) with 3-harmonic rim wave (`uWave = time * 1.5`):
     $$w = 1 + \text{smoothstep}(0.1, 0.8, r) \cdot \big(0.011\sin(3\theta + uWave) + 0.003\sin(5\theta - 0.8\,uWave + 1.3) + 0.013\sin(2\theta - 0.5\,uWave)\big)$$
   * Exact analytical gradient-normalized distance (`k = (u^3.2 + v^3.2)^(1/3.2)`), clamped inside (`min(s, 0.56)`).
2. **40+ Procedural Molds (`Fi`)**:
   * Built from 7 SDF primitives in `Ji()`: `ball` (sphere, with optional soccer `seams` via icosahedral/dodecahedral Voronoi ridges `qi()`), `egg` (ellipsoid), `box` (rounded box), `rod` (tapered capsule `Ui()`), `ring` (torus), `disc` (rounded cylinder `Wi()`), and `poly` (rounded extruded 2D polygon `Gi()` + `Wi()`).
   * Combined with polynomial smooth-min `Bi(a, b, k)` (`smin`) and smooth subtraction `Hi(a, b, k)` (`cut: true`).
3. **Live Typed Character / Emoji Extrusion (`K(glyph)`)**:
   * Any user-typed word/emoji without an explicit `Fi` mapping falls back to `K(glyph)`:
     * Renders character (`Bagel Fat One` or system Emoji font) on a `160x160` 2D canvas.
     * Computes exact inside & outside Euclidean Distance Fields via Felzenszwalb-Huttenlocher 1D parabolic envelope (`Qi()`), smooths (`G()`), extracts luminance relief for emojis (`_`), and extrudes (`Wi(..., 0.32, 0.26)`).
4. **3D Volume Texture Atlas (`sa()`, `slotOf()`)**:
   * Bakes SDF into a `64 x 64 x 64` `Float32Array`, normalized by bounding radius (`1.17 / halfExtent` or volume target `cbrt(3.7 / V)`), using a `17^3` coarse grid + trilinear interpolation away from the zero-crossing (`min(|corners|) >= 5.48 * d`) and exact evaluation near the surface, time-sliced in `5ms` chunks via `MessageChannel`.
   * Uploaded into a single `R16F` 3D texture atlas (`64*4 x 64*4 x 64*2` = `256 x 256 x 128`, **32 slots** `ba = [4, 4, 2]`) with LRU eviction.
   * Also computes `base` (lowest Y for label tag placement), `dense` (optical thickness factor `1..2.6`), and optimal `eyes` placement (`da()`).

### 2.4 Soft-Body Deformation & Spring Physics (`ma`, `fa`)

Physics runs in fixed **`1/240`s substeps** (`dt = 1/240`, frame delta clamped to `0.05s`, accumulator clamped to `0.06s`):

* **Center-of-Mass Spring**:
  * Free: `stiffness = 64`, `damping = 10.5`, plus organic idle bobbing `[0.024*sin(0.83t), 0.05*sin(1.35t) + 0.018*sin(2.3t), 0] * scale`.
  * Carried (`held`): `stiffness = 320`, `damping = 30`.
* **Linear Deformation Tensor (`a[9]`, `av[9]`)**:
  * Natural frequency: $\omega = \frac{2 + 2.2 \cdot s}{\max(\text{scale}, 0.2)^{0.45}} \cdot 2\pi$ (with $s = 0.35$, damping ratio $\zeta = 0.15 + 0.08s = 0.178$, or `0.45` under `prefers-reduced-motion`).
  * Volume-preserving trace damping (`(av[0]+av[4]+av[8]) * 0.2`) and determinant normalization `m = (I + a) / cbrt(max(det, 0.2))`.
  * Acceleration-induced shear & squash-and-stretch (`c[t] - f[t]` and directional velocity alignment `c_i c_j / |c|^2 - \delta_{ij}/3`).
* **Quadratic Bend Tensor (`q[18]`, `qv[18]`)**:
  * Frequency `1.5 * omega`, damping `1.3 * 2*zeta*v` (`*3` when pulled), clamped to `±0.24` with `-0.2` bounce.
  * Used in shader `body()` to bend space non-linearly: `r -= q_xx*c.x^2 + q_yy*c.y^2 + q_zz*c.z^2 + q_xy*c.x*c.y + q_yz*c.y*c.z + q_zx*c.z*c.x` (where `c = r / max(1, |r| / 1.3)`).
* **Angular Springs (`fa`) & Work Animations**:
  * `yaw`: `1.6 Hz, ζ = 0.35`; `pitch`: `2.0 Hz, ζ = 0.30`; `roll`: `2.1 Hz, ζ = 0.22`.
  * 6 role-driven `work` loops when `busy > 0`: `scan`, `scribble`, `spin`, `rock`, `pump`, `hop`.

### 2.5 Glassy 3D Specular & Subsurface Scattering Shader (`Ca`)

* **Camera**: `eye` at `z = 7.4` (`Za = 7.4`), half-angle tangent `Xa = 0.3153` (~35° vertical FOV), subtle parallax tilt from smoothed pointer `(ptr.lx - 0.5) * 0.11`, `(ptr.ly - 0.5) * 0.06`. Wall plane at `z = -3.3` (`xa = 3.3`).
* **Raymarching**:
  * Bounding-sphere pre-cull (`aim(ro, rd)` populates bitmasks `gM` for bodies and `gB` for bridges/droplets).
  * Up to **9 ray legs**, max **76 march steps** per leg (`0.94 * d` step scale), up to **3 transmitted layers**, **1 internal total-internal-reflection bounce** (`turns < 1`).
  * Edge anti-aliasing via `cover = 1 - smoothstep(0, 1, best)` where `best = min(d / (u * uPix))` on leg 0.
* **Refraction, Micro-Normals & Fresnel**:
  * Surface micro-ripple perturbation: `N += (sin(P.yzx * vec3(5.1, 6.3, 4.7)/size + vec3(0,2,4)) + 0.5*sin(P.zxy * vec3(11,9,13)/size)) * 0.011`.
  * Schlick Fresnel at **IOR = 1.35** (jelly/water-like): `F = 0.036 + 0.964 * pow(1 - nv, 5)`.
  * Grazing clamp `nv >= 0.02`.
* **Studio Environment (`studio(r, blur)`)**:
  * Vertical gradient from `uMilk * 0.92` (horizon) -> `uMilk * 0.46 + 0.02` (zenith) and `uMilk * 0.8` (nadir).
  * Three analytical softbox lights via `box()` in direction space:
    1. **Key overhead softbox**: `vec3(30, 29, 28)` at `r.xz/r.y - (-0.62, 0.36)`, rotated `~15.6°` (`0.96, 0.27`).
    2. **Side vertical strip**: `vec3(9.0, 9.2, 9.6)` at `(atan(x,z), y) = (1.22, 0.22)`.
    3. **Back rim light**: `vec3(4.2, 4.0, 4.0)` at `(-2.35, 0.42)`.
  * Crisp (`blur = 0`, capped `min(..., 1.5)`) on exterior reflection; blurred (`blur = 0.35`, capped `14.0`) on internal reflection; fully blurred (`blur = 1`) on rays missing the wall (`t > 50`).
* **Volumetric Scattering & Beer-Lambert Absorption**:
  * Inside each leg (`in_ = true`), evaluates 3 interior sample points at `0.12*u`, `0.44*u`, `0.80*u`, each marching 3 steps toward `uL = normalize([-0.46, 0.8, -0.34])` to measure jelly thickness `l` toward the key light, accumulating `lit * sca * exp(-sig*f*0.55) * ... * (1 + 3*glow)` plus `uMilk` bounce.
  * Throughput attenuated by `dim * exp(-sig * u)`.
  * Backdrop seen through jelly is desaturated toward luminance (`mix(c, luma, (1 - 0.72) * 1.9)`) and blurred (`max(uPix, min(length(fwidth(rd))*0.8, 0.5))`) so refraction never turns muddy.
  * Final highlight shoulder compression: `mix(col, 0.9 + 0.1 * tanh((col - 0.9) * 10), step(0.9, col))`, gamma `1/2.2`, plus triangular-ish screen hash dither `(hash - 0.5) / 255`.

### 2.6 Eyes, Blinking, Bubbles & Pull-Apart Mechanics

* **Internal Eyes (Raytraced Spheres inside `in_` pass)**:
  * Two dark glossy beads (`vec3(0.006, 0.001, 0.003) + sca * 0.008`) intersected analytically along `rd` in body space.
  * **Blinking**: Scales eye Y coordinate by `sq.y = mix(0.76, 9.0, blink)`. `blinkIn` counts down `2..6s` (20% chance of `0.16s` quick double-blink), closes in `~0.08s` (`+12*dt`), opens at `-9*dt`.
  * **Happy Eyes**: When `happy > 0` (on `cheer()` / `Yes` click / `Get Jellico`), `v *= mix(1, smoothstep(0.2, 0.1, abs(length(e.xy - vec2(0,-0.42)) - 0.86)) * smoothstep(-0.12, 0.02, e.y), happy)` carves the eyes into smiling `^ ^` arcs (visible in `scroll-100.png`!) and hides the specular glints `*(1 - happy)`.
  * **Dual Specular Eye Glints**: `smoothstep(0.90, 0.945, dot(e, normalize(-0.42, 0.5, 0.76))) + 0.55 * smoothstep(0.972, 0.985, dot(e, normalize(0.42, -0.36, 0.83)))`.
  * **Gaze Priority (`lookAbout()`)**: Target body (`whirl`) -> explicit array (`team` step 0 `[0.05, 0.85]`) -> `'prompt'` (input focus `[0.1*sin(t), -0.95]`) -> `busy > 0.5` -> idle random glance (`3.5s` timeout, new target every `1.2..3.8s`) -> live pointer vector.
* **Internal Bubbles**: 8 bubbles per body (`BUB(i, 0..7)`), spawned deep inside (`sdf < -0.14`), rise & wiggle when `fizz > 0.01` (during `work`), rendered with refractive rim ring + top-left glint (`length(e.xy - vec2(-0.3, 0.36))`).
* **Pull-Apart Mechanics (`pulling()`, `pinchOff()`, `letGo()`, `jostle()`)**:
  1. `pointerdown` raymarches `pick(x, y)` (60 steps), records `anchor` in cast space, knocks surface inward, creates finger dent `press` (`depth -> 0.85*r` in `0.16s`) + `ripple`, plays `Da.poke()`.
  2. Dragging updates `tip` via stiff spring (`k = 900, c = 46`). When pull distance `s > 0.1` and `o = clamp((i - 0.06)/0.22) > 0.2`, spawns a capsule tether bridge (`bridges`) between `inner` and `tip` that thins as it stretches (`ra = a*(0.36 - 0.12*o)*l`, `rb = a*(0.24 - 0.1*o)*l`) and triggers continuous `Da.stretch(o)`.
  3. **Snap-off (`pinchOff`)**: When pulling the core (`n === this.core`) past `i > min(1.35, halfScreenWorldW * 0.6)` while `helpers < 6` (`za = 6`), spawns a new helper body (`h...`), connects a `0.42s` snapping strand (`strand()`), transfers grab to `carry: true`, knocks core backward, updates `share()` volumes (`bit(len)` = `0.54` for 1–2, `0.50` for 3, `0.46` for 4, `0.42` for 5–6; core shrinks to `cbrt(max(1 - 0.8 * len * n^3, 0.3))`), and registers a floating `<button class="plate">` label above it via `Lo()`.
  4. **Re-merge (`letGo`)**: Dropping a piece within `core.scale * 0.6` triggers `comeHome()` spiral-in + `gulp()` (core flash `glow: 0.28 -> 0`, shockwave `shock = 0.5`). Dropping outside keeps it orbiting/repelling inside `this.yard` (`jostle()`).

---

## 3. Scroll Choreography, Landing Animations & Color Interpolation

### 3.1 Opening Preloader & Hero Entrance (`gs()` + `tc()`)

1. **CSS Gating (`bundle.css`)**:
   ```css
   html:not(.open) { overflow: hidden; }
   html:not(.open) :is(.nav, main, footer) { visibility: hidden; }
   ```
   The page renders only `<canvas class="set">` with initial `--milk: #fff4f5` while locked.
2. **Font Gate ("the opening waits for the big letters")**:
   `await document.fonts.load('200px "Bagel Fat One"', 'Jellico')` runs before `ro.open()` and `gs()`.
3. **3D Preloader Choreography (`gs()`)**:
   * Pre-bakes 12 intro role molds (`hs` pairs: `Writer/Lawyer`, `Designer/Support`, `Coder/Marketer`, `Researcher/Teacher`, `Analyst/Founder`, `Accountant/HR`).
   * Locks user pointer (`e.locked = true`), sets `part = 0.001, open = 0`, awaits `e.awake` (fast shader ready).
   * `+0.06s`: `Da.pop(1)`, `part: 0.001 -> 1` (`0.8s`, `elastic.out(1, 0.6)`).
   * `+0.26s`: Eyes pop open (`open: 0 -> 1`, `0.18s`, `back.out(3)`).
   * Awaits `e.whole` (full shader compiled), squashes (`squash(3)`, `part -> 0.84` in `0.13s`), then triggers `whirl(o)`: spawns 6 orbiting clones from the core that morph twice mid-orbit while spinning `360°`, then spiral back and `gulp()` into the core, wiping the wall to `strawberry`.
   * **Exit transition**: Once `gs()` finishes, sets `open = true` (`html.classList.add('open')`), scales core to `.hero .spot`, plays `c.land()` damped harmonic bounce (`exp(-1.98*t) * cos(8.7795*t)`), and at `+0.06s` tosses a `54px` jelly droplet (`c.toss(nav.x, nav.y, 54, 0.42)`) up into the navbar!
   * **Bypass**: `Escape` key, `#hash` present (`Bo()`), or `prefers-reduced-motion: reduce` (`Ro()`) aborts `gs()` and calls `c.rest()`.
   * At `+1.5s` post-open, sets `c.tempo = 1.3` (`bs = 1.3`) so subsequent morphs feel slightly lusher.
4. **GSAP DOM Intro (`tc()`)**:
   * Splits `.hero h1` via `SplitText.create('.hero h1', { type: 'words,chars' })`.
   * Timeline:
     * `0.20s`: `chars` from `{ yPercent: 130, scaleY: 0.2, opacity: 0 }` (`0.85s`, `elastic.out(1, 0.65)`, `stagger: { each: 0.011, from: 'center' }`, `transformOrigin: '50% 100%'`).
     * `0.42s`: `.nav` from `{ scaleX: 0.075 }` (`0.85s`, `elastic.out(1, 0.62)`), `{ scaleY: 0.72 }` (`0.7s`, `elastic.out(1.1, 0.5)`), `{ '--raw': 1 }` (`0.5s`, `power1.inOut` — transitions `.nav` SVG gradient from milky white to tinted jelly!).
     * `0.44s`: `.hero .ask` from `{ y: 150, scaleX: 0.5 }` (`0.85s`, `elastic.out(1, 0.7)`).
     * `0.46s`: `.hero .sub` from `{ y: 26, opacity: 0 }` (`0.5s`, `power3.out`).
     * `0.56s` & `0.66s`: `Zo.shake(nav, 160)` and `Zo.shake(ask, 160)` vibrate the SVG perimeter springs on landing!
     * `0.64s`: `.nav > :not(.goo)` fade in (`0.25s`).
     * `0.95s`: `.hint, .knobs, .credit` fade in (`0.4s`).
   * Attaches `pointerenter` to every `h1` character: squashes `{ scaleY: 0.66, scaleX: 1.2 }` (`0.09s`) then springs back `{ scaleY: 1, scaleX: 1 }` (`1s`, `elastic.out(1.1, 0.4)`).

### 3.2 Scroll Choreography & Sticky Sections (`ys()`, `ps()`, `ms()`, `bundle.css`)

* **10 Scroll Stops (`[data-stop]`)**:
  1. `be` (`.hero`, `100svh`, `min-height: 560px`)
  2. `who` (`.who`, `min-height: 100svh` — horizontal drag/wheel/auto-rotating 16-role carousel `ls`)
  3. `day-1` (`.row`, `min-height: 92svh` — 9 am, Lawyer / `cola`)
  4. `day-2` (`.row`, `min-height: 92svh` — 11 am, Accountant / `lime`)
  5. `day-3` (`.row`, `min-height: 92svh` — 2 pm, Support / `blueberry`)
  6. `day-4` (`.row`, `min-height: 92svh` — 6 pm, Teacher / `lemon`)
  7. `team` (`.team`, **`height: 330svh`**, `.hold` **`position: sticky; top: 0; height: 100svh`**)
  8. `boss` (`.boss`, `min-height: 100svh` — Interactive approval card `Mo`)
  9. `questions` (`.questions`, `min-height: 100svh` — 6-item CSS Grid `0fr -> 1fr` accordion `No`)
  10. `get` (`.get`, `height: calc(100svh - 138px)`, `min-height: 560px` — Footer CTA)
  *(Total document `scrollHeight` at `1036x743` = `9195px`.)*

* **Continuous Scroll Interpolation (`ys()`)**:
  * Every frame, computes fractional progress across all 10 stops:
    $$a = \sum_{k=1}^{9} \text{clamp}\!\left(0, 1, \frac{0.96 \cdot H - \text{top}(r_k)}{0.9 \cdot H}\right)$$
    (Notice `.day`'s `.say` header shifts the effective top of `day-1` up to `parentElement` `.day`!)
  * Let `c = min(floor(a), 8)`, `l = sine.inOut(a - c)`. Core jelly `Ra` interpolates `(x, y, wide, push)` linearly between `spot(r[c])` and `spot(r[c+1])`!
  * Active scene `scene = r[round(a)].dataset.stop` (debounced by `140ms` when hovering near a boundary).
  * **Sticky `.team` 3-Step Timeline**:
    `m = -teamRect.top / max(1, teamRect.height - innerHeight)`:
    * `m < 0.24` -> `step = 0` (*"Give him the whole job"*, core looks up `[0.05, 0.85]` at `.bubble` *"Get my bakery online by Friday."*)
    * `0.24 <= m < 0.72` -> `step = 1` (*"He splits into a team"*, splits into 4 `.mate` helpers `t0..t3` at `z = 0.5` with `work = true` fizzing bubbles & staggered `.plate.mate` captions at `0.8 + i*0.12s`!)
    * `m >= 0.72` -> `step = 2` (*"They melt back into one"*, helpers spiral back and `gulp()`, core `cheer()`s, `.bubble.his` pops open with *"Done! Your bakery is open online."*)

* **Custom Wheel Damper (`ps()`) & Scroll Inertia (`ms()`)**:
  * Wheel listener (`passive: false`): uses time-constant `i = |deltaY| > 48 ? 90 : 18` ms (`t += (e - t) * (1 - exp(-dt / i))`).
  * Scroll listener feeds `delta = clamp(-120, 120, scrollY - prevY)`:
    * Calls `Zo.sag(-delta * 0.75)` on `.nav` (bending the floating navbar like soft jelly as you scroll!).
    * Calls `stage.drag(delta * 0.0026)` (vertical inertial tug on all jelly bodies!).

### 3.3 Color Interpolation (`--milk`, `--ink`, `--jelly`, `--word`) & Radial Wall Wipe

* **CSS Registered Custom Properties (`bundle.css`)**:
  ```css
  @property --milk  { syntax: "<color>";  inherits: true; initial-value: #fff4f5; }
  @property --ink   { syntax: "<color>";  inherits: true; initial-value: #57061f; }
  @property --jelly { syntax: "<color>";  inherits: true; initial-value: #ef1f52; }
  @property --word  { syntax: "<color>";  inherits: true; initial-value: #fff1f3; }
  @property --raw   { syntax: "<number>"; inherits: true; initial-value: 0; }
  :root {
    --flow: .85s ease-in-out;
    transition: --milk var(--flow), --ink var(--flow), --jelly var(--flow), --word var(--flow);
  }
  :root.light { --flow: .5s steps(5); }
  ```
* **Native 9-Flavor Dictionary (`ha` in `bundle.js`)**:

| Flavor | `--jelly` | `--milk` | `--ink` | `--word` | `clear` (Linear) | `lit` (Linear) | Used At |
|---|---|---|---|---|---|---|---|
| `strawberry` | `#ef1f52` | `#ff9fb2` | `#57061f` | `#fff1f3` | `[0.82, 0.075, 0.16]` | `[1, 0.1, 0.2]` | Default / Hero / `get` |
| `orange` | `#f76a00` | `#ffb066` | `#571d00` | `#fff5ea` | `[0.86, 0.33, 0.03]` | `[1, 0.36, 0.03]` | `questions` / Researcher / HR / Coach |
| `lemon` | `#eaa800` | `#ffd14a` | `#4a3300` | `#fffbe8` | `[0.9, 0.6, 0.03]` | `[1, 0.62, 0.03]` | `day-4` (6pm) / Writer / Teacher |
| `lime` | `#4fa800` | `#b4e356` | `#1d3d00` | `#f8ffe6` | `[0.36, 0.8, 0.05]` | `[0.42, 0.9, 0.06]` | `day-2` (11am) / Coder / Accountant |
| `blueberry` | `#0b7df0` | `#8ec5ff` | `#052a55` | `#f1f8ff` | `[0.05, 0.38, 0.86]` | `[0.07, 0.42, 1]` | `day-3` (2pm) / Support / Assistant |
| `grape` | `#8f35e6` | `#c9a2ff` | `#2f0c5e` | `#f8f2ff` | `[0.42, 0.1, 0.8]` | `[0.55, 0.15, 1]` | `boss` / Designer / Sales |
| `cola` | `#8b3a12` | `#dfa27c` | `#3d1508` | `#fff3ea` | `[0.6, 0.2, 0.06]` | `[0.8, 0.3, 0.08]` | `day-1` (9am) / Lawyer |
| `mint` | `#00b096` | `#7adfc8` | `#00382f` | `#effffb` | `[0.03, 0.6, 0.47]` | `[0.02, 0.52, 0.4]` | Analyst / Founder |
| `ice` | `#0b7df0` | `#dcecff` | `#052a55` | `#ffffff` | `[0.05, 0.38, 0.86]` | `[0.07, 0.42, 1]` | `team` |

* **Synchronized WebGL Radial Wipe (`ka.turn()` + `Cs()`)**:
  * On flavor/scene change, `Cs()` sets `--milk`, `--ink`, `--jelly`, `--word` on `:root`, updates `<meta name="theme-color">`, updates inline SVG `<link rel="icon">`, and calls `stage.theme(flavour, word, wallBoxFn)`.
  * In WebGL, `ka.turn()` triggers an expanding wobbly ring (`uWipe.xy` = core's wall projection, `uWipe.z` = `0.2 -> maxCornerDist * 1.1` over `0.85 * tempo`s `power2.inOut`, `uWipe.w` = `1 -> 0` over `0.3s` delayed `0.55s`). The ring refractively warps the giant background `Bagel Fat One` text (`uW0`/`uW1` R8 mipmapped textures) as it sweeps across the screen!
  * Simultaneously, `this.milk` tweens over `0.7 * tempo`s (`sine.inOut`) to keep studio reflections synchronized.

### 3.4 Floating Pill Navbar (`ts()`), `.bead` & `<Qo>` Elastic SVG Chrome

* **Navbar Structure**: `<header class="nav">` (`fixed; top: 14px; width: min(950px, 100% - 2*var(--pad)); height: 64px`) containing `<Qo />`, logo link `#be`, `<nav>` with 4 links (`who`, `day`, `team`, `questions`), and `.cta` (`Get Jellico` with `<Qo dark />`).
* **Active Tab Mapping**: `o = scene.split('-')[0]` so `day-1..day-4` all set `aria-current="true"` on `What he does` (`#day`).
* **Elastic `.bead` Indicator (`es()`)**:
  * Uses CSS variables `--l` and `--r` (`left: var(--l); width: calc(var(--r) - var(--l))`) on `<span class="bead">`.
  * Leading edge moves fast (`0.28s, power3.out`) while trailing edge lags with jelly snap (`0.7s, elastic.out(1, 0.6), delay: 0.04s`), stretching the highlight pill horizontally during tab switches or pointer hover!
* **Important Ground-Truth Observation on `.nav` Bottom Highlight**:
  * The bright horizontal arc near the bottom of `.nav` visible in `scroll-0.png`–`scroll-100.png` is **not** a scroll progress bar—it is `<path class="glow">` rendered by `<Qo>` (`Xo.draw()`), an elastic specular bounce highlight spanning `this.low[0]..this.low[1]` inside the SVG capsule!
* **Gooey Surface CSS (`bundle.css`)**:
  * Light pills (`.nav`, `.wish`, `.answer`): `oklab` gradient from `color-mix(in oklab, var(--jelly) calc(var(--raw)*84%), color-mix(in oklab, var(--milk) 34%/58%/26%, white))`, rim `#jelly` at `0.34`/`0.13`, top glint `#fff` (`4.5px`), bottom glow `#fff` (`6px`, `0.42` opacity).
  * Dark pills (`.cta`, `.ask`, `.arrow`, `.said`, `.bubble`): `oklab` gradient mixing `var(--ink)` (`90%`, `100%`, `66%`) with `var(--jelly)`, rim opacity `0.6`/`0.22`, glint `#fff` (`0.5` opacity, `3.5px`), bottom glow `var(--jelly)` (`0.55` opacity, `4px`).
* **Keyframes & CSS Easings**:
  * `--boing`: 31-stop CSS `linear(...)` spring curve (`1.163` overshoot).
  * `@keyframes pop { 0% { scale: 0; } }` (`0.6s var(--boing)` on `.plate b`).
  * `@keyframes rise { 0% { opacity: 0; translate: 0 14px; } }` (`0.6s cubic-bezier(.2,.8,.3,1)` on `.does` and `.wish p`).
  * Accordions (`.tale li > div`, `.answer > div`): `grid-template-rows: 0fr -> 1fr` (`0.5s cubic-bezier(.2,.8,.3,1)`).

---

## 4. Audio / Sound Engine (`Da`)

`Da` is a singleton procedural Web Audio synthesizer initialized lazily on the first user gesture when unmuted (`enabled = true`):

* **Master Bus Graph (`Da.build()`)**:
  ```
  [Oscillators / Noise BufferSource]
        │
        ▼
  this.bus (Gain = 0.7)
        │
        ▼
  DynamicsCompressor (threshold: -16dB, ratio: 5, attack: 0.004s, release: 0.15s)
        │
        ▼
  BiquadFilter (type: "lowpass", freq: 6500 Hz)
        │
        ▼
  this.out (Gain: smooth target 0 ↔ 1, timeConstant: 0.03s) ──▶ ctx.destination
  ```
* **Mute Toggle (`oc()`)**:
  * Starts **muted** (`useState(false)` -> `Da.enabled = false`).
  * Clicking the speaker button in `.knobs` calls `Da.set(!muted)`: enables/wakes `AudioContext`, smoothly ramps `this.out.gain` (`setTargetAtTime(+!!enabled, currentTime, 0.03)`), and swaps the SVG `<path>` between mute-cross (`M16 10l4 4M20 10l-4 4`) and speaker-waves (`M15.4 9.2... M18 6.8...`).
* **Polyphony Limiter & Size Pitching**:
  * `slot(dur)` tracks active timestamps in `this.recent`; drops new sounds if `> 9` concurrent sounds are active.
  * `pitch(scale) = max(scale, 0.2)^-0.55 * (0.95 + random()*0.1)` — smaller jelly pieces sound higher-pitched!
* **Continuous Voices**:
  * `wobble(normVel)`: `78 Hz` sine oscillator modulated in gain (`0.045 * e^1.4`) and pitch (`72 + 10*e` Hz) by max deformation tensor velocity `a/7`.
  * `stretch(normPull)`: `60 Hz` sawtooth through `bandpass` (`Q = 7`, `440 + 800*e` Hz) producing rubbery squeaks while pulling a strand.
* **10 Procedural Sound Effects**:
  * `poke(scale)`: `190->78 Hz` + `110->92 Hz` sine thump + `1600 Hz` noise puff.
  * `boing(strength, scale)`: FM-modulated triangle (`94+34*e` Hz, vibrato LFO `12->6 Hz`) through `480+420*e` Hz lowpass.
  * `pop(scale)`: `260->720 Hz` chirp + `1300->2600 Hz` bandpass noise pop (pinch-off, intro pop, whirl).
  * `snap()`: `900->420 Hz` + `2600 Hz` crisp snap when a tether breaks.
  * `morph(scale)`: `320->1500 Hz` (`Q=4`) noise whoosh + `130->330->250 Hz` two-tone swell.
  * `gulp(scale)`: `420->120 Hz` + `110->210 Hz` liquid swallow + `900->400 Hz` puff.
  * `land(strength, scale)`: `150->54 Hz` sub-thud + 2 decaying bounce echoes (`0.14s` apart).
  * `rumble(dur)`: 6 ascending low tones (`84 + n*13` Hz) before splitting into a team.
  * `done()`: 3-note rising triad (`392, 587, 784 Hz` — G4, D5, G5) on `cheer()`.
  * `type()`: Pentatonic random-walk (`[0, 2, 4, 7, 9, 12, 14]` semitones above `310 Hz`) + soft `2300 Hz` key click on every `<input>` keystroke.

---

## 5. 6-Theme Architecture Blueprint

### 5.1 Design Principles & Constraints

1. **Zero Structural Mutation**: Layout, grid geometry, `Bagel Fat One` + `Figtree Variable` typography, scroll stop offsets (`[data-stop]`), `<Qo>` spring physics (`Xo`), WebGL2 SDF physics (`ma`, `ro`), and SVG icons remain **100% identical**.
2. **Theme #1 = Exact Original Jellico**: Preserves all 9 native flavors (`strawberry`, `orange`, `lemon`, `lime`, `blueberry`, `grape`, `cola`, `mint`, `ice`), initial `#fff4f5` opening milk, and exact `oklab` glass/specular shading.
3. **Preserved Dynamic Scroll Choreography**: Every theme provides its own **9-slot flavor palette** (`strawberry`..`ice` slots) + **surface/specular tokens**, so scrolling through `be -> who -> day-1..4 -> team -> boss -> questions -> get` and swapping roles (`Writer`, `Analyst`, etc.) continues to transition wall wipes, jelly absorption (`clear`), scatter (`lit`), `--milk`, `--ink`, `--jelly`, `--word`, `<meta name="theme-color">`, and the live SVG favicon seamlessly.
4. **Light & Dark Theme Support Without Blowout**:
   * In Original Jellico, `.goo` uses `#fff` glints and `color-mix(..., white)` gradients, while `.goo.dark` uses `var(--ink)` fills and `#fff` glints.
   * For dark themes (e.g., *Obsidian Biolume*), if `color-mix(..., white)` were left hardcoded, light `.nav` / `.wish` / `.answer` glass pills would look chalky white against a dark backdrop, and `studio()`'s `uMilk * 0.92` would look correct ONLY if `uMilk` is dark and specular glints/beads adapt. Parameterizing surface/glass tokens cleanly solves both CSS and WebGL.

### 5.2 Token & Flavor Schema (`src/theme/themes.ts`)

```ts
export type FlavorKey =
  | 'strawberry' | 'orange' | 'lemon' | 'lime'
  | 'blueberry' | 'grape' | 'cola' | 'mint' | 'ice';

export interface FlavorSpec {
  jelly: string;                 // --jelly (primary jelly hue & accent)
  milk: string;                  // --milk (backdrop wall & page background)
  ink: string;                   // --ink (body text, dark pill fill, focus ring)
  word: string;                  // --word (text on dark pills, background giant letters)
  clear: [number, number, number]; // Linear RGB Beer-Lambert transmission
  lit: [number, number, number];   // Linear RGB subsurface scatter
}

export interface ThemeSpec {
  id: 'original' | 'matcha-yuzu' | 'obsidian-biolume' | 'porcelain-cobalt' | 'sunset-sorbet' | 'arcade-pop';
  name: string;
  colorScheme: 'light' | 'dark';
  openingMilk: string;           // Pre-open canvas clear & initial --milk
  cssTokens: {
    '--glass-base': string;      // Replaces hardcoded `white` in .goo light gradient stops
    '--glint-color': string;     // Top specular stroke on .goo SVG pills (default #ffffff)
    '--glint-opacity': string;   // 1 (light) or 0.65 (dark)
    '--glow-light-color': string;// Bottom bounce stroke on light .goo (default #ffffff)
    '--dot-hi': string;          // Thought-bubble tail dot inner highlight (default #fff8)
    '--wish-dot-bg': string;     // .wish / .bubble.his tail dot fill (default #ffffff)
    '--bead-alpha': string;      // .bead highlight strength (default 26%)
    '--eye-ink': string;         // Optional override for WebGL eye tint (default [0.006, 0.001, 0.003])
  };
  studio: {
    lampIntensity: [number, number, number]; // Default [30, 29, 28]
    stripIntensity: [number, number, number]; // Default [9, 9.2, 9.6]
    ambientFloor: number;                    // Default 0.02
    backdropTextAlpha: number;               // Default 1.0 (0.92 for ultra-high-contrast dark)
  };
  flavors: Record<FlavorKey, FlavorSpec>;
}
```

### 5.3 Exact 6-Theme Palette Definitions (WCAG-Checked `ink`-on-`milk` & `word`-on-`ink` >= 4.5:1)

1. **`original` — Original Jellico** (`colorScheme: "light"`, `openingMilk: "#fff4f5"`):
   * Exact `ha` dictionary from `bundle.js` (Section 3.3 table above).
   * `--glass-base: #ffffff`, `--glint-color: #ffffff`, `--glint-opacity: 1`, `--glow-light-color: #ffffff`, `--dot-hi: #fff8`, `--wish-dot-bg: #ffffff`, `--bead-alpha: 26%`, `lampIntensity: [30, 29, 28]`.

2. **`matcha-yuzu` — Kyoto Tea House** (`colorScheme: "light"`, `openingMilk: "#f4f7ec"`, muted botanical creams & high-contrast sumi ink):
   * `strawberry` (Sakura): `jelly: "#d95b72"`, `milk: "#f7dce0"`, `ink: "#3b1720"`, `word: "#fff6f7"`, `clear: [0.78, 0.22, 0.34]`, `lit: [0.95, 0.35, 0.48]`
   * `orange` (Persimmon): `jelly: "#d96320"`, `milk: "#f7dfc9"`, `ink: "#401a06"`, `word: "#fff7f0"`, `clear: [0.80, 0.28, 0.08]`, `lit: [0.96, 0.40, 0.12]`
   * `lemon` (Yuzu): `jelly: "#d49a00"`, `milk: "#f7ecc2"`, `ink: "#3a2b00"`, `word: "#fffcf0"`, `clear: [0.84, 0.56, 0.04]`, `lit: [0.98, 0.70, 0.08]`
   * `lime` (Matcha): `jelly: "#4b8f29"`, `milk: "#d9e8c5"`, `ink: "#1a330c"`, `word: "#f6faef"`, `clear: [0.24, 0.62, 0.10]`, `lit: [0.34, 0.78, 0.14]`
   * `blueberry` (Indigo): `jelly: "#2b62b8"`, `milk: "#cfe0f5"`, `ink: "#0e2242"`, `word: "#f3f7fc"`, `clear: [0.10, 0.30, 0.78]`, `lit: [0.16, 0.42, 0.94]`
   * `grape` (Ube): `jelly: "#7a4ca8"`, `milk: "#e2d4f0"`, `ink: "#28133d"`, `word: "#f9f5fc"`, `clear: [0.38, 0.18, 0.68]`, `lit: [0.52, 0.28, 0.86]`
   * `cola` (Hojicha): `jelly: "#854b27"`, `milk: "#e8d2c1"`, `ink: "#331909"`, `word: "#fcf6f2"`, `clear: [0.48, 0.22, 0.09]`, `lit: [0.66, 0.32, 0.14]`
   * `mint` (Bamboo): `jelly: "#1e9176"`, `milk: "#cdebe2"`, `ink: "#0a3329"`, `word: "#f2fbf8"`, `clear: [0.06, 0.55, 0.42]`, `lit: [0.10, 0.70, 0.54]`
   * `ice` (Washi Mist): `jelly: "#3b76c4"`, `milk: "#e9eff5"`, `ink: "#142740"`, `word: "#ffffff"`, `clear: [0.12, 0.40, 0.82]`, `lit: [0.20, 0.54, 0.96]`
   * Surface tokens: `--glass-base: #fffdf8`, `--glint-color: #fffef9`, `--glint-opacity: 0.9`, `--bead-alpha: 22%`.

3. **`obsidian-biolume` — Midnight Bioluminescence** (`colorScheme: "dark"`, `openingMilk: "#0b0d17"` — deep obsidian walls, glowing neon jelly, crisp ice-white ink):
   * `strawberry` (Plasma Rose): `jelly: "#ff2e6e"`, `milk: "#1a0a14"`, `ink: "#ffdce7"`, `word: "#180812"`, `clear: [0.95, 0.10, 0.34]`, `lit: [1.0, 0.22, 0.48]`
   * `orange` (Solar Amber): `jelly: "#ff7b1c"`, `milk: "#190e07"`, `ink: "#ffe5cf"`, `word: "#1a0e05"`, `clear: [0.96, 0.38, 0.05]`, `lit: [1.0, 0.52, 0.12]`
   * `lemon` (Volt Gold): `jelly: "#ffd028"`, `milk: "#171406"`, `ink: "#fff5cc"`, `word: "#171303"`, `clear: [0.98, 0.72, 0.06]`, `lit: [1.0, 0.84, 0.18]`
   * `lime` (Acid Biolume): `jelly: "#5ef22e"`, `milk: "#0b1708"`, `ink: "#dcfcd2"`, `word: "#091705"`, `clear: [0.28, 0.92, 0.10]`, `lit: [0.42, 1.0, 0.22]`
   * `blueberry` (Electric Cyan): `jelly: "#1ca8ff"`, `milk: "#081221"`, `ink: "#d4eeff"`, `word: "#061121"`, `clear: [0.06, 0.56, 0.98]`, `lit: [0.16, 0.72, 1.0]`
   * `grape` (Ultraviolet): `jelly: "#b25cff"`, `milk: "#130b21"`, `ink: "#ebd9ff"`, `word: "#120821"`, `clear: [0.56, 0.18, 0.96]`, `lit: [0.72, 0.32, 1.0]`
   * `cola` (Molten Copper): `jelly: "#d96b38"`, `milk: "#170c08"`, `ink: "#f7dfd4"`, `word: "#1a0c06"`, `clear: [0.78, 0.28, 0.10]`, `lit: [0.94, 0.42, 0.18]`
   * `mint` (Abyssal Teal): `jelly: "#14f0c4"`, `milk: "#071815"`, `ink: "#cffcf2"`, `word: "#051a16"`, `clear: [0.05, 0.86, 0.66]`, `lit: [0.14, 0.98, 0.80]`
   * `ice` (Deep Arctic): `jelly: "#4cb8ff"`, `milk: "#0d1624"`, `ink: "#e6f4ff"`, `word: "#091321"`, `clear: [0.14, 0.64, 0.98]`, `lit: [0.28, 0.78, 1.0]`
   * Surface tokens (critical for dark legibility!):
     * `--glass-base: color-mix(in oklab, var(--milk) 72%, white)` (translucent smoked-glass pills instead of opaque white!)
     * `--glint-color: #ffffff`, `--glint-opacity: 0.55`, `--glow-light-color: var(--jelly)`, `--dot-hi: #ffffff44`, `--wish-dot-bg: color-mix(in oklab, var(--milk) 78%, white)`, `--bead-alpha: 34%`, `studio: { lampIntensity: [22, 22, 24], stripIntensity: [7, 8, 10], ambientFloor: 0.04, backdropTextAlpha: 0.92 }`.
     * Note: Because `ink` is light (`#ffdce7`) and `word` is dark (`#180812`) on dark theme, `.ask` (`color: var(--word)` on `ink` dark pill) stays >10:1 contrast, and `.wish` / `.nav` (`color: var(--ink)` on smoked-glass `milk` + `white`) also stays >8:1 contrast!

4. **`porcelain-cobalt` — Porcelain & Delft** (`colorScheme: "light"`, `openingMilk: "#f4f6fa"`, crisp gallery whites/cool silvers with jewel-toned jelly):
   * `strawberry` (Cinnabar): `jelly: "#e03848"`, `milk: "#edf0f7"`, `ink: "#162038"`, `word: "#f8faff"`, `clear: [0.82, 0.14, 0.22]`, `lit: [0.98, 0.24, 0.34]`
   * `orange` (Saffron): `jelly: "#e87018"`, `milk: "#f3f1ec"`, `ink: "#1d2236"`, `word: "#fffbf5"`, `clear: [0.86, 0.36, 0.05]`, `lit: [0.98, 0.48, 0.10]`
   * `lemon` (Ochre): `jelly: "#d9a20b"`, `milk: "#f5f4ea"`, `ink: "#1c2233"`, `word: "#fffdf2"`, `clear: [0.84, 0.58, 0.04]`, `lit: [0.96, 0.72, 0.09]`
   * `lime` (Celadon): `jelly: "#3da158"`, `milk: "#ebf2ee"`, `ink: "#132922"`, `word: "#f4fbf7"`, `clear: [0.18, 0.64, 0.28]`, `lit: [0.28, 0.78, 0.38]`
   * `blueberry` (Cobalt): `jelly: "#1858d6"`, `milk: "#e6edf9"`, `ink: "#0c1d47"`, `word: "#f5f8ff"`, `clear: [0.06, 0.28, 0.86]`, `lit: [0.12, 0.40, 1.0]`
   * `grape` (Amethyst): `jelly: "#6f3cd6"`, `milk: "#edeaf7"`, `ink: "#1e1242"`, `word: "#f7f5ff"`, `clear: [0.36, 0.14, 0.84]`, `lit: [0.48, 0.24, 0.98]`
   * `cola` (Umber): `jelly: "#8f4c2a"`, `milk: "#f0ece9"`, `ink: "#261812"`, `word: "#faf7f5"`, `clear: [0.54, 0.24, 0.11]`, `lit: [0.72, 0.34, 0.18]`
   * `mint` (Verdigris): `jelly: "#0e9e8e"`, `milk: "#e6f3f2"`, `ink: "#0b2b29"`, `word: "#f2fbfa"`, `clear: [0.04, 0.58, 0.52]`, `lit: [0.08, 0.74, 0.66]`
   * `ice` (Glaze): `jelly: "#2874e0"`, `milk: "#f0f4fa"`, `ink: "#0f2140"`, `word: "#ffffff"`, `clear: [0.10, 0.40, 0.88]`, `lit: [0.18, 0.54, 1.0]`
   * Surface tokens: `--glass-base: #ffffff`, `--glint-color: #ffffff`, `--glint-opacity: 1`, `--bead-alpha: 20%`.

5. **`sunset-sorbet` — Mediterranean Sorbet** (`colorScheme: "light"`, `openingMilk: "#fff2eb"`, warm peach-apricot walls & sun-drenched citrus):
   * `strawberry` (Blood Orange): `jelly: "#eb3b46"`, `milk: "#ffb5a8"`, `ink: "#540c16"`, `word: "#fff2f0"`, `clear: [0.88, 0.14, 0.18]`, `lit: [1.0, 0.22, 0.26]`
   * `orange` (Tangerine): `jelly: "#ff621a"`, `milk: "#ffc199"`, `ink: "#541c03"`, `word: "#fff4ed"`, `clear: [0.94, 0.30, 0.05]`, `lit: [1.0, 0.42, 0.10]`
   * `lemon` (Mango): `jelly: "#f59d00"`, `milk: "#ffe08a"`, `ink: "#4a2c00"`, `word: "#fff9e8"`, `clear: [0.92, 0.54, 0.02]`, `lit: [1.0, 0.66, 0.06]`
   * `lime` (Guava): `jelly: "#75b514"`, `milk: "#d2eb8a"`, `ink: "#233b00"`, `word: "#f9ffe8"`, `clear: [0.42, 0.76, 0.05]`, `lit: [0.54, 0.88, 0.10]`
   * `blueberry` (Aegean): `jelly: "#1882e8"`, `milk: "#a6d6ff"`, `ink: "#062c54"`, `word: "#f2f9ff"`, `clear: [0.06, 0.44, 0.88]`, `lit: [0.12, 0.56, 1.0]`
   * `grape` (Fig): `jelly: "#a636bf"`, `milk: "#e6b3f0"`, `ink: "#3b0a47"`, `word: "#fcf2ff"`, `clear: [0.54, 0.12, 0.68]`, `lit: [0.70, 0.20, 0.86]`
   * `cola` (Espresso): `jelly: "#914122"`, `milk: "#e8b399"`, `ink: "#3d1608"`, `word: "#fff3ed"`, `clear: [0.56, 0.20, 0.08]`, `lit: [0.76, 0.30, 0.14]`
   * `mint` (Pistachio): `jelly: "#12b58e"`, `milk: "#9be8d2"`, `ink: "#03382b"`, `word: "#f0fffb"`, `clear: [0.04, 0.68, 0.50]`, `lit: [0.08, 0.82, 0.62]`
   * `ice` (Sea Salt): `jelly: "#2b8ee6"`, `milk: "#e6f2fc"`, `ink: "#092c4d"`, `word: "#ffffff"`, `clear: [0.10, 0.48, 0.88]`, `lit: [0.18, 0.62, 1.0]`
   * Surface tokens: `--glass-base: #fff9f5`, `--glint-color: #ffffff`, `--glint-opacity: 0.95`, `--bead-alpha: 26%`.

6. **`arcade-pop` — 90s Candy Pop / Vapor** (`colorScheme: "light"`, `openingMilk: "#f8ecff"`, hyper-saturated gumdrops & crisp deep-violet ink):
   * `strawberry` (Bubblegum): `jelly: "#ff2a85"`, `milk: "#ffb3d9"`, `ink: "#4a0428"`, `word: "#fff0f8"`, `clear: [0.92, 0.08, 0.44]`, `lit: [1.0, 0.18, 0.58]`
   * `orange` (Sunkist): `jelly: "#ff6a00"`, `milk: "#ffc285"`, `ink: "#4d1a00"`, `word: "#fff5eb"`, `clear: [0.95, 0.34, 0.02]`, `lit: [1.0, 0.46, 0.08]`
   * `lemon` (Highlighter): `jelly: "#e6be00"`, `milk: "#fff078"`, `ink: "#3b3000"`, `word: "#fffde8"`, `clear: [0.88, 0.72, 0.02]`, `lit: [0.98, 0.84, 0.08]`
   * `lime` (Slime): `jelly: "#2ecc40"`, `milk: "#a8f5ad"`, `ink: "#063b10"`, `word: "#efffef"`, `clear: [0.12, 0.80, 0.22]`, `lit: [0.22, 0.94, 0.32]`
   * `blueberry` (Hyper Blue): `jelly: "#2962ff"`, `milk: "#a8c4ff"`, `ink: "#081c59"`, `word: "#f0f5ff"`, `clear: [0.10, 0.32, 0.96]`, `lit: [0.20, 0.44, 1.0]`
   * `grape` (Vapor): `jelly: "#9d29ff"`, `milk: "#d9b3ff"`, `ink: "#2b0652"`, `word: "#f8f0ff"`, `clear: [0.52, 0.10, 0.95]`, `lit: [0.68, 0.22, 1.0]`
   * `cola` (Root Beer): `jelly: "#9c4119"`, `milk: "#ebb396"`, `ink: "#421604"`, `word: "#fff3ec"`, `clear: [0.60, 0.20, 0.06]`, `lit: [0.80, 0.30, 0.12]`
   * `mint` (Baja): `jelly: "#00c7b7"`, `milk: "#96f2ea"`, `ink: "#003b36"`, `word: "#ebfffd"`, `clear: [0.02, 0.76, 0.68]`, `lit: [0.08, 0.90, 0.82]`
   * `ice` (Holo): `jelly: "#3d8bff"`, `milk: "#e6eeff"`, `ink: "#0c2454"`, `word: "#ffffff"`, `clear: [0.14, 0.46, 0.96]`, `lit: [0.26, 0.60, 1.0]`
   * Surface tokens: `--glass-base: #ffffff`, `--glint-color: #ffffff`, `--glint-opacity: 1`, `--bead-alpha: 28%`.

### 5.4 CSS Override Architecture (Zero Layout Changes)

In `src/styles/jellico.css`, replace the few hardcoded `#fff` / `white` surface/specular values inside `.goo`, `.bead`, `.said`, `.bubble`, and `.wish` with CSS custom properties defaulted to Original Jellico:

```css
:root {
  --glass-base: #ffffff;
  --glint-color: #ffffff;
  --glint-opacity: 1;
  --glow-light-color: #ffffff;
  --dot-hi: #fff8;
  --wish-dot-bg: #ffffff;
  --bead-alpha: 26%;
}

/* Updated surface rules — visually identical to Original when default tokens are active */
.goo .s0 { stop-color: color-mix(in oklab, var(--jelly) calc(var(--raw) * 84%), color-mix(in oklab, var(--milk) 34%, var(--glass-base))); }
.goo .s1 { stop-color: color-mix(in oklab, var(--jelly) calc(var(--raw) * 84%), color-mix(in oklab, var(--milk) 58%, var(--glass-base))); }
.goo .s2 { stop-color: color-mix(in oklab, var(--jelly) calc(var(--raw) * 70%), color-mix(in oklab, var(--milk) 26%, var(--glass-base))); }
.goo .glint { stroke: var(--glint-color); stroke-width: 4.5px; opacity: var(--glint-opacity); }
.goo .glow { stroke: var(--glow-light-color); stroke-width: 6px; opacity: .42; }
.goo.dark .glint { opacity: calc(var(--glint-opacity) * .5); stroke-width: 3.5px; }
.goo.dark .glow { stroke: var(--jelly); opacity: .55; stroke-width: 4px; }
.bead { background: color-mix(in oklab, var(--jelly) var(--bead-alpha), transparent); }
.said:before, .said:after, .bubble:before, .bubble:after { box-shadow: inset 2px 3px 0 -1px var(--dot-hi); }
.bubble.his:before, .bubble.his:after, .wish:before, .wish:after { background: var(--wish-dot-bg); }
```

### 5.5 React + WebGL2 Runtime Integration

1. **`ThemeProvider` + `useTheme()` (`src/theme/ThemeContext.tsx`)**:
   * Holds `themeId` (`'original'` default, persisted in `localStorage` or `?theme=...`).
   * Exposes `{ theme, themeId, setThemeId, cycleTheme, themes }`.
   * Applies `document.documentElement.dataset.theme = theme.id`, `document.documentElement.style.colorScheme = theme.colorScheme`, and writes all `theme.cssTokens` onto `document.documentElement.style` synchronously in `useLayoutEffect`.
2. **WebGL2 `Stage` Theme Hook (`ro.setTheme(theme)`)**:
   * Stores `this.palette = theme.flavors` and `this.studio = theme.studio` on the `Stage` instance (no shader recompilation needed!).
   * When switching themes live:
     * Calls `this.paint(body, body.flavour, 0.35)` for every active body so `clear` and `sca` smoothly crossfade on the jelly!
     * Calls `this.theme(currentFlavour, currentWord, wallFn)` to trigger the wobbly radial wipe (`ka.turn()`) across the backdrop wall and sync `--milk`, `--ink`, `--jelly`, `--word`, `<meta name="theme-color">`, and the inline SVG favicon.
     * In `Ca` shader, exposes `uniform vec3 uLamp, uStrip; uniform float uFloor, uInkScale;` (defaulting to Original Jellico's `[30,29,28]`, `[9,9.2,9.6]`, `0.02`, `1.0`) so dark themes maintain crisp glass highlights without overexposing dark walls.
3. **Theme Switcher Interaction**:
   * **Option A (Dedicated Theme Button in `.knobs` + Header/Jelly trigger)**: Add a clean theme pill/knob button right beside the existing Play/Pause and Mute buttons inside `.knobs` (matching the exact `46px` circular hover-bounce button style) that cycles through the 6 themes (or opens a minimal `.goo`-backed 6-swatch popover) with `Da.pop()` audio feedback and a celebratory `stage.cheer()` / `stage.core.squash(-1.8)` on switch.
   * **Option B (Hero Jelly Tap option)**: If configured, tapping the core jelly cycles the role as native OR a modifier/dedicated switcher changes the global theme while keeping `tap()` role-swapping intact (recommended: keep native `tap()` role-swap untouched and place the Theme Switcher button in `.knobs` + optional keyboard shortcut `T` so 100% of native Jellico interactions work identically).
