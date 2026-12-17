# Jellico — Interactive Mechanics & 6-Theme System Specification

**Primary Sources Inspected:**
- `research/raw/bundle.js`
- `research/raw/bundle.css`
- `research/raw/page-dump.json`
- `research/raw/scroll-0.png` through `scroll-100.png`

---

## 1. Every Interactive Element & State

Jellico combines a **full-viewport fixed WebGL2 raymarched SDF canvas** (`<canvas class="set">`), **reactive 1D spring-perimeter SVG pills** (`.goo` / `.goo.dark` via class `Xo`), a **procedural Web Audio synthesizer** (`Da`), and **scroll-interpolated section stops** (`[data-stop]`).

### 1.1 Global & Ambient Interactions
- **Intro Choreography (`gs`)**: Canvas locked (`locked=true`), core pops in → opens eyes → whirls 6 paired role molds (`Writer/Lawyer`, `Designer/Support`, `Coder/Marketer`, `Researcher/Teacher`, `Analyst/Founder`, `Accountant/HR`) → lands with spring bounce → tosses droplet into navbar → GSAP SplitText reveals `h1`, `.nav` expands from `scaleX: 0.075` (`--raw: 1 -> 0`) and shakes (`Zo.shake`). `Escape` or `#hash` or `prefers-reduced-motion` skips intro.
- **Smooth Wheel & Scroll Physics (`ps`, `ms`)**: Custom damped wheel inertia (`i = 90ms` vs `18ms`). Scroll delta sags navbar SVG perimeter (`Zo.sag(-delta * 0.75)`) and applies vertical inertia to 3D jelly bodies (`stage.drag(delta * 0.0026)`).
- **Reactive `.goo` Pill Physics (`Xo`)**: Every SVG pill maintains a closed spring-mass ring (`k=-460`, neighbor coupling `1500`, damping `8.5`). Cursor proximity bulges perimeter vertices; `pointerdown` dents edge inward (`poke(x, y, -230)`). `ResizeObserver` re-meshes automatically on size change.
- **Hero `<h1>` Letter Squish (`tc`)**: `pointerenter` on any SplitText character squashes (`scaleY: 0.66, scaleX: 1.2`, 90ms) then springs back (`elastic.out(1.1, 0.4)`, 1s).
- **Dynamic Browser Chrome (`Cs`)**: Updates `--milk`, `--ink`, `--jelly`, `--word`, `<meta name="theme-color">`, and inline SVG `<link rel="icon">`.

### 1.2 Navbar (`<header class="nav">`)
- `a.logo[href="#be"]` ("Jellico"): Smooth-scrolls to `#be`.
- 4 Nav Links (`#who`, `#day`, `#team`, `#questions`): Active link receives `aria-current="true"` from `scene.split('-')[0]`. `span.bead` slides with asymmetric elastic lag (`0.28s power3.out` lead, `0.7s elastic.out(1, 0.6)` trail).
- `a.cta` ("Get Jellico", `.goo.dark`): Dynamic `mailto:aryanrana762@gmail.com?...` prefilled with active role AND smooth-scrolls to `#get`.

### 1.3 Hero Controls (`<section class="hero" id="be">`)
- **Direct 3D Jelly Canvas Manipulation**:
  - Hover/Brush: cursor becomes `grab`, fast motion (`>5px`) imparts `knock`.
  - Tap (`<7px`, `<0.4s`): surface indent + ripple + `Da.poke` + `hopUp`; on core cycles 16 roles (`b()`); on detached piece selects or cycles it.
  - Drag & Stretch: SDF tether bridge (`bridges`) + rubbery `Da.stretch`.
  - Pinch-Off: pulling core beyond `min(1.35, halfW * 0.6)` while `helpers < 6` detaches a mini-jelly (`max 6 pieces`) with `<button class="plate">` floating above.
  - Carry & Re-Merge: dropping within `core.scale * 0.6` spirals back into core (`gulp()`).
  - Gaze & Parallax: subtle camera parallax + eye cursor/input/idle tracking + organic blinking + happy `^ ^` eyes.
- **Role Selector (`form.ask`)**: Dynamic `Make {him|this one} {a|an}`, `#role` input (420ms debounced semantic parser supporting emojis, 200+ keywords/suffixes, and letter fallback), `Merge` button (when pieces > 0), `Swap` button.
- **Utility Knobs (`.knobs`)**: Pause/Play auto-cycle (`auto`), Mute/Unmute Web Audio (`sound`).

### 1.4 Mid-Page & Footer Interactive Sections
- **Role Carousel (`#who`)**: 5 visible 3D jellies (3 on `<700px`) across 16 roles; drag/flick, trackpad horizontal wheel, click side jelly, Prev/Next `.arrow` buttons, `ArrowLeft`/`ArrowRight`, 2.6s auto-advance, `type your own` jump to `#be`.
- **Day-in-the-Life (`#day`)**: 4 scroll stops (`day-1..4`: 9 am Lawyer/`cola`, 11 am Accountant/`lime`, 2 pm Support/`blueberry`, 6 pm Teacher/`lemon`).
- **Split-Into-Team (`#team`, `330svh` sticky `.hold`)**: `step 0` (`<24%`), `step 1` (`24-72%`, 4 corner `.mate` helpers with `.plate.mate`), `step 2` (`>=72%`, melt back + cheer + reply bubble).
- **Approval Demo (`#boss`, `grape`)**: 3 interactive `.wish` scenarios (Newsletter, Flour bill, 1,200 photos) morphing Jellico into `tick` / `clock` / `heart` + `What else?`.
- **FAQ Accordion (`#questions`, `orange`, `question`, `"Hmm"`)**: 6 single-open accordion items (`0fr -> 1fr` 0.5s, rotating `+` to `-`).
- **Take Him Home (`#get`, `strawberry`, `ball`, `"Jellico"`)**: `Copy` email button (`Copied` 2.5s), `#want` input, prefilled `mailto:` `Get Jellico` `.fat` link.
- **Footer (`<footer>`)**: 6 anchor links + copyright + disclaimer.

---

## 2. Click-the-Jelly Theme Switcher Design

- **Zero Layout / Choreography Disruption**: All section heights, grids, SDF molds, GSAP entrances, `.goo` spring perimeters, and scroll stops remain 100% identical across all 6 themes.
- **Dual Interaction (1-Click Cycle + Direct Tray)**:
  - A circular `46px × 46px` `.goo` **Theme Jelly Button** with miniature glossy jelly icon (specular glint + tiny twin eyes) filled with the active theme's signature gradient.
  - **Single Click**: Cycles `(themeIndex + 1) % 6` (Original → Midnight Gummy → Matcha & Mochi → Cyber Soda → Sunset Sherbet → Crystal Prism), triggering `--milk`/`--ink`/`--jelly`/`--word` crossfade, WebGL radial wipe, `stage.paint()` crossfade on all visible jellies, `hopUp()`, `Da.pop(0.7)`, and a compact ephemeral pill badge (`"Midnight Gummy • 2/6"`).
  - **Hover / Long-press / ArrowUp**: Opens a compact `.goo` popover tray listing all **6 themes** as glossy jelly swatches for direct jump.
  - **Placement**: Pinned beside/with `.knobs` cleanly on desktop (`bottom: 24px; right: var(--pad); z-index: 6`, with Hero `.knobs` offset cleanly left so they never collide) and inside `.nav` on mobile `<=760px`. Keyboard `T` (outside inputs) also cycles themes; persisted in `localStorage` (`jellico-theme`).

---

## 3. Complete 6-Theme System Specification

All 6 themes preserve all 9 dynamic scroll/role flavor slots (`strawberry`, `orange`, `lemon`, `lime`, `blueberry`, `grape`, `cola`, `mint`, `ice`) with WCAG-verified contrast (`>= 7.3:1` for `--ink` on `--milk` and `--word` on `--ink`).

1. **Theme 1: `original` — Original Jelly** (`light`, `openingMilk: "#fff4f5"`): Exact Jellico original palette.
2. **Theme 2: `midnight` — Midnight Gummy** (`dark`, `openingMilk: "#240b16"`): Backlit bioluminescent darkroom with smoked glass pills (`--glass-base: #0b050d`), glowing neon jelly scatter (`1.45×`), and legible `--wall-word` backdrop letters.
3. **Theme 3: `matcha` — Matcha & Mochi** (`light`, `openingMilk: "#f7dce0"`): Kyoto wagashi botanical glass (Sakura, Persimmon, Yuzu, Matcha, Aizome Indigo, Sweet Taro, Hojicha, Sencha, Raindrop Mochi).
4. **Theme 4: `cyber` — Cyber Soda** (`light`, `openingMilk: "#ffe0ef"`): Electric Ramune arcade with high-key pastel-chrome walls and ultra-saturated fluorescent jellies.
5. **Theme 5: `sunset` — Sunset Sherbet** (`light`, `openingMilk: "#ffc2c7"`): Golden-hour Mediterranean gelato & terracotta warmth.
6. **Theme 6: `crystal` — Crystal Prism** (`light`, `openingMilk: "#f7e6eb"`): Architectural alabaster/porcelain walls with jewel-toned optical quartz jellies.

*(Full per-flavor hex + WebGL linear RGB `clear`/`lit` tables are preserved in `research/01-motion-and-architecture.md` and `src/theme/themes.ts`.)*
