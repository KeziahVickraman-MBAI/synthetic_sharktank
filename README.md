# Synthetic Shark Tank

Helps a product seller come up with a **new physical product** that is not the average answer an AI
gives everyone, then measures how far the ideas got from that average. MGMT6114 group project.

Any AI model, asked plainly for a product idea, drifts to the most common answer (regression to the
mean). This platform pushes ideas away from it with a deliberate rule-break, a persona, a forced
distant analogy and three rival models, lets you grow the ideas with the AI in a tree, measures the
distance with embeddings, turns the best ones into printable 3D models, and puts them in front of four
simulated Sharks.

- How it is built: [documentation/BUILD.md](documentation/BUILD.md)
- How it looks: [DESIGN.md](DESIGN.md)
- The specification it follows: `Synthetic Shark Tank – Build Prompt.md`
- Plain-language guide to the ideas: [docs/concepts.md](docs/concepts.md). Process log: [docs/iteration-log.md](docs/iteration-log.md)

## Run it

You need Node 20+ and, for 3D models and meaning-based distances, [uv](https://docs.astral.sh/uv/) (it installs Python for you).

```bash
npm install
cp .env.local.example .env.local   # optional: connect models (see below)
npm run dev:all                    # web app on http://localhost:3000 + Python service on port 8787
```

`npm run dev` starts the web app alone. Everything still works: 3D shows an "engine offline" message
and distances fall back to a word-based measure. Open the app at `http://localhost:3000`, not
`127.0.0.1` (the dev server blocks scripts for that address).

**Running it somewhere else (for example Vercel).** Nothing depends on a particular port or on the
Python service being up. The browser keeps a copy of your session and hands it back if the server
loses it, so a host with no shared disk no longer answers "Session … was not found". For several
people or several server instances at once, attach Upstash Redis (`KV_REST_API_URL` and
`KV_REST_API_TOKEN`), which the app picks up by itself. Without the Python service, 3D models are
off and distances use the word-based measure. To give the Vercel copy 3D, host the Python service online as a Hugging Face
Space and set `TANK_BACKEND_URL` and `TANK_BACKEND_TOKEN` in Vercel: see [docs/deploy-engine.md](docs/deploy-engine.md).

With no models connected, the whole journey runs on scripted sample ideas ("sample run"), so you can
always demonstrate it.

## Connect the models

Edit `.env.local`, then restart. Keys are read by the server only and never reach the browser, a log or an export.

| Lane | What to put in `.env.local` | Notes |
|---|---|---|
| Claude | `ANTHROPIC_API_KEY=…` **or** `CLAUDE_LANE=cli` | The second option uses the Claude sign-in on this machine (run `claude auth login` once in a terminal). Those calls count against that Claude plan. |
| GLM (Z.ai) | `HF_TOKEN=…` (Hugging Face, with "Make calls to Inference Providers") | Through the Hugging Face router. Model id `HF_MODEL_GLM` (default `zai-org/GLM-5.3`). |
| Kimi (Moonshot) | the same `HF_TOKEN` | Through the Hugging Face router. Model id `HF_MODEL_KIMI` (default `moonshotai/Kimi-K3`). |

GLM and Kimi run at temperature about 1.0 for ideas and 0.3 for the Sharks; Claude keeps its defaults. `HF_BASE_URL` points both at another OpenAI-compatible router. On the Ideas stage, "Model settings" → **Compare GLM and Kimi** runs both lanes on the same jobs and shows their diversity side by side.

`MOCK_AI=true` forces scripted sample output on every lane. The landing page shows which lanes are connected.

## The journey

| Stage | What you do | The idea behind it |
|---|---|---|
| 1 Brief | Answer five questions: target user, problem, context of use, constraints, budget. They become a structured brief. | Every model works on the same problem. |
| 2 Play | Pick or write a rule to break, and optionally a "wild card" persona. | March's Technology of Foolishness: act a little foolishly on purpose. |
| 3 Generate | Three models answer twice: plainly (the **baseline**), and with your rule-break, persona and a forced distant analogy (the **platform** set). | Regression to the mean, side by side. |
| 3b Idea Tree | Grow ideas: iterate, mutate, merge two by dragging, prune. Each branch shows who drove it. | Human and AI take turns. |
| 4 Divergence | See how far each idea sits from the average, how varied each set is, and where the models agree. | Novelty is measured, not claimed. |
| 5 Prototype | Each idea becomes a parametric 3D model with sliders and an STL download. | An idea you can hold. |
| 6 Sharks | Four Sharks score the shortlist on desirability, feasibility, viability, market need (Drucker) and novelty (Boden). Snarks, the Contrarian, penalises the generic. | Named frameworks, visible disagreement. |
| 7 Report | The winner, the evidence, the STL pair, and a skill file another agent can follow. | Evidence and a repeatable process. |

Scores: each Shark gives 1–10 on five lenses; an idea's total is out of 50, minus the Contrarian's penalty.
Novelty index: 0–100, where a typical plain-prompt idea scores about 20 and an idea three times as far from the average scores 100.

## Where things live

| What | Where |
|---|---|
| Screens (one folder per stage) | `src/app/(tank)/` and `src/components/tank/<stage>/` |
| Shared components and tokens | `src/components/ui/`, `src/app/globals.css` |
| Data shapes | `src/lib/tank/types.ts` |
| The one place models are called (all three lanes, logging, sample mode) | `src/lib/tank/llm.ts` |
| Server routes | `src/app/api/tank/` |
| Prompts, one file per version | `prompts/tank_*.v<major>.<minor>.md` |
| Questions, rule-break cards, personas, analogy domains | `config/tank/` |
| The Sharks: roster and pictures; knowledge graph; frameworks | `config/tank/sharks.ts`; `config/tank/shark-graph.json`; `config/tank/frameworks.ts` |
| Novelty maths | `src/lib/tank/novelty.ts` |
| Python service: embeddings and CAD | `backend/` (see `backend/README.md`) |
| Sessions, run log, mesh cache (local, git-ignored) | `data/` |

Every model call is logged with its full prompt and output in `data/runlog.jsonl` and shown on each
session's "Run log" page.

## Changing a prompt

Copy e.g. `tank_platform.v1.0.md` to `tank_platform.v1.1.md` (never edit an old version), update the
header, edit, and add an entry to `docs/iteration-log.md`. The newest version is used automatically
(or pin one in `prompts/active.json`).

## Checks

```bash
npm test                              # node tests for the journey logic
uv run --project backend pytest       # Python service tests
npm run lint
npx tsc --noEmit
```

## Working as a team

One git branch per experiment, with commit messages that say what changed and why.

## Earlier research flow

The first version of the project (three Sharks, a six-question brief, Wizard-of-Oz operator tools) is
still available at `/classic` and is unchanged. Its plan is in [documentation/IDEATION.md](documentation/IDEATION.md);
the earlier specs are `ideation_part1*.md`.

### The participant journey

Two main functions, matching the process-flow PDF: **Ideate** (Discover → Define → Develop) then
**Evaluate** (Deliver: Shark review → Refine & test). The plan for the full alignment is in
[documentation/IDEATION.md](documentation/IDEATION.md).

- **Home (`/classic`):** "Find a product idea worth pursuing.", the Shark line-up (Bucks, Parks, Sparks), a compact journey (Ideate: Your brief → Three ideas; Evaluate: Shark review → Refine & test) and one start button. "Meet the Sharks" and "How it works" (the Double Diamond with the refine loop) are optional expandable sections. Mentor/TV presentation options live in a collapsed team-preview section. Old `/welcome` links redirect here with their query parameters preserved.
- **Progress bar:** stages grouped under Ideate and Evaluate, with completed, current, loading and error states.
- **Discover:** six questions about the seller, customers and constraints. Build my brief advances to Define.
- **Define:** confirm or edit the customer, problem and desired outcome. Original answers and the full statement are expandable.
- **Develop:** generate three pitches directly into the selection screen. Edit, replace, set aside or select 1–3 pitches, then send them to the Sharks.
- **Deliver:** the swirling-shark intro reveals the recommendation, risk and compact comparison. Detailed critiques and scores are expandable. Accept the pick or choose another with a reason, directly on this screen.
- **Refine & test** (currently the product brief screen): chosen product, customer, problem, selection rationale and questions to validate. Download a builder kickoff skill ZIP with the chosen product, seller constraints, Shark feedback, validation backlog and six build work packages. A complete Markdown prompt includes all references for chat use. Optional helper-skill discovery can enrich the same bundle.

Research tools (external-idea scoring, conditions, process history, JSON and CSV exports) are available from `/operator`, outside participant navigation. The condition query (`?condition=tool|human|chatgpt`) still works; the latter two use seller context → entered ideas → panel and decision → brief.

The existing session schema remains compatible. Review events are logged together with the selection/decision confirmations instead of requiring extra participant screens.

### Optional build tools

Add helper skills on the finished brief opens needs review and the skill map. The primary builder kickoff download works without helper skills. Cached skills come from `config/skills-index.json`; optional live search uses `GITHUB_TOKEN`. These are optional extensions, not required stages in the core journey.

### Wizard-of-Oz mode (hidden)

- **Operator dashboard:** `/operator` (not linked anywhere). Settings toggle **Source = Operator | AI**
  for new sessions; list of sessions, highlighting those waiting for the operator.
- **Operator view of one session:** `/operator/<session id>`, or press **Ctrl+Shift+O** on the participant's screen.
  Shows the participant's answers live and, when they are waiting, structured fields for the three ideas,
  a regenerated card, or all Shark scores, verdicts, questions and the rationale. "Insert sample" fills
  the demo case; "Let the AI fill this" hands a waiting output to the AI. Each session's source can be switched there.
- The participant sees the same "Generating…" screen and the same results whichever source filled them.
- Every output slot is filled by one function per slot (`src/lib/slots.ts`) with the same data shape,
  whether it came from the operator or the AI.

**Built-in demo:** "Run the built-in demo" on the home page starts a session with the example seller
filled in and the AI source (scripted sample outputs when there is no API key). Works anywhere, including
Vercel with no storage set up: the browser keeps its own copy of the session and sends it with every
request, and the server uses whichever copy is newer. Export also runs in the browser.

**Run a Wizard-of-Oz test on two devices (Vercel):** the operator and the participant must share storage.
In the Vercel project, add **Upstash Redis** from the Marketplace (free tier) and connect it; it sets
`KV_REST_API_URL` and `KV_REST_API_TOKEN`, which the app detects automatically. Without it, Vercel only has
temporary `/tmp` storage that is not shared between server instances (the operator page warns about this), so new sessions there automatically use the AI source.
Locally, everything is stored in `data/` and works without setup.

**AI source without an API key** returns scripted sample outputs for the demo case (demo mode, shown on `/operator`).

### Logging and export

Each session stores: condition, source, questionnaire answers (and whether the demo case was used),
the Gate 1 draft vs final statement, every card with who produced it, every keep / edit / discard /
regenerate action, the Gate 2 selection, all scores and verdicts, the final choice and any override
reason, as a timestamped event log. Export research data from `/operator`:
JSON (everything, plus the AI calls) or CSV (one row per score, for spreadsheets).
Every AI call is also logged with its full prompt and output at `/log`.

### Where things live (earlier flow)

| What | Where |
|---|---|
| The 6 questions and the demo case | `config/questions.ts` |
| The 3 Sharks | `config/sharks.ts` |
| DVF rubric and anchors (placeholder) | `config/rubric.ts` |
| Prompts (one file per version) | `prompts/<id>.v<major>.<minor>.md`; old v1/v2 prompts in `prompts/archive/` |
| Steps, gates, scoring and ranking | `src/lib/flow.ts` |
| Output slots (operator or AI) | `src/lib/slots.ts` |
| Storage (files or Upstash Redis) | `src/lib/store.ts` |
| Skill Sweeper and build-skill export | `src/lib/skills/` (needs, ranking, templates, zip, live sweep) and `src/components/skills/` |
| Cached skill index | `config/skills-index.json` |
| The single function that calls Claude | `src/lib/llm.ts` (temperature is not set: fixed at the API default) |
