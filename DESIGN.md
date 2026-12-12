# DESIGN.md

The design system for Synthetic Shark Tank. Every screen of the seven-stage journey is built from
this file. If a screen needs something that is not here, add it here first, then build it.

History: the first version of this file was "The Deep Tank", a dark, glowing ocean theme taken from
the visual section of `Synthetic Shark Tank – Build Prompt.md`. The team rejected it on 2026-12-08 as
looking machine-made. This version replaces it. The older research pages (`/classic`, `/operator`,
`/score`, `/history`, `/log`, `/session/…`) keep their own look and are not covered here.

## 1. Concept

**Clean, light and quiet, with the Sharks as the only characters.**

Three rules follow:

1. **The page stays out of the way.** An off-white page, white panels, near-black text. No gradients,
   no blur, no glow, no background animation, no decorative icons.
2. **Colour is rare, so it means something.** The Shark pictures bring the colour. The interface adds
   one blue accent and one red for warnings.
3. **The Sharks are the personality.** Parks, Bucks and Sparks appear as their pictures wherever a
   Shark speaks or is named. Everything else is typography and space.

## 2. Colour tokens

**The app follows the group's slide deck** (December 2026): a cream page (`abyss` #faf5ea), warm white
panels (`navy` #fffdf8), navy ink for text (`foam` #1e3348), the deck's blue as the accent (`cyan`
#2f6fb0), Fraunces for headings (`--font-display`), and panels and main buttons as stickers (a navy
outline with a hard offset shadow). The values below that differ are superseded by `globals.css`.

Defined once in `src/app/globals.css` (`@theme`) and used as Tailwind classes (`bg-abyss`, `text-foam`, …).
Never type a hex value in a component; use the token.

The token **names are historical** (they come from the dark theme and are used across every screen).
Read them by the "Means" column, not by the name.

| Token | Means | Hex | Use |
|---|---|---|---|
| `abyss` | Page | `#FAFAF9` | Page background |
| `navy` | Panel | `#FFFFFF` | Panels, cards, inputs, dialogs |
| `ocean` | Raised | `#F1F1EF` | Quiet tiles, hover states, chart backgrounds, inset areas |
| `ocean-hi` | Raised, hover | `#E6E6E3` | Hover on a raised surface |
| `foam` | Text | `#17191C` | Body text, headings, primary buttons |
| `mist` | Muted text | `#62676F` | Secondary text, labels, axes |
| `mist-hi` | Stronger muted text | `#474C54` | Lead paragraphs, muted text on raised surfaces |
| `faded` | Near the average | `#70757C` | Ideas close to the baseline |
| `cyan` | Accent | `#1557D6` | Links, focus, selection, **the novelty signal** |
| `cyan-soft` | Accent tint | accent at 8% | Selected rows, accent chips |
| `coral` | Warning | `#C2362B` | Warnings, errors, and the Contrarian Shark |
| `coral-soft` | Warning tint | warning at 8% | Warning backgrounds |
| `line` | Hairline | text at 10% | The 1px border on panels and dividers |
| `line-strong` | Strong line | text at 22% | Input borders, dividers that must read |
| `glass` | Panel | `#FFFFFF` | Same as `navy`; kept for older code |

Contrast on white: text 17:1, muted text 5.7:1, accent 6.2:1, warning 5.4:1, near-the-average 4.6:1.
Body text is never smaller than 14px.

Colour never carries meaning alone. Baseline against platform, model identity, warnings and Shark
verdicts always have a label, an icon or a shape as well.

### Industry colours (the Ideas board only)

Each industry on the Ideas board gets one of six colours, by its place on the board (so hiding an
industry with the filter never changes the others' colours). Defined as plain variables
`--industry-1` … `--industry-6` in `src/app/globals.css` (teal, violet, amber, pink, olive, indigo),
all 4.5:1 or better on white, never the novelty blue or the warning red. Used through
`industryStyle()` (`src/components/tank/ideas/industryColor.ts`) for: the industry tile (a 4px left
border, a 9% tint, the icon), the lines from the brief and to its ideas, a stripe down the left of
each idea card, the filter chip and the star of a kept idea. The colour only groups: every one of
these also carries the industry's name or sits next to it. The novelty outline on a card stays the
accent blue.

### Model identity (no extra colours)

The three models are told apart by **shape and letter**, not by hue:

| Model lane | Letter | Marker shape (charts, tree badges) |
|---|---|---|
| Claude | `C` | Circle |
| GLM (Z.ai) | `Z` | Square |
| Kimi (Moonshot) | `K` | Triangle |

Sessions saved before GPT was dropped still show its ideas with a `G` in a square, labelled "GPT (earlier run)".

### Baseline against platform

Baseline ideas (from a plain prompt) are drawn hollow and grey. Platform ideas (from the process) are
drawn solid, in the accent when they are far from the average. This is the most important picture in
the product: **a tight grey cluster and a wide blue spread.**

## 3. Typography

One family, Geist, for everything; Geist Mono for numbers.

| Role | Family | Tailwind | Notes |
|---|---|---|---|
| Headings | Geist | (default on `h1`–`h3`) | Semibold (600), letter-spacing `-0.025em`, line-height 1.12 |
| Body | Geist | `font-sans` | 400/500, 16px base, line-height 1.55 |
| Scores and data | Geist Mono | `font-mono` / `dt-num` | Tabular numbers. Every score, distance, dimension and model id |

Scale (px): 13 label · 14 small · 16 body · 18 lead · 20 h3 · 30–36 h2 and stage titles · 40–60 hero.
Labels are 13px, medium, colour `mist`, sentence case (class `dt-label`). **No tracked capitals.**
Sentence case everywhere. No exclamation marks.

## 4. The novelty signal

Each idea has a novelty index from 0 to 100 (how far it sits from the centre of the baseline ideas;
see `src/lib/tank/novelty.ts`). It is shown the same way everywhere:

| Novelty index | Reading | Treatment | Class |
|---|---|---|---|
| 60–100 | Far from the average | A 1.5px accent outline, stronger as the index rises; the number in the accent | `dt-glow` (+ `--glow` 0–1), `dt-glow-text` |
| 36–59 | Some distance from the average | Normal text and border | — |
| 0–35 | Close to the average | Grey (`faded`), slightly reduced opacity | `dt-faded` |

Use the `<NoveltyGlow index={n}>` wrapper or the `noveltyTone(n)` helper (`src/components/ui/novelty.tsx`)
so the thresholds live in one place. The number is always shown beside the outline, in mono.
(The class and component names keep the word "glow" from the old theme. Nothing glows.)

## 5. Shape and space

- **Corner radius:** 12px on panels (`rounded-xl`), 8px on buttons and inputs (`rounded-lg`), full on chips.
- **Borders, not shadows.** Panels have a 1px `line` border and no shadow. Only dialogs have a shadow.
- **Spacing:** 8px grid. Use multiples of 8 (Tailwind `2`, `4`, `6`, `8`, `12`, `16`); 4px only inside small controls.
- **Whitespace:** generous. Page gutters 24px on phones, 32px+ on desktop. Sections are at least 64px apart.
- **Panels:** component `<Panel>`. A panel sits on the page, never inside another panel; inside a panel
  use `tone="inset"` (a raised grey area) or a plain divider.
- **Content width:** 1120–1200px for working screens, 720px for reading and forms.
- **Touch targets:** at least 44px.

## 6. Motion

Almost none. Motion is used only where it explains a change.

- A new idea card may fade and rise once: `y: 8 → 0`, `opacity: 0 → 1`.
- A new branch in the Idea Tree may draw in once from its parent.
- On the Sharks screen, before the first verdict, Snarks rises from below once: a fin first, then the tile
  (400ms in all). It is the only motion on that screen.
- Hovering a Shark (its picture, card or badge) is the one playful exception: the Shark swims
  (lifts, swings and bobs, with a ripple under it) for as long as the pointer stays; Snarks' fin
  rises and sways. It never moves on its own, and the tile takes a faint accent tint. Driven by
  pointer events and `motion` in `src/components/tank/SharkPortrait.tsx`, not CSS :hover.
- Clicking a Shark in the landing line-up (or Enter / Space on it) is the second exception: a short
  burst that matches the Shark, thrown up and out and falling away in about 1.5 s. Sparks: confetti
  and stars. Bucks: gold coins that flip. Parks: shopping bags, price tags and parcels. Drawn in a
  fixed layer over the page (`src/components/tank/landing/SharkBurst.tsx`), so the page never widens.
  Under reduced motion the pieces appear around the Shark and fade in place.
- Every other animation lasts **200–400ms** with **ease-out**. No bouncing, no looping, no ambient motion.
  Shared presets live in `src/components/ui/motion.ts`.
- Loading is a plain spinner (`<Sonar>`, `<Ping>`), always with a sentence saying what is happening.
- **The exception: the two long waits.** Dealing what-if cards (`src/components/tank/wait/DealDeck.tsx`:
  a deck shuffles, deals four cards face up and gathers again) and making ideas
  (`src/components/tank/wait/ThinkingStudio.tsx`: a lightbulb hops out of "the obvious answer" box,
  sparks fly to the right, and the frameworks the engine really applies float and light up in turn).
  These loop until the result arrives; the line under them names the framework at work. Only
  frameworks that are in the engine may appear there.
- **The slide deck's look** (`deck-*` colours, `.deck-sticker`, `font-deck` Fraunces, `font-hand` Caveat in
  `globals.css`) is used only by those two waits (cream scene, navy-outlined pastel stickers, the wavy
  water line with Snarks's fin, Parks, Bucks and Sparks bobbing) and by the handwritten "inspired by our
  in-house entrepreneur" notes beside the example run. The Sharks' own hover and click animations are
  unchanged. Everything else keeps the colours in section 2.
- `prefers-reduced-motion`: everything becomes instant.

## 7. The Sharks

- Pictures live in `public/sharks/` and are listed in `config/tank/sharks.ts` (`image`, `alt`).
- **Use `<SharkPortrait>` and `<SharkBadge>`** (`src/components/tank/SharkPortrait.tsx`) on every screen
  that shows a Shark. Do not place the image files directly, except the large line-up on the landing page.
- A portrait sits on a quiet `ocean` tile with a 12px radius. Sizes: 48–64px beside a verdict, 96px in
  a roster, up to 176px in the landing line-up.
- **Snarks, the Contrarian, has no picture yet** and shows a red fin mark. To add one, make an image in
  the same style (the prompts are in `public/sharks/generation-prompts.json`), save it as
  `public/sharks/snarks-v1.png` and set `image` for Snarks in `config/tank/sharks.ts`.
- The fin mark (`FinMark`) is the logo. It is the only drawn shark element apart from the pictures.

## 8. Components

Tailwind CSS plus shadcn/ui conventions (`src/components/ui/`, `cn()` helper, `class-variance-authority`
variants, Radix primitives), styled with the tokens above. `components.json` is set up so more
shadcn components can be added later.

| Component | File | Notes |
|---|---|---|
| `Button` | `ui/button.tsx` | `primary` (near-black fill, white text), `secondary` and `outline` (white with a border), `ghost`, `danger` (red outline). 44px tall. One primary button per view: the action that completes the current task. A disabled primary is never shown as the next step; say what is still needed instead. Selected states (a chosen toggle) never use the primary fill. |
| `Panel` | `ui/panel.tsx` | White, hairline border. `tone="inset"` for a grey area inside a panel. |
| `Badge`, `ModelChip` | `ui/badge.tsx` | Chips. `ModelChip` shows the lane letter in its shape. |
| `Input`, `Textarea`, `Label`, `Field` | `ui/input.tsx` | White fill, visible border, accent border and outline on focus. |
| `Slider` | `ui/slider.tsx` | Radix slider. Value shown by the caller, in mono. |
| `Dialog` | `ui/dialog.tsx` | Radix dialog on a dimmed page. |
| `Tabs` | `ui/tabs.tsx` | Radix tabs, underline style. |
| `Tip` | `ui/tooltip.tsx` | Radix tooltip, dark on light. |
| `NoveltyGlow`, `NoveltyBadge` | `ui/novelty.tsx` | The only place the novelty signal is implemented. |
| `Score` | `ui/score.tsx` | A mono number with an optional `/max` and a thin bar. |
| `Sonar`, `Ping` | `ui/sonar.tsx` | The loading spinner, block and inline. |
| `SharkPortrait`, `SharkBadge` | `tank/SharkPortrait.tsx` | Shark pictures (section 7). |
| `StageHeader`, `StageNext` | `tank/StageHeader.tsx` | Stage label, title, one instruction sentence and the one-line "Why this stage" (opens to more), section 10. `StageNext`: while the next stage is locked, a quiet line saying what is still needed (no button); once open, a bar that stays at the bottom of the window with "Continue to …" (secondary while a decision on the stage is still pending). |
| `StageRail` | `tank/StageRail.tsx` | The top bar with the eight stages and their state. |
| `IdeaThumb` | `tank/IdeaThumb.tsx` | A small picture of an idea's 3D model, or its initials. |

## 9. The 3D viewer

three.js on a light scene: the `ocean` grey as the background, a faint grid for the print bed, plain
neutral lighting from above. Models are rendered in a mid-grey matte material so the form reads. The
scene reads its colours from the CSS variables, so it follows the tokens. No auto-spin faster than one
turn per 40 seconds.

## 10. Writing

Plain English, sentence case, short sentences. Say what a thing is before what it is called.
Each stage header is short: the stage label and title, **one instruction sentence** saying what to do
(`task` in `src/lib/tank/flow.ts`), and **one visible line under it, "Why this stage: …"**, naming the
course concept the stage makes visible (`concept`: problem framing, play, regression to the mean,
prototyping, evaluation frameworks, convergence). That line is a disclosure: it opens to the fuller
explanation (`about` and `principle`). Supporting explanation lives behind a clearly labelled
disclosure or tab, never in front of the stage's own action. Numbers always carry their unit or their scale ("0.31 from the baseline centre",
"36.1 / 50", "1.51× more varied"). Avoid theme words ("dive", "surface", "the deep"): say "start",
"back", "sample run".

## 11. Accessibility

- Keyboard: everything reachable and operable. Drag gestures (merge in the Idea Tree) have a button alternative.
- Focus ring: 2px accent outline with 2px offset.
- Charts and the 3D viewer have text summaries.
- Works from 375px wide: no sideways scrolling on any screen.

## 12. Build order

1. The landing page sets the standard.
2. Every other screen matches it: same tokens, same components, nothing extra.
3. After each screen, take a screenshot at 1440px and 375px and check it against sections 1–7. Open
   pages through `http://localhost:3000` (the dev server blocks scripts for `127.0.0.1`).
