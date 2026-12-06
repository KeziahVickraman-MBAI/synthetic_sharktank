# Synthetic Shark Tank

Helps an e-commerce seller ideate a **new physical product** for their store, then puts the ideas
in front of a panel of three Sharks. MGMT6114 group project.

Plain-language guide: [docs/concepts.md](docs/concepts.md). Process log: [docs/iteration-log.md](docs/iteration-log.md).
Earlier specs (`ideation_part1*.md`) describe the broader v1/v2 platform; the current scope is the revision brief (v3).

## Run it

```bash
npm install
cp .env.local.example .env.local   # optional: add ANTHROPIC_API_KEY
npm run dev                         # http://localhost:3000
```

## The participant journey

Two main functions, matching the process-flow PDF: **Ideate** (Discover → Define → Develop) then
**Evaluate** (Deliver: Shark review → Refine & test). The plan for the full alignment is in
[documentation/IDEATION.md](documentation/IDEATION.md).

- **Home:** "Find a product idea worth pursuing.", the Shark line-up (Bucks, Parks, Sparks), a compact journey (Ideate: Your brief → Three ideas; Evaluate: Shark review → Refine & test) and one start button. "Meet the Sharks" and "How it works" (the Double Diamond with the refine loop) are optional expandable sections. Mentor/TV presentation options live in a collapsed team-preview section. Old `/welcome` links redirect here with their query parameters preserved.
- **Progress bar:** stages grouped under Ideate and Evaluate, with completed, current, loading and error states.
- **Discover:** six questions about the seller, customers and constraints. Build my brief advances to Define.
- **Define:** confirm or edit the customer, problem and desired outcome. Original answers and the full statement are expandable.
- **Develop:** generate three pitches directly into the selection screen. Edit, replace, set aside or select 1–3 pitches, then send them to the Sharks.
- **Deliver:** the swirling-shark intro reveals the recommendation, risk and compact comparison. Detailed critiques and scores are expandable. Accept the pick or choose another with a reason, directly on this screen.
- **Refine & test** (currently the product brief screen): chosen product, customer, problem, selection rationale and questions to validate. Download a builder kickoff skill ZIP with the chosen product, seller constraints, Shark feedback, validation backlog and six build work packages. A complete Markdown prompt includes all references for chat use. Optional helper-skill discovery can enrich the same bundle.

Research tools (external-idea scoring, conditions, process history, JSON and CSV exports) are available from `/operator`, outside participant navigation. The condition query (`?condition=tool|human|chatgpt`) still works; the latter two use seller context → entered ideas → panel and decision → brief.

The existing session schema remains compatible. Review events are logged together with the selection/decision confirmations instead of requiring extra participant screens.

## Optional build tools

Add helper skills on the finished brief opens needs review and the skill map. The primary builder kickoff download works without helper skills. Cached skills come from `config/skills-index.json`; optional live search uses `GITHUB_TOKEN`. These are optional extensions, not required stages in the core journey.

## Wizard-of-Oz mode (hidden)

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

## Logging and export

Each session stores: condition, source, questionnaire answers (and whether the demo case was used),
the Gate 1 draft vs final statement, every card with who produced it, every keep / edit / discard /
regenerate action, the Gate 2 selection, all scores and verdicts, the final choice and any override
reason, as a timestamped event log. Export research data from `/operator`:
JSON (everything, plus the AI calls) or CSV (one row per score, for spreadsheets).
Every AI call is also logged with its full prompt and output at `/log`.

## Where things live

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

## Changing a prompt

Copy e.g. `product_ideas.v1.0.md` to `product_ideas.v1.1.md` (never edit an old version), update the
header, edit, and add an entry to `docs/iteration-log.md`. The newest version is used automatically
(or pin one in `prompts/active.json`).

## Working as a team

One git branch per experiment, with commit messages that say what changed and why.

## Checks

`npm test` covers journey transitions, legacy session flags, and safe product-brief export. Run `npm run lint` and `npm run build` before shipping.
