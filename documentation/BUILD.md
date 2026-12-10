# BUILD.md — how the six-stage platform is put together

The build follows `Synthetic Shark Tank – Build Prompt.md`. This file is the shared contract:
what each module owns, how modules talk to each other, and the rules everyone building it follows.
Visual rules are in [DESIGN.md](../DESIGN.md). Data shapes are in [src/lib/tank/types.ts](../src/lib/tank/types.ts).

## 1. What we are building

A web platform that helps product sellers come up with new **physical** product ideas that avoid
**regression to the mean** (AI output drifting towards whatever is most common). Every stage makes
one principle visible to the user.

| Stage | Route | Principle made visible | Module |
|---|---|---|---|
| 1 Brief | `/tank/[id]/brief` | A structured brief keeps every model on the same problem | G |
| 2 Explore | `/tank/[id]/play` | One playful what-if, chosen before any idea is made, opens directions nobody asked for | G |
| 3 Ideas | `/tank/[id]/generate` | Ideas grouped by industry, each beside the obvious answer, with the distance measured | B |
| 4 Prototype | `/tank/[id]/studio` | Ideas become printable objects | D (UI + CAD logic), A (engine) |
| 5 Sharks | `/tank/[id]/sharks` | Named frameworks, visible disagreement | F |
| 6 Plan | `/tank/[id]/report` | Evidence and a repeatable skill | H |

The journey was simplified on 2026-12-09 (owner feedback: too many choices). The route segments and
stage ids `play`, `generate` and `report` are unchanged; only the words the user reads changed
("Explore", "Ideas", "Plan"; "what-if", never "rule-break"). The Idea Tree (`/tree`) and Divergence
(`/map`) screens, their code and their routes are still in the repo but nothing links to them
(`RETIRED_STAGES` in `flow.ts`). Novelty is now shown on the Ideas screen itself.

**Stage 3 in one paragraph.** An "industry" is an area of home life a device could serve
(`config/tank/industries.ts`, a deck of 16). A session shows four at a time, picked to fit the brief.
Each has three ideas (pushed away from the average by the what-if card, the persona and a forced
distant analogy) and one grey "obvious answer" (the plain-prompt idea, labelled "What any AI
suggests"; these are the novelty baseline). Four actions and no others: **Shuffle industries**,
**Shuffle ideas** (per industry), **Augment with AI** (per idea) and **Keep** (per idea, at most 4;
this is `idea.shortlisted`). Every action writes an event; `sessionTimeline(session)` in
`src/lib/tank/timeline.ts` turns the events into the log of everything.

The landing page is `/`. The older research flow (`/session/…`, `/operator`, `/score`, `/history`,
`/log`) still works and is untouched; it lives in `src/app/(legacy)/`.

## 2. Ground rules for everyone building this

1. **Git:** never commit, never push, never stage. The repo owner handles git.
2. **Secrets:** never read, print or copy `.env.local`. Keys are read by the server only. Never send a key or token to the browser, a log or an export.
3. **Data stays local:** session data lives in `data/` (git-ignored). No new outside services.
4. **This is not the Next.js you know** (see `AGENTS.md`): before using a Next.js API you have not seen used in this repo, read the matching guide in `node_modules/next/dist/docs/`.
5. **Design:** build from `DESIGN.md` (clean and light, with the Shark pictures as the only characters). Use the tokens and the components in `src/components/ui/`; no hex values, gradients, blur, glow or ambient animation. Shark pictures come from `SharkPortrait` / `SharkBadge` only.
6. **Own your files.** Each module lists the files it owns in section 6. Do not edit files owned by another module or the shared core files (section 4). If you need a change there, say so in your final report.
7. **One dev server.** The orchestrator runs `next dev` on port 3000 and the Python backend on port 8787. Do not start, stop or restart either, and do not run `next build`. Check your work with `npx tsc --noEmit` and `npx eslint <your files>`, and judge only the errors in your own files.
8. **Prompts** are versioned files: `prompts/<id>.v<major>.<minor>.md` (format in `src/lib/prompts.ts`). Never edit an old version.
9. **Demo mode must always work.** Every model call supplies a scripted `demo()` answer (section 5.2). The whole journey must run with no API keys and with the Python backend switched off (3D then shows an "engine offline" state; novelty falls back to a lexical measure).
10. **Plain English** in everything the user reads. Sentence case. No jargon without a gloss.
11. **Check every screen** at 1440px and 375px wide against `DESIGN.md` sections 1–7 (section 8 below says how to take the screenshot). Open pages through `http://localhost:3000`, not `127.0.0.1`: the dev server blocks scripts for that address, and the page then never leaves its loading state.

## 3. Architecture

```
Browser (Next.js, React 19, Tailwind v4, Framer Motion, three.js)
   │  fetch /api/tank/*
Next.js route handlers (TypeScript)
   ├─ src/lib/tank/store.ts      sessions in data/tank/<id>.json, one writer at a time per session
   ├─ src/lib/tank/llm.ts        the ONE place models are called: Claude, GPT, open-weight; logs every call
   ├─ src/lib/tank/backend.ts    client for the Python service (embeddings, CAD), with a mesh cache
   └─ prompts/tank_*.vX.Y.md     versioned prompts
Python backend (FastAPI, port 8787, folder backend/)
   ├─ POST /embed        sentence embeddings (local model, no data leaves the machine)
   ├─ POST /cad/build    shape program -> watertight STL + OpenSCAD source + printability report
   └─ POST /cad/parts    shape program -> one mesh per part (the viewer's finished look and break-down)
```

- **Session:** one `TankSession` JSON per run (`types.ts`). Routes load it, change it, save it.
- **Long calls:** do the slow work (model calls, CAD builds) first, then apply the result with
  `mutateTank(id, fn)`, which reloads the newest copy and saves atomically. Never hold a stale
  session across an `await` on a model call and then save it.
- **Every mutating route returns the whole updated `TankSession`.**
- **Client:** `useTank()` from `src/components/tank/TankProvider.tsx` gives every stage page the
  session and two functions: `act(action, payload)` for quick changes and `call(path, body)` for
  module routes. The provider also runs the housekeeping in section 5.4.

## 4. Shared core (owned by the orchestrator; do not edit)

| File | What it gives you |
|---|---|
| `src/lib/tank/types.ts` | All types and model-output schemas |
| `src/lib/tank/store.ts` | `createTank`, `getTank`, `mutateTank`, `listTanks`, `logTankEvent`, `newId` |
| `src/lib/tank/llm.ts` | `callModel`, `providerStatuses`, `pickProvider`, `TankLLMError` |
| `src/lib/tank/api.ts` | `tankHandle(fn)`: the wrapper every `/api/tank` route uses. Throw `UserError("…")` for a message the user should see as written (HTTP 400) |
| `src/lib/tank/errors.ts` | `UserError` (pure, importable anywhere) |
| `src/lib/tank/ideas.ts` | `makeIdea(reply, meta)` turns a model reply into a stored `Idea`; `ideaPromptText(idea)`, `dimsText(idea)`, `DRIVER_LABEL`, `OP_LABEL` |
| `src/lib/tank/actions.ts` | `applyAction` (the quick session actions), `typicalBaseline(session)`, `MAX_SHORTLIST` |
| `src/lib/tank/flow.ts` | `STAGES`, `stageStates(session)`, `nextStage(session)` |
| `src/lib/tank/brief.ts` | `buildBrief(answers)`, `briefText(brief)` (the text block every prompt uses) |
| `src/lib/tank/demo/example.ts` | The example brief and the scripted demo ideas |
| `src/lib/tank/demo/fixture.ts` | A fully populated sample session for building screens |
| `src/app/api/tank/session/route.ts`, `status/route.ts` | Session create/read/act, provider and backend status |
| `src/components/tank/TankProvider.tsx` | `useTank()` |
| `src/components/tank/StageRail.tsx`, `StageHeader.tsx`, `Ambient.tsx`, `IdeaThumb.tsx` | The shell |
| `src/components/ui/*` | The UI kit (DESIGN.md section 8) |
| `src/app/(tank)/**/layout.tsx`, `src/app/(tank)/page.tsx` | Layouts and the landing page |
| `src/app/globals.css` | Tokens and `dt-*` utility classes |
| `config/tank/sharks.ts` | The Shark roster (ids, names, roles) |

## 5. Contracts

### 5.1 Session actions: `PATCH /api/tank/session` `{ id, action, ... }`

Quick, synchronous changes, all in the core route (client: `act(action, payload)`):

| Action | Payload | Effect |
|---|---|---|
| `set_answers` | `answers` | Autosave Stage 1 answers |
| `load_example` | – | Fill the example answers |
| `confirm_brief` | – | Build `session.brief` from the answers |
| `update_brief` | `brief` (partial: target_user, problem, context_of_use, constraints, budget, challenge) | Edit the structured brief |
| `choose_provocation` | `card` (a `Provocation`) or `text` (custom) | Save the what-if card in the brief (`brief.provocation`) |
| `choose_persona` | `persona` or `null` | Save or clear the wild-card persona |
| `shortlist` | `ideaId`, `on` | "Keep": send to Prototype and the Sharks (at most 4) |
| `plant`, `prune` | `ideaId` | Retired Idea Tree only |
| `crown` | `ideaId`, `reason?`, `baselineId?` | Choose the winning concept (a reason is required when overruling the panel) |
| `uncrown` | – | Clear the choice |

**Session fields added for Stage 3** (all optional, so older sessions still load): `session.industries`
(the four industry ids on screen), `session.industries_seen` (every industry shown, in order),
`idea.industry` (the industry id an idea was made for; obvious answers have `set: "baseline"` and an
industry), `idea.earlier` (the versions an idea had before Augment with AI, oldest first).

**Log events written by Stage 3** (`session.events`, read with `sessionTimeline`): `industries_shown`
`{ reason: "start" | "shuffle", industries, replaced, removed, kept }`, `ideas_made` `{ industry, ideas,
obvious, domains, demo }`, `ideas_shuffled` `{ industry, removed, kept, ideas, domains }`, `idea_augmented`
`{ id, industry, instruction, before, after, change, version, provider, model }`, `idea_shortlisted` /
`idea_unshortlisted` `{ id, idea, industry }`, `ideas_failed` `{ industry, provider, error }`.

The brief, the what-if card and the persona are locked once any idea exists (`confirm_brief` can be
called again before that; it rebuilds the brief from the answers and keeps the Stage 2 choices).
The server answers 400 with `{ error }` in plain English when an action is not allowed.

### 5.2 Calling a model: `callModel` (server only)

```ts
const { data, model, demo, prompt_version } = await callModel({
  sessionId: s.id,
  mode: s.mode,            // "demo" always returns demo()
  provider: "claude",      // or "gpt" | "open"
  stage: "generate:platform", // label in the run log
  promptId: "tank_platform",  // prompts/tank_platform.vX.Y.md
  vars: { brief: briefText(s.brief) },
  schema: PlatformIdeasOutput,
  check: (d) => (d.ideas.length === 3 ? null : "return exactly 3 ideas"),
  demo: () => demoPlatformIdeas(s, "claude"),
  meta: { set: "platform" },
});
// then, inside mutateTank: s.prompt_versions_used["tank_platform"] = prompt_version;
```

- Validates the reply with the zod schema, retries once with the error as feedback, and writes
  every attempt (prompt, model, output, latency) to the run log (`data/runlog.jsonl`, viewable at `/log`).
- Throws `TankLLMError` with a user-ready message when the provider is not connected or fails.
- `pickProvider(mode, prefer?)` returns the first live provider (default order claude, gpt, open) for
  single-model jobs (cards, personas, CAD, Sharks). In demo mode it returns `"claude"` and the call is scripted.
- Model-output schemas must use only required, simple fields (strings, numbers, enums, arrays, objects).

### 5.3 Module routes (client: `call(path, body)`; all return the updated `TankSession` unless noted)

| Route | Owner | Body | What it does |
|---|---|---|---|
| `POST /api/tank/play` | G | `{ id, action: "deal" }` | Add 4 what-if cards tailored to the brief to `play.cards` (one of each kind) |
| | | `{ id, action: "wildcard" }` | Add 3 eccentric personas to `play.personas` |
| `POST /api/tank/ideas` | B | `{ id, action: "start" }` | Pick four industries for the brief and make their ideas (3 each, spread across the connected lanes) and obvious answers. Idempotent |
| | | `{ id, action: "shuffle_industries" }` | Swap in four other industries with new ideas. Kept ideas stay; obvious answers stay as the baseline |
| | | `{ id, action: "shuffle_ideas", industry }` | Replace that industry's ideas that are not kept |
| | | `{ id, action: "augment", ideaId, instruction? }` | An improved version takes the idea's place (same id); the earlier version goes to `idea.earlier`; its 3D model and novelty point are cleared and made again |
| `POST /api/tank/generate` | B | `{ id, provider, set }` | Retired screen only: one model lane, one set (3 ideas); records a `GenRun` |
| `POST /api/tank/tree` | B | `{ id, action: "seed" }` | Retired Idea Tree only. Plant the seeds if none are planted (idempotent) |
| | | `{ id, action: "iterate", ideaId, instruction?, card?, providers? }` | Grow one branch per provider from an idea |
| | | `{ id, action: "mutate", ideaId, providers? }` | Grow a branch with a random wild twist |
| | | `{ id, action: "merge", ideaId, otherId, note?, provider? }` | Blend two ideas into a hybrid |
| `POST /api/tank/novelty` | E | `{ id }` | Embed any new ideas and recompute `session.novelty` |
| `POST /api/tank/cad` | D | `{ id, action: "generate", ideaId, force? }` | Write and build the idea's shape program (`idea.model3d`) |
| | | `{ id, action: "refine", ideaId, note? }` | Improve the program using the printability report |
| | | `{ id, action: "set_values", ideaId, values }` | Save slider values and rebuild |
| `POST /api/tank/cad/build` | A | `{ program, values? }` | Stateless build. Returns `CadBuild` (not a session). 422 `{ error, errors[] }` for an invalid program, 503 when the backend is offline |
| `GET /api/tank/cad/mesh?hash=` | A | – | The cached binary STL for a built mesh |
| `POST /api/tank/cad/parts` | A | `{ program, values? }` | The model split into its parts for the viewer (`CadParts`); lights, screens and grilles come back filled (`src/lib/tank/finish.ts`). Cached on disk by the build hash. 503 when the backend is offline and it is not cached |
| `POST /api/tank/panel` | F | `{ id, action: "run", control?, force? }` | Four Sharks judge the shortlist (plus a baseline control) |
| `GET /api/tank/export?id=&kind=` | H | – | Downloads: `session`, `calls`, `skill`, `report`, `tree` |

### 5.4 Housekeeping (runs in `TankProvider`, so pages do not have to)

- Ideas exist but `session.novelty` is missing or out of date, and no run is pending → `POST /api/tank/novelty`.
- A kept idea has no `model3d` (new, or just augmented) → `POST /api/tank/cad { action: "generate" }`, two at a time.
- Nothing is planted in the Idea Tree any more: the tree is retired.
- A run is `pending` (for example after a reload) → poll the session every 2 seconds.

### 5.5 The Python backend (`backend/`, port 8787, env `TANK_BACKEND_URL`)

| Endpoint | Request | Response |
|---|---|---|
| `GET /health` | – | `{ ok, embed_engine, cad_engine }` |
| `POST /embed` | `{ texts: string[] }` | `{ engine, dim, vectors: number[][] }` (unit length) |
| `POST /cad/build` | `{ program: ShapeProgram, values?: {key: number} }` | `{ stl_b64, scad, report: PrintReport }`, or 422 `{ error, errors: string[] }` |
| `POST /cad/parts` | `{ program, values?, inlays?: number[] }` | `{ pieces: [{ part, copy, inlay, volume, stl_b64 }] }`, or 422 as above |

The Python service is stateless. The TypeScript bridge (`src/lib/tank/backend.ts`) adds the `hash`
(sha256 of the program and values) and keeps built meshes in `data/cache/mesh/`, so a mesh that was
built once keeps working even if the backend is later switched off.

Shape program semantics (the single source of truth is the comment block in `types.ts`):
millimetres; parts applied in order (`add` = union, `cut` = subtract); every number is an expression
string over the parameter keys; every shape sits on its base and `at` is the centre of its bottom
face; `rot` is degrees about that base centre, applied X then Y then Z; `repeat` n > 1 makes n
copies spaced evenly around the Z axis through the origin. After building, the solid is centred on
X and Y and dropped so its lowest point is z = 0.

Blocking printability checks (all must pass for `printable: true`): watertight manifold solid with
volume above zero; exactly one connected piece; fits a 220 × 220 × 250 mm printer; a flat footprint of at
least 60 mm² on the bed. Non-blocking warnings: overhang share above 15%, walls thinner than 1.2 mm
(from a parameter named like `wall`), a footprint that is small for the height (tips over).

### 5.6 Novelty (owned by E; used everywhere)

- Embedding text: `ideaText(idea)` from `types.ts`.
- `dist` = cosine distance from the centre (mean vector) of the **baseline** ideas.
- `baseline_radius` = mean `dist` of the baseline ideas (a typical "obvious" idea).
- `index` = `clamp(round(100 × (dist / baseline_radius − 0.5) / 2.5), 0, 100)`. So a typical baseline
  idea scores 20 and an idea three times further out than a typical baseline idea scores 100.
- `diversity` of a set = mean pairwise cosine distance inside the set. `uplift` = platform ÷ baseline.
- `rarity` = mean distance to the 3 nearest neighbours among all ideas; `rank` 1 = rarest.
- Novelty signal thresholds (DESIGN.md section 4): index ≥ 60 gets the accent outline, ≤ 35 goes grey. Use `noveltyTone(index)`.

### 5.7 Sharks (owned by F)

Four Sharks, cartoon characters with their own names: Parks (e-commerce and retail), Bucks (money),
Sparks (marketing, brand and people) and **Snarks (the Contrarian)**. Each one's judging style is
modelled on the public investing record of a real investor (`modelled_on` in `config/tank/sharks.ts`:
Lori Greiner, Kevin O'Leary, Barbara Corcoran with Daymond John, Mark Cuban).
Personas are loaded from a knowledge graph (`config/tank/shark-graph.json`: nodes of type shark,
expertise, investment_style, past_deal, pet_hate; typed edges). Every deal and every claim-like node
carries a `source` URL; `validateGraph` rejects a graph without them. Wherever a persona is shown or
exported, say "judging style modelled on the public investing record of <name>" (`modelledOnLine`) and
show `SHARK_DISCLAIMER`. A Shark never speaks as, or for, the real person.
Each Shark scores every option 1–10 on **three** lenses (`LENSES` in `types.ts`): desirability,
viability, feasibility (design thinking), and is decisive on its home lens (Parks and Sparks
desirability, Bucks viability, Snarks feasibility).
The Contrarian also gives a `generic_penalty` of 0–10 and is shown the measured novelty index.
Total = sum of the three lens averages (out of 30) minus the Contrarian's penalty.
A split = two Sharks 3 or more points apart on one lens for one option.
Three call-outs are worked out in code (`calloutsFor`, `panelCallouts` in `panel.ts`) and stored on
`panel.callouts`: most novel (highest measured novelty index), most practical (highest average of
feasibility and viability), most integrated (highest lowest-lens average). The control is left out.
Read a stored panel through `readPanel(session)`: panels stored before the move to three lenses are
ranked again on the three, and their extra lens scores are ignored.

## 6. Modules, owners and files

Each module owns its files and nothing else. "Page" means `src/app/(tank)/tank/[id]/<stage>/page.tsx`.

**Page pattern (important).** A stage `page.tsx` stays a tiny **server** file that exports
`instant = false` and renders one client component, the stage's screen:

```tsx
import BriefScreen from "@/components/tank/brief/BriefScreen";
export const instant = false; // the screen waits for the session, by design
export default function Page() {
  return <BriefScreen />;
}
```

The placeholder pages already have this shape: replace the `Placeholder` import with your screen and
leave the rest. Do not add `"use client"` to a `page.tsx` (Next.js then reports an "instant
navigation" error on every load). Screens are `"use client"` components that call `useTank()`, start
with `<StageHeader stage="…" />` and end with `<StageNext from="…" />`.

**A. Python backend and bridge**
`backend/**`; `src/lib/tank/backend.ts`; `src/app/api/tank/cad/build/route.ts`; `src/app/api/tank/cad/mesh/route.ts`; `src/app/api/tank/cad/parts/route.ts`;
`scripts/dev-all.mjs`; the `dev:all` and `backend` scripts in `package.json`.

**B. Ideas (and the retired generation and tree engine)**
`config/tank/industries.ts`; `src/lib/tank/ideaBoard.ts` (pure: picks, plans, sample answers, writing results and log events), `src/lib/tank/timeline.ts`;
`src/app/api/tank/ideas/route.ts`; `src/components/tank/ideas/**` (the Ideas page renders `IdeasScreen`); `prompts/tank_area_ideas.*`, `tank_area_obvious.*`, `tank_augment.*`; `tests/tank-ideas.cjs`.
Retired, kept in place: `src/lib/tank/generate.ts`, `src/lib/tank/tree.ts`; `config/tank/analogy-domains.ts`, `config/tank/twists.ts`;
`prompts/tank_baseline.*`, `tank_platform.*`, `tank_iterate.*`, `tank_merge.*`; `src/lib/tank/demo/branches.ts`;
`src/app/api/tank/generate/route.ts`, `src/app/api/tank/tree/route.ts`; `src/components/tank/generate/**`.

**C. Idea Tree screen (retired, unlinked)**
The Tree page; `src/components/tank/tree/**`; `src/lib/tank/treeLayout.ts`; `tests/tank-tree.cjs`.

**D. Prototype studio**
`src/lib/tank/cad.ts`; `prompts/tank_cad.*`; `src/lib/tank/demo/shapes.ts`; `src/app/api/tank/cad/route.ts`;
the Studio page; `src/components/tank/studio/**`; `src/components/tank/three/**`; the inside of `src/components/tank/IdeaThumb.tsx`
(keep its props); `tests/tank-cad.cjs`.

**E. Novelty (the Divergence screen is retired, unlinked; the measurement is used by Ideas)**
`src/lib/tank/novelty.ts` (pure maths), `src/lib/tank/noveltyServer.ts`; `src/app/api/tank/novelty/route.ts`;
the Map page; `src/components/tank/map/**`; `tests/tank-novelty.cjs`.

**F. Shark panel**
`config/tank/shark-graph.json`, `config/tank/frameworks.ts`; `src/lib/tank/sharks.ts`, `src/lib/tank/panel.ts`;
`prompts/tank_shark.*`, `tank_recommend.*`; `src/lib/tank/demo/panel.ts`; `src/app/api/tank/panel/route.ts`;
the Sharks page; `src/components/tank/sharks/**`; `tests/tank-panel.cjs`.

**G. Brief and Explore**
The Brief and Explore pages (Explore keeps the route segment `play`); `src/components/tank/brief/**`, `src/components/tank/play/**`; `src/lib/tank/play.ts`;
`config/tank/rulebreak-cards.ts`, `config/tank/personas.ts`; `prompts/tank_rulebreak.*`, `tank_personas.*`;
`src/app/api/tank/play/route.ts`; `tests/tank-play.cjs`.

**H. Plan and exports**
The Plan page (route segment `report`); `src/components/tank/report/**`; `src/lib/tank/exports.ts`; `src/app/api/tank/export/route.ts`;
`src/app/(tank)/tank/[id]/log/page.tsx` (the run log); `tests/tank-exports.cjs`.

## 7. Demo mode and the example brief

- `session.mode === "demo"`: every model lane returns scripted answers. The example brief (busy working
  parents whose family information is said out loud and then lost: an AI-native device in the vein of
  the Plaud NotePin) has hand-written ideas in `src/lib/tank/demo/example.ts`:
  four industries with three ideas and one obvious answer each (`EXAMPLE_BY_INDUSTRY`) and three scripted
  augments. For any other brief, industry or shuffle, sample answers are built from the brief's own words.
- A session is `live` when at least one provider is connected and the user starts a live run.
  In a live session, lanes without a connection are shown as "not connected" and skipped.
- Demo output is always labelled as demo on screen and flagged `mock: true` in the run log.
- `POST /api/tank/session { fixture: true }` creates a fully populated sample session
  (ideas, a small tree, novelty, a panel result) for building and reviewing screens.

## 8. Checking your work

- Types and lint: `npx tsc --noEmit` and `npx eslint <files>`.
- Unit tests: `node --test tests/*.cjs` (the harness at the top of `tests/journey.cjs` shows how to load TypeScript). Python: `uv run --project backend pytest`.
- Screenshots: `node "$SHOT" --url http://localhost:3000/<path> --out <file.png> --w 1440 --port <your port>`
  (the orchestrator gives each builder the script path and a port). Options: `--h`, `--wait <ms>`,
  `--full` (whole page), `--click "Button text"` (repeatable, clicks before the shot), `--eval "<js>"`.
  It prints a sideways-overflow check and any console errors. Check 375 and 1440 wide: nothing may
  scroll sideways and there must be no console errors. Then look at the picture.
- The dev server log is in the scratch folder (`dev.log`); read its tail when a route fails.
- A fixture session id for screen work: `curl -s -X POST localhost:3000/api/tank/session -H 'content-type: application/json' -d '{"fixture":true}'`.
