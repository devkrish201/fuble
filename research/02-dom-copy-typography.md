# Jellico — DOM Structure, Verbatim Copy & Typography Specification

- **Source URL:** `https://jellico.vercel.app/`
- **Document `<title>`:** `Jellico: one AI agent that turns into whoever you need`
- **Captured Viewport / Page Metrics (`page-dump.json`):**
  - `scrollHeight`: `9195px`
  - `innerWidth`: `1036px`
  - `innerHeight`: `743px`
  - `<canvas class="set">`: `width="1148" height="836"`
- **Assets:**
  - Stylesheet: `https://jellico.vercel.app/assets/index-CJJ4PjVG.css`
  - Script: `https://jellico.vercel.app/assets/index-CwtLBr8Y.js`
  - Font Preload: `https://jellico.vercel.app/assets/bagel-fat-one-latin-400-normal-CB1T13M1.woff2` (`as="font"`)

---

## 1. Complete Section-by-Section DOM & Layout Map

Total vertical scroll height is `9195px`, composed of a fixed WebGL2 `<canvas class="set">`, fixed floating piece badges (`.plate`), a fixed floating gooey `<header class="nav">`, `<main>` with 7 sections (`.hero`, `.who`, `.day` [4 `<article class="row">`], `.team` [`330svh` sticky track], `.boss`, `.questions`, `.get`), and `<footer>`.

> Note on GSAP SplitText & `.goo` SVG:
> - On load, GSAP `SplitText` splits `.hero h1` (`type: "words,chars"`, `aria: "auto"`) into `<div aria-hidden="true">` word wrappers containing `<div aria-hidden="true">` character nodes, while placing `aria-label="What do you want your agent to be?"` on `<h1>`.
> - Every `<svg class="goo">` (or `<svg class="goo dark">`) is injected by component `Qo` inside `isolation: isolate` parents as `position: absolute; inset: 0; z-index: -1; pointer-events: none; overflow: visible;` with `<defs>` (`<linearGradient id="_r_*_g">`, `<clipPath id="_r_*_c">`), `<path class="edge flesh">`, `<g clip-path="..."><path class="edge rim wide"><path class="edge rim"></g>`, `<path class="glow">`, and two `<path class="glint">`.

### Root Shell & Global Fixed Layers
```html
<div id="root">
  <canvas class="set" aria-hidden="true" width="1148" height="836"></canvas>
  <div class=""> <!-- gets class="broken" if WebGL 2 fails -->
    <!-- Floating piece badges (component Lo) -->
    <!-- Rendered when pieces are pulled off in Hero:
         <button class="plate" aria-pressed="true|false"><b>{role.word}</b></button> -->
    <!-- Rendered when section #team is at step 1 (out === "team"):
         4x <p class="plate mate"><b style="animation-delay: ...">{word}<span>{doing}</span></b></p> -->
    <p class="hidden" aria-live="polite"><!-- "{N} of 6 pieces are out" when pieces.length > 0 --></p>

    <header class="nav">...</header>
    <main>...</main>
    <footer>...</footer>
  </div>
</div>
```

### Section 0: Sticky Navigation (`<header class="nav">`)
- **Positioning:** `position: fixed; top: 14px; left: 0; right: 0; z-index: 5; isolation: isolate`
- **Layout:** `display: flex; justify-content: space-between; align-items: center; gap: 12px`
- **Scroll Behavior:** Active section link receives `aria-current="true"`, animating `.bead` (`--l`, `--r`) underneath. On `<= 960px`, even links (`:nth-of-type(2n)`, i.e. "What he does", "Questions") hide. On `<= 760px`, `<nav>` hides completely.

### Section 1: Hero (`<section class="hero" id="be" data-stop="be">`)
- **Layout:** `height: 100svh; min-height: 560px; display: grid; grid-template-rows: auto minmax(0, 1fr) auto; justify-items: center; position: relative;`

### Section 2: Who He Can Be (`<section class="who" id="who" data-stop="who">`)
- **Layout:** `min-height: 100svh; display: grid; grid-template-rows: auto minmax(0, 1fr) auto auto; grid-template-columns: minmax(0, 1fr); justify-items: center; text-align: center;`
- **Carousel Behavior:** Shows 5 slots on desktop (`sides = 2`: center + 2 left + 2 right) and 3 slots on `< 700px` (`sides = 1`). When WebGL fails (`.broken`), `.reel ul` switches to a flex-wrapped pill list.

### Section 3: What He Does (`<section class="day" id="day">`)
- **Layout:** Container `.day` holds intro `.say` + 4 `<article class="row">` blocks. Each `.row` is a 2-column grid (`minmax(0,1fr) minmax(0,1fr)`, `min-height: 92svh`, `max-width: 1480px`). On desktop (`min-width: 761px`), even rows (`.row:nth-of-type(2n)`) set `.room { order: 1 }`, alternating left/right character placement and flipping the `.said` thought-bubble tail dots (`:before`, `:after`) from left (`-25px`, `-43px`) to right.

### Section 4: How He Splits (`<section class="team" id="team" data-stop="team">`)
- **Layout:** `height: 330svh;` scroll-driven section wrapping a sticky viewport container `.hold` (`position: sticky; top: 0; height: 100svh; min-height: 540px; max-width: 1480px; grid-template-columns: minmax(0,5fr) minmax(0,7fr)`).
- **Scroll Step Thresholds:** `m = -teamRect.y / Math.max(1, teamRect.h - innerHeight)`:
  - `m < 0.24` → `step = 0` ("Give him the whole job." + dark `.bubble.on`)
  - `0.24 <= m < 0.72` → `step = 1` ("He splits into a team." + 4 `.mate` helpers split out with `.plate.mate` labels)
  - `m >= 0.72` → `step = 2` ("They melt back into one." + light `.bubble.his.on` once `whole === true`)

### Section 5: You Stay the Boss (`<section class="boss" id="boss" data-stop="boss">`)
- **Layout:** `max-width: 1480px; min-height: 100svh; grid-template-columns: minmax(0,1fr) minmax(0,1fr); align-items: center;`

### Section 6: Fair Questions FAQ (`<section class="questions" id="questions" data-stop="questions">`)
- **Layout:** `max-width: 1480px; min-height: 100svh; grid-template-rows: auto minmax(0,1fr); grid-template-columns: minmax(0,5fr) minmax(0,7fr);` (`.answers` spans rows 1–3 in column 2 via `grid-area: 1/2/3`, `.room` sits in row 2 column 1 with orange `"Hmm"` question-mark mold).

### Section 7: Final CTA (`<section class="get" id="get" data-stop="get">`)
- **Layout:** `height: calc(100svh - 138px); min-height: 560px; margin-top: 6svh; display: grid; grid-template-rows: auto minmax(0,1fr) auto; justify-items: center;`

### Section 8: Footer (`<footer>`)
- **Layout:** `min-height: 138px; display: grid; align-content: center; justify-items: center; text-align: center; gap: 2px;`

---

## 2. 100% Verbatim Copy & Content

### Header (`<header class="nav">`)
- **Brand Logo (`<a class="logo">`):** `Jellico`
- **Nav Links (`aria-label="On this page"`):**
  - `Who he can be` (`#who`)
  - `What he does` (`#day`)
  - `How he splits` (`#team`)
  - `Questions` (`#questions`)
- **CTA Button (`<a class="cta">`):** `Get Jellico`

### Section 1: Hero (`#be`)
- **H1:** `What do you want your agent to be?`
- **Subheading (`.sub`):** `Jellico is one AI agent that turns into whoever you need. For a big job, he splits into a whole team.`
- **WebGL2 Fallback Error (`.broken` only):** `This browser can’t draw him. He needs WebGL 2, which any recent Chrome, Edge, Safari or Firefox has.`
- **Hint (`.hint`) states:**
  - Initial (`taught === 0`): `Pull hard and a piece comes off.`
  - After pulling 1+ pieces (`taught === 1 && pieces.length > 0`): `Change this one, or drop it back on him.`
- **Form Controls (`.ask`):**
  - Label (`<label for="role">`): `Make him a ` / `Make him an ` / `Make him ` (or `Make this one a/an/ `)
  - Input (`#role`) placeholder: active role (`designer` / `analyst` / etc.)
  - Merge Button (`.fat.quiet`, shown only when `pieces.length > 0`): `Merge`
  - Swap Button (`.fat`): `Swap`
- **Pulled Piece Badges (`.plate`):** `{role.word}`; sr-only live region: `{t.length} of 6 pieces are out`
- **Bottom-Left Attribution (`.credit`):** `Concept design by 7frames_aryan`
- **Bottom-Right Controls (`.knobs`):**
  - Pause/Play button: `Hold still` / `Carry on changing`
  - Mute/Sound button: `Turn sound on` / `Turn sound off`

### Section 2: Who He Can Be (`#who`) — All 16 Roles
- **H2:** `One agent instead of sixteen.`
- **Carousel `aria-label`:** `Everybody he can be`
- **Arrow `aria-label`s:** `The one before` / `The next one`

| # | Badge / `word` | Spoken/Inline (`say`) | 3D `mold` | `flavour` | Description (`As {a/an} {role}, he {does}`) |
|---:|---|---|---|---|---|
| 1 | `Writer` | `writer` | `pencil` | `lemon` | `As a writer, he drafts the post, fixes the grammar and finds the headline.` |
| 2 | `Designer` | `designer` | `nib` | `grape` | `As a designer, he sketches the logo, picks the colours and lays out the page.` |
| 3 | `Researcher` | `researcher` | `magnifier` | `orange` | `As a researcher, he reads the long reports and brings back the short version.` |
| 4 | `Coder` | `coder` | `code` | `lime` | `As a coder, he builds the page, finds the bug and tells you what it was.` |
| 5 | `Support` | `support agent` | `headset` | `blueberry` | `As a support agent, he answers the easy questions and passes you the hard ones.` |
| 6 | `Marketer` | `marketer` | `megaphone` | `strawberry` | `As a marketer, he plans the launch, writes the ads and checks what worked.` |
| 7 | `Analyst` | `analyst` | `chart` | `mint` | `As an analyst, he turns a messy spreadsheet into one clear chart.` |
| 8 | `Lawyer` | `lawyer` | `scales` | `cola` | `As a lawyer, he reads the contract and marks the parts to worry about.` |
| 9 | `Teacher` | `teacher` | `cap` | `lemon` | `As a teacher, he explains it again, slower, with a better example.` |
| 10 | `Sales` | `sales rep` | `phone` | `grape` | `As a sales rep, he finds the leads, says hello first and follows up.` |
| 11 | `HR` | `HR manager` | `people` | `orange` | `As an HR manager, he sorts the applications and books the interviews.` |
| 12 | `Accountant` | `accountant` | `calculator` | `lime` | `As an accountant, he files the receipts and shows you where the money went.` |
| 13 | `Founder` | `founder` | `rocket` | `mint` | `As a founder, he pokes holes in the idea, then helps you pitch it.` |
| 14 | `Painter` | `painter` | `brush` | `strawberry` | `As a painter, he paints the picture you have in your head.` |
| 15 | `Assistant` | `assistant` | `calendar` | `blueberry` | `As an assistant, he books the meeting, moves the meeting, remembers the meeting.` |
| 16 | `Coach` | `coach` | `whistle` | `orange` | `As a coach, he sets the goal with you and asks how it is going.` |

- **Bottom Prompt (`.more`):** `Swipe to swap, or type your own.` (Fallback: `Pick somebody, or type your own.`)

### Section 3: What He Does (`#day`)
- **H2:** `He changes with your day.`
- **Subheading (`.sub`):** `Say you run a small bakery. This is how one Tuesday with him could go.`
- **Row 1 (`day-1`, `9 am`, `cola`, `scales`):**
  - `.said`: `9 am. You say: Read this lease before I sign it.`
  - `h3`: `He turns into a lawyer.`
  - `p`: `He reads all 14 pages, marks the two lines that could cost you, and writes down what to ask for instead.`
  - `p`: `You get one page of notes in plain words.`
- **Row 2 (`day-2`, `11 am`, `lime`, `calculator`):**
  - `.said`: `11 am. You say: Did we make money in March?`
  - `h3`: `He turns into an accountant.`
  - `p`: `He sorts the receipts, adds it all up, and finds the supplier who charged you twice.`
  - `p`: `You get one number, and the three things that moved it.`
- **Row 3 (`day-3`, `2 pm`, `blueberry`, `headset`):**
  - `.said`: `2 pm. You say: People keep asking if we do gluten-free.`
  - `h3`: `He turns into a support agent.`
  - `p`: `He answers the easy messages the way you would, and keeps the ones that need a person for you.`
  - `p`: `You get two messages to read instead of forty.`
- **Row 4 (`day-4`, `6 pm`, `lemon`, `cap`):**
  - `.said`: `6 pm. You say: Help my son with his fractions.`
  - `h3`: `He turns into a teacher.`
  - `p`: `He explains it with slices of cake, then again another way, for as long as it takes.`
  - `p`: `You get finished homework and a quiet evening.`

### Section 4: How He Splits (`#team`)
- **H2:** `Too big for one? He splits.`
- **Ordered Steps (`<ol>`):**
  1. `Give him the whole job.` — `Say it in one line, the way you would to a friend.`
  2. `He splits into a team.` — `A designer, a writer, a coder and a marketer come off him, and all work at the same time.`
  3. `They melt back into one.` — `You get one finished job from one agent. There is nobody to chase.`
- **Prompt & Reply Bubbles:**
  - User prompt (`.bubble`): `Get my bakery online by Friday.`
  - Jellico reply (`.bubble.his`): `Done! Your bakery is open online.`
- **4 Split Team Labels (`.plate.mate`):**
  - `Designer` / `draws the pages`
  - `Writer` / `writes the menu`
  - `Coder` / `builds the site`
  - `Marketer` / `tells the town`

### Section 5: You Stay the Boss (`#boss`)
- **H2:** `You stay the boss.`
- **4 Vows (`<ul>`):**
  1. `He asks first.` — `Anything that sends, spends or deletes waits for your yes. Try it with him.`
  2. `He shows his work.` — `Every answer says where it came from, so you can check it.`
  3. `He owns up.` — `When he isn’t sure, he says so instead of guessing.`
  4. `He forgets when you ask.` — `Tell him to drop something, and it’s gone.`
- **Interactive Approval Scenarios (`.wish`):**
  1. `The newsletter is ready for 214 people. Shall I send it?` → `Yes, send it` (`Sent. I’ll tell you when people write back.`, `tick`) / `Not yet` (`Okay. It stays here until you say so.`, `clock`)
  2. `The flour bill is due on Friday. Shall I pay it?` → `Yes, pay it` (`Paid. The receipt is with the others.`, `tick`) / `Not yet` (`Okay. I’ll ask you again on Thursday.`, `clock`)
  3. `I found 1,200 blurry photos. Shall I delete them?` → `Yes, delete` (`Gone. You can have them back for 30 days.`, `tick`) / `Keep them` (`Kept. Every last blurry one.`, `heart`)
  - Follow-up button: `What else?`

### Section 6: Questions (`#questions`)
- **H2:** `Fair questions.` (`Hmm`, `orange`, `question`)
- **6 FAQ Items:**
  1. `Can I use him today?` — `No. Jellico is a concept design by 7frames_aryan. There is no app behind this page yet. If you want one, press Get Jellico and say what for.`
  2. `Why is he made of jelly?` — `Jelly can take any shape and still be the same jelly. You get to know one character, and he changes to suit the work.`
  3. `Why one agent instead of sixteen?` — `Sixteen agents are sixteen things to set up, and you have to know which one to ask. With one, you just say what you need.`
  4. `How many can he split into?` — `As many as the job has parts. On this page you can pull off 6 pieces and change each one.`
  5. `What can I do with him here?` — `Poke him, pull him, and drag a piece off. Swipe through everybody he can be, or type any job at the top of the page and he turns into it.`
  6. `How is the page made?` — `With React, TypeScript, GSAP and WebGL 2. He is drawn live in your browser while you watch, so nothing here is a video.`

### Section 7: Final CTA (`#get`)
- **H2:** `Take him home.` (`Jellico`, `strawberry`, `ball`)
- **Subheading (`.sub`):** `He’s a concept design for now. Say who you would want him to be, and it goes to the person who made him.`
- **Hint (`.hint`):** `Opens your email app. Or write to aryanrana762@gmail.com Copy` (`Copied` for `2500ms`)
- **Form (`.ask`):** `Mine should be a/an ` + `#want` + `Get Jellico` (`mailto:aryanrana762@gmail.com?subject=I%20want%20a%20Jellico&body=...`)

### Section 8: Footer (`<footer>`)
- **Nav Links:** `Back to the top` (`#be`), `Who he can be` (`#who`), `What he does` (`#day`), `How he splits` (`#team`), `Who is the boss` (`#boss`), `Questions` (`#questions`)
- **Copyright:** `© 2026 7frames_aryan. All rights reserved.`
- **Disclaimer:** `Jellico is a concept design, not a real product. The bakery and its numbers are made up.`

---

## 3. Typography & Fonts

### `@font-face` Declarations (`bundle.css`)
- **`Bagel Fat One`** (400): `https://jellico.vercel.app/assets/bagel-fat-one-latin-400-normal-CB1T13M1.woff2`, fallback `https://jellico.vercel.app/assets/bagel-fat-one-latin-400-normal-BFAfIXLM.woff`
- **`Figtree Variable`** (300–900): `https://jellico.vercel.app/assets/figtree-latin-wght-normal-D_ZTVpCC.woff2` (Latin) and `https://jellico.vercel.app/assets/figtree-latin-ext-wght-normal-DCwSJGxG.woff2` (Latin-ext)

### Font Stacks (`:root`)
- `--fat`: `"Bagel Fat One", system-ui, sans-serif`
- `--text`: `"Figtree Variable", system-ui, sans-serif`

### Typographic Scale
- `body`: `--text`, `550`, `19px`, line-height `1.45`
- `h1`: `--fat`, `400`, `clamp(38px, min(5.2vw, 9svh), 92px)` (`<=760px`: `clamp(37px, 11.2vw, 60px)`), line-height `1.02`
- `h2`: `--fat`, `400`, `clamp(38px, min(5.6vw, 10svh), 92px)` (`<=760px`: `clamp(37px, 11.2vw, 60px)`), line-height `1.02`
- `.who h2`: `clamp(37px, min(4.9vw, 8.4svh), 84px)`
- `.tale h2`, `.vows h2`, `.questions h2`: `clamp(38px, min(5vw, 9.4svh), 74px)`
- `.talk h3`: `clamp(33px, min(3.9vw, 7svh), 62px)` (`<=760px`: `clamp(30px, 8.6vw, 44px)`)
- `.tale h3`, `.vows h3`: `clamp(24px, 2.1vw, 31px)`, line-height `1.15`
- `.answer h3`: `clamp(20px, 1.75vw, 26px)`, line-height `1.15`
- `.sub`: `clamp(18px, 1.5vw, 23px)` (`<=760px`: `17.5px`), line-height `1.4`
- `.logo`: `29px` / `46px` (`<=760px`: `27px`)
- `.nav nav a`: `18px`, weight `700`, line-height `46px`
- `.cta`: `19px`, line-height `46px` (`<=760px`: `18px` / `44px`)
- `.ask input#role`: `30px` (`<=760px`: `26px`); `#want`: `27px` (`<=760px`: `22px`)
- `.fat`: `22px` (`.wish .fat`: `20px`; `<=760px`: `20px`)

---

## 4. Layout, Spacing, Z-Index & Breakpoints
- `--pad`: `clamp(16px, 3.4vw, 48px)`
- `--boing`: `linear(0, .009, .035 2.1%, .141, .281 6.7%, .723 12.9%, .938 16.7%, 1.017, 1.077, 1.121, 1.149 24.3%, 1.159, 1.163, 1.161, 1.154 29.9%, 1.129 32.8%, 1.051 39.6%, 1.017 43.1%, .991, .977 51%, .974 53.8%, .975 57.1%, .997 69.8%, 1.003 76.9%, 1.004 83.8%, 1)`
- `--flow`: `.85s ease-in-out` (`:root.light`: `.5s steps(5)`)
- Breakpoints: `1000px`, `960px`, `760px`, `700px` (JS carousel sides), `380px`, and `prefers-reduced-motion: reduce`.
