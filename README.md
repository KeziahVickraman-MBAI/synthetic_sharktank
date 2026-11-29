# Synthetic Shark Tank

AI ideation platform for Singapore SMEs and aspiring founders (MGMT6114 group project).
Spec: [ideation_part1.md](ideation_part1.md) (platform), [ideation_part1b.md](ideation_part1b.md) (data sources),
[ideation_part1c.md](ideation_part1c.md) (concepts and the double diamond).
Concepts in plain language: [docs/concepts.md](docs/concepts.md). Process log: [docs/iteration-log.md](docs/iteration-log.md).

## Run it

```bash
npm install
cp .env.local.example .env.local   # then add your ANTHROPIC_API_KEY
npm run dev                         # http://localhost:3000
```

**Demo mode:** with no `ANTHROPIC_API_KEY` (or `MOCK_AI=true`), the app runs on scripted sample
answers from `src/lib/mock.ts` so you can click through the whole flow for free. A gold banner
shows on every page, and demo sessions and log entries are flagged `mock: true`. Exclude them
from any analysis.

`ANTHROPIC_MODEL` in `.env.local` picks the model (default `claude-opus-5-5`). Restart the dev
server after changing `.env.local`.

**On Vercel:** the project folder is read-only there, so sessions and the run log are written to
`/tmp`. That storage is **temporary**: it is wiped when the server instance recycles and is not
shared between instances, so a session can disappear. Use the deployed app for demos; run real
experiments locally (or add a hosted store) so the data for the report is kept. Set
`ANTHROPIC_API_KEY` in the Vercel project's environment variables, or it runs in demo mode.

## What is built

The flow follows the **double diamond** (shown at the top of every session screen):

| Phase | Mode / AI tone | Steps |
|---|---|---|
| Discover | Diverge / Play | Path selection (A existing SME, B aspiring founder); adaptive intake with **story probing (M3)**; editable summary; **observations vs insights (M2)** |
| Define | Converge / Discipline | **"How might we" problem statement (M1)**: pick, edit or write your own |
| Develop | Diverge / Play | Business Model Mutation: baseline in 7 blocks, then 8 ideas (3 NEAR, 3 STRETCH, 2 FAR) aimed at the problem statement, under **desirability-only rules (M4)** |
| Deliver | Converge / Discipline | Next round: Shark Tank tournament, revision, prototype |

Idea cards: star, edit, delete (soft), push further, make more practical (locked until Deliver
while M4 is on), add my own idea. Run log at `/log`, with a **Module evidence** panel per session
(probes, insights kept or rejected, HMW choice, feasibility-word flags).

Coming later: context pull with web search (part 1b), loop-backs, M5 to M10, tournament,
revision, prototype, baseline mode, blind human rating, comparison dashboard, export.

## Modules (experiments)

All toggles are in `config/modules.ts`, each with its concept and source. Set `on: true/false`
and start a new session; each session stores the module set it was created with (M1, M2... chips
on the session screen, `modules_active` in every run log entry). See [docs/concepts.md](docs/concepts.md).

## Where things live

| What | Where |
|---|---|
| Prompts (one file per version) | `prompts/<id>.v<major>.<minor>.md` |
| Pin an older prompt version | `prompts/active.json`, e.g. `{ "mutate_generate": "1.0" }` |
| Module toggles and generation technique | `config/modules.ts` |
| Double diamond phases and steps | `src/lib/diamond.ts` |
| Module evidence for the report | `src/lib/metrics.ts` |
| Play / Discipline tone, module rules | `prompts/mode_*.md`, `prompts/rule_*.md` |
| Mutation operators | `config/operators.json` |
| Intake topics, question and probe limits, idea mix | `config/intake_topics.json` |
| Sessions | `data/sessions/<id>.json` (local only, gitignored) |
| Every AI call | `data/runlog.jsonl` (local only, gitignored) |
| The single function that calls Claude | `src/lib/llm.ts` |

## Changing a prompt

1. Copy the file, e.g. `mutate_generate.v1.0.md` to `mutate_generate.v1.1.md`. Never edit an old version.
2. Update `version`, `date` and `changelog` in the header, then edit the text.
3. The newest version is used automatically (or pin one in `prompts/active.json`).
4. Add an entry to `docs/iteration-log.md`: what you changed, why, and what you observed.

Every run log entry and every session records which prompt versions were used.

## Rules the code follows

- The Anthropic API is called only from server routes (`src/app/api/*`). The key never reaches the browser.
- Each idea's `source` (platform / baseline / human / hybrid) is stored internally and never
  put into a prompt (see `ideaText()` in `src/lib/format.ts`).
- Ideas are never hard-deleted; "Delete" hides them and they can be restored.

## Working as a team

One git branch per experiment (e.g. `exp/round2-human-analogy`), with commit messages that say
what changed and why. The history is evidence for the development-process section of the report.
