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

## The flow

Questions → **Gate 1** → Three Ideas → **Gate 2** → Shark Panel → **Gate 3** → Recommendation

| Screen | What happens |
|---|---|
| Home | One start button (plus "Or watch the built-in demo"). The test condition comes from the link: `?condition=tool` (default), `?condition=human` or `?condition=chatgpt`; human and ChatGPT go to Score an idea. |
| Questions | 6 questions on one screen. **Load demo case** fills in the example seller. |
| Gate 1 | Answers become an editable "How might we create a new product for … that … so that …?". Must be confirmed. "Edit answers" goes back to Questions. |
| Three Ideas | "Generating…", then exactly three cards (name, pitch, target customer, problem, differentiation, price, ideation method). |
| Gate 2 | Keep / edit / discard / regenerate any card; select 1–3 for the panel. |
| Shark Panel | Three Sharks score every idea on the 9-criterion DVF rubric. Shown verdict first: the Panel's pick, main risk and a "Close call" note; a D/V/F comparison; where the Sharks disagree; verdicts and tough questions in tabs per idea, with the full scorecard behind a toggle. "Meet the Sharks" and "How we score" (hover anchors) sit below as reference. |
| Gate 3 | Accept the recommendation or override it with a reason. |
| Recommendation | Final choice, Wizard-of-Oz debrief note (when an operator produced outputs), export JSON / CSV. |
| Score an idea (`/score`) | Enter any 1–3 ideas and run them through the same panel and rubric. |
| Process history (`/history`) | Sketches, whiteboard photos and earlier prompts in date order. |

## After the Recommendation: build-skill export and Skill Sweeper

Packages the chosen product (the Panel's pick or the Gate 3 override) as a Claude skill the seller can upload.

| Screen | What happens |
|---|---|
| Recommendation | New buttons next to JSON/CSV: **Find helper skills** and **Export without helper skills**. |
| Gate 4a · Needs review | Build needs derived from the session: 7 default needs (one per build stage), one per Shark open question, plus trait needs (hardware/electronics, subscription, safety). Remove, rename or add. Optional **Live sweep (beta)** toggle. |
| Gate 4b · Skill Map | Up to 3 public skills per need with badges (stars, date, licence, Official, Verified by team, scripts). Filters, third-party warning, nothing pre-selected; **Confirm skill map** unlocks only when every need has a decision. |
| Gate 5 · Export preview | Tabs for every file plus the folder tree; editable name and description (validated live); **Download skill (.zip)**, **Download SKILL.md only**, **Copy SKILL.md**. |

- **Deterministic, no AI:** needs, ranking and all exported files are built with fixed rules and templates
  (`src/lib/skills/`). Works offline and in Wizard-of-Oz mode.
- **Cached index:** `config/skills-index.json`, 49 real skills from anthropics/skills, anthropics/knowledge-work-plugins
  and three community product-management packs. **Every entry is `verified_by_team: false`: check each one by hand before the demo** (see the `_TODO` field).
- **Live sweep (optional):** set `GITHUB_TOKEN` in `.env.local` (server only). Max 8 code searches, frontmatter only,
  15 s budget, cached 24 h, falls back to the cached index on any error. `SKILL_SWEEP_FORCE_ERROR=true` demonstrates the fallback.
- **Safety:** third-party names and descriptions are shown as plain text and sanitised before going into the export;
  skills are linked and attributed, never copied, installed or run.
- The session records `sweep` and `export` blocks (included in Export session JSON; the scores CSV is unchanged).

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
reason, as a timestamped event log. Export from the Recommendation screen or `/operator`:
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
