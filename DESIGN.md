# DESIGN.md — "The Deep Tank"

The design system for Synthetic Shark Tank. Every screen of the seven-stage journey is built from
this file. If a screen needs something that is not here, add it here first, then build it.

Source: the visual design section of `Synthetic Shark Tank – Build Prompt.md`. The older research
pages (`/operator`, `/score`, `/history`, `/log`, `/session/…`) keep their light "pitch room" look
and are not covered by this file.

## 1. Concept

A deep-ocean shark tank at night. Ideas float like bioluminescent creatures; the Sharks glide in
the dark at the edges. **Calm, cinematic, premium, never cartoonish.**

Three rules follow from the concept:

1. **Dark water, small lights.** Most of the screen is dark and quiet. Light is rare, so it means something.
2. **Glow means novelty, and nothing else.** See section 4.
3. **Sharks are presences, not mascots.** Silhouettes, fins and monograms. No cartoon faces on Deep Tank screens.

## 2. Colour tokens

Defined once in `src/app/globals.css` (`@theme`) and used as Tailwind classes (`bg-abyss`, `text-foam`, …).
Never type a hex value in a component; use the token.

| Token | Hex | Tailwind name | Use |
|---|---|---|---|
| Abyss | `#050B1A` | `abyss` | Page background |
| Deep navy | `#0B1A33` | `navy` | Panels |
| Ocean blue | `#12305C` | `ocean` | Raised surfaces, inputs, hover states, chart grid |
| Bioluminescent cyan | `#3EF2E0` | `cyan` | The accent: primary actions, focus, **novelty glow** |
| Coral | `#FF6B5B` | `coral` | Warnings, errors, and the Contrarian Shark |
| Soft text | `#E6F1FF` | `foam` | Body text and headings |
| Muted text | `#7C93B5` | `mist` | Secondary text, labels, axes |

Derived tokens (same hues, for borders and tints):

| Token | Value | Use |
|---|---|---|
| `line` | `rgb(230 241 255 / 0.10)` | The 1px light border on glass panels |
| `line-strong` | `rgb(230 241 255 / 0.22)` | Hover borders, dividers that must read |
| `glass` | `rgb(11 26 51 / 0.58)` | Glass panel fill (with `backdrop-blur`) |
| `cyan-soft` | `rgb(62 242 224 / 0.12)` | Selected states, cyan tints |
| `coral-soft` | `rgb(255 107 91 / 0.14)` | Warning tints |
| `ocean-hi` | `#1B4380` | Hover on ocean surfaces |
| `mist-hi` | `#9DB2D0` | Muted text **on ocean surfaces** (plain `mist` on `ocean` is only 4.1:1) |
| `faded` | `#4A6A9C` | "Near the baseline" blue for ideas that have drifted back to the obvious |

Contrast (checked): foam on abyss 16.9:1, foam on navy 15.4:1, mist on abyss 6.2:1, mist on navy 5.4:1,
abyss on cyan 14.6:1 (primary buttons), coral on abyss 7.2:1. Body text is never smaller than 14px.

Colour never carries meaning alone. Baseline vs platform, model identity, warnings and Shark
verdicts always have a label, an icon or a shape as well.

### Model identity (no extra colours)

The three models are told apart by **shape and letter**, not by hue, so the palette stays tight:

| Model lane | Letter | Marker shape (charts, tree badges) |
|---|---|---|
| Claude | `C` | Circle |
| GPT | `G` | Square |
| Open-weight | `O` | Triangle |

### Baseline vs platform

Baseline ideas are drawn in `faded` at reduced opacity. Platform ideas are drawn in `foam`, and
gain cyan glow as their novelty rises. This is the single most important picture in the product:
**a faded cluster and a bright spread.**

## 3. Typography

| Role | Family | Tailwind | Notes |
|---|---|---|---|
| Headings | Space Grotesk | `font-display` | Bold (700), letter-spacing `-0.02em`, line-height 1.05–1.15 |
| Body | Inter | `font-sans` | 400/500, 16px base, line-height 1.6 |
| Scores and data | JetBrains Mono | `font-mono` | Tabular numbers. Every score, distance, dimension and model id |

Scale (px): 12 label · 14 small · 16 body · 18 lead · 24 h3 · 32 h2 · 48 h1 · 64–88 hero.
Labels are 12px, uppercase, letter-spacing `0.14em`, colour `mist` (class `dt-label`).
Sentence case everywhere else. No exclamation marks.

## 4. Glow rules

Glow is the main signal of novelty. **It is used nowhere else**: not on buttons, not on focus
rings, not as decoration.

Each idea has a novelty index from 0 to 100 (how far it sits from the centre of the baseline ideas;
see `src/lib/tank/novelty.ts`).

| Novelty index | Treatment | Class |
|---|---|---|
| 60–100 "breaking new ground" | Cyan soft outer glow: `0 0 0 1px rgb(62 242 224 / .55), 0 0 24px rgb(62 242 224 / .35), 0 0 64px rgb(62 242 224 / .15)`. Stronger as the index rises. | `dt-glow` (+ `--glow` 0–1) |
| 36–59 "in open water" | No glow. Normal `foam` text, `line` border. | — |
| 0–35 "drifting back to the obvious" | `faded` colour, 50% opacity, no glow. | `dt-faded` |

Use the `<NoveltyGlow index={n}>` wrapper or the `noveltyTone(n)` helper (`src/components/ui/novelty.tsx`)
so the thresholds live in one place. The number is always shown next to the glow, in mono.

## 5. Shape and space

- **Corner radius:** 16px on cards and panels (`rounded-2xl`), 12px on inputs and buttons (`rounded-xl`), full on chips.
- **Spacing:** 8px grid. Use multiples of 8 (Tailwind `2`, `4`, `6`, `8`, `12`, `16`); 4px only inside small controls.
- **Whitespace:** generous. Page gutters 24px on phones, 48px+ on desktop. Sections are at least 64px apart.
- **Glass panels:** `glass` fill, `backdrop-blur-xl`, 1px `line` border, 16px radius. Component: `<Panel>`.
  A panel may sit on the page, never on another glass panel (use an `ocean` surface inside instead).
- **Content width:** 1200px for working screens, 720px for reading and forms.
- **Touch targets:** at least 44px.

## 6. Motion (Framer Motion, package `motion`)

- Idea cards **drift gently upwards** when they appear: `y: 16 → 0`, `opacity: 0 → 1`.
- Branches in the Idea Tree **grow like kelp**: the path draws from the parent upwards (`pathLength 0 → 1`), then the node fades in.
- Sharks **slide in from the side** when judging: `x: ±48 → 0`.
- Every animation lasts **200–400ms** with **ease-out**. **No bouncing**: no springs with overshoot.
  Shared presets live in `src/components/ui/motion.ts` (`rise`, `slideIn`, `grow`, `EASE`).
- Ambient motion (particles, light rays, shark silhouettes) is very slow (20–60s loops) and low contrast.
- `prefers-reduced-motion`: all of the above become instant; ambient motion stops.

## 7. Background

- **Plankton:** slow-moving particles on a canvas behind everything (`<Ambient>`). 40–70 particles, 1–2px, opacity ≤ 0.35.
- **Light rays:** a faint gradient from the top of the page, as if light is falling through water.
- Both stay subtle so content stays readable. Text never sits directly on a bright ray.

## 8. Components

Tailwind CSS plus shadcn/ui conventions (`src/components/ui/`, `cn()` helper, `class-variance-authority`
variants, Radix primitives), restyled with the tokens above. `components.json` is set up so more
shadcn components can be added later.

| Component | File | Notes |
|---|---|---|
| `Button` | `ui/button.tsx` | `primary` (cyan fill, abyss text), `secondary` (ocean fill), `ghost`, `danger` (coral outline). 44px tall. No glow. |
| `Panel` | `ui/panel.tsx` | The glass panel. `tone="solid"` for a navy panel without blur. |
| `Badge`, `ModelChip` | `ui/badge.tsx` | Chips. `ModelChip` shows the lane letter in its shape. |
| `Input`, `Textarea`, `Label` | `ui/input.tsx` | Ocean fill, `line` border, cyan focus ring. |
| `Slider` | `ui/slider.tsx` | Radix slider. Value shown in mono. |
| `Dialog` | `ui/dialog.tsx` | Radix dialog on a blurred abyss overlay. |
| `Tabs` | `ui/tabs.tsx` | Radix tabs, underline style. |
| `Tooltip` | `ui/tooltip.tsx` | Radix tooltip. |
| `NoveltyGlow`, `NoveltyBadge` | `ui/novelty.tsx` | The only place glow is implemented. |
| `Score` | `ui/score.tsx` | A mono number with an optional `/max` and a thin bar. |
| `StageHeader` | `tank/StageHeader.tsx` | Stage number, title, one-line purpose, and the principle the stage makes visible. |
| `Ambient` | `tank/Ambient.tsx` | Plankton and light rays. |
| `Sonar` | `ui/sonar.tsx` | The loading state: concentric rings. Always with a sentence saying what is happening. |

## 9. The 3D viewer

three.js with the same dark scene: abyss background, a faint ocean-blue print-bed grid, soft key
light from above and a **cyan rim light** from behind. Models are rendered in a pale matte material
so the form reads. The viewer never auto-spins faster than one turn per 40 seconds.

## 10. Writing

Plain English, sentence case, short sentences. Say what a thing is before what it is called.
Each stage states the principle it makes visible (regression to the mean, play, divergence,
frameworks) in one line under its title. Numbers always carry their unit or their scale ("0.31 from
the baseline centre", "42 / 50").

## 11. Accessibility

- Keyboard: everything reachable and operable. Drag gestures (merge in the Idea Tree) have a button alternative.
- Focus ring: 2px cyan outline with 2px offset (an outline, not a glow).
- Charts and the 3D viewer have text summaries.
- Works from 375px wide: no sideways scrolling on any screen.

## 12. Build order and the self-critique loop

1. Make the landing page stunning first.
2. Match every other screen to it.
3. After each screen: take a screenshot, critique it as a senior product designer at Apple would,
   list the top three visual issues, fix them, then move on. Record the three issues and the fixes
   in `docs/design-critique.md`.
