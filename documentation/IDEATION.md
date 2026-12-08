# Ideation plan: aligning Synthetic Shark Tank with the process flow

**Status:** Pass 1 done (2026-12-03); Passes 2 and 3 to do · **Date:** 2026-12-03 · **Baseline:** commit `8824b7b` · **Team decisions:** recorded 2026-12-03 (§9)

**Sources:**
- `MGMT6114 Idea Generation Process Flow.pdf` (v2, "the PDF"): Function 1, Idea Generation (8 steps) and Function 2, Evaluation & Refinement (6 steps).
- The team's update brief for the platform (Dec 2026, "the brief").
- A gap review of the PDF against the current app.

## 1. Why this plan

The PDF and the app have drifted apart:
- the PDF still has 15 TBCs (items marked "to be confirmed");
- some PDF steps contradict the app;
- the app has decision points the PDF doesn't show.

The brief settles most of these questions. This plan:
- records each decision in one place;
- maps every PDF step to a screen;
- splits the build into three passes, each with its own checks.

**Goal:** a clear, compact journey for generating, assessing and refining ideas for AI-powered physical products, aimed at e-commerce businesses that hold minimal inventory. It keeps the Shark Tank personality without clutter, endless scrolling or dashboard styling.

**Principles:**
- **The output is a direction to validate, not proof.** Shark judgements are AI opinions. Suggestions are untested assumptions unless the user supplies evidence. The app never invents customer evidence.
- **One obvious primary action per screen.** Secondary actions are links or sit behind disclosures.
- **Personality lives in the Sharks and the verdict reveal.** Everything else stays calm: restrained navy, warm neutral surfaces, colour only where it carries meaning.
- **Keep what works:**
  - Undo;
  - keyboard access;
  - responsive layouts;
  - research and operator (Wizard-of-Oz) features;
  - existing sessions.

## 2. Decisions on the PDF's TBCs

| PDF item | Decision | Source |
|---|---|---|
| F1.2 "5 questions" | Keep the 6 questions, plus an optional "Already have something in mind?" field. The wording also works for aspiring owners who don't have a store yet. | Brief + review |
| F1.2 free-text field | This becomes the "Already have something in mind?" field (optional). | Brief |
| F1.3–4 summary | The summary covers customer, problem, business model and constraints, and the user edits or confirms it. "Edit" goes back to the questions with every input kept. | Brief |
| F1.5 "how ideas are developed" | Each idea shows the creative method that produced it (TRIZ, SCAMPER, analogy, random word). No creativity-level labels are shown. Temperature stays at the API default and is documented, not shown. | Brief + review |
| F1.6 idea fields | 7 categories; see §4. | PDF + brief |
| F1.8 "None" | Becomes "None of these? Rework my brief", which goes back to the brief with inputs kept. Single cards can still be replaced, or reiterated with the user's own instructions (see "Reiterate" below). | Brief + team |
| App structure | Two main functions, as in the PDF: **Ideate** (Function 1: Discover, Define, Develop) and **Evaluate** (Function 2: Deliver, which covers Shark review, refining and preparing to test). | Team |
| Score display | The headline score stays **out of 45**: D, V and F out of 15 each, from the 9 criteria scored 1–5. No 1–5 averaging. | Team |
| Reiterate | Alongside **Replace** (a brand-new idea), every idea gets a **Reiterate** button with a free-text box ("What should change?"). The AI, or the operator, returns a new version of the same idea; the old version is kept. Works in Ideate (on the cards) and in Evaluate (after the Sharks, with their suggestions offered as a starting point). No limit on rounds. | Team |
| End of journey | The finish offers two exports: the **build skill** (builder kickoff) and an **ideation log** that documents the whole journey as a flow diagram (§4). | Team |
| F2.1 Markdown upload | **Deferred.** Ideas from outside the platform use the existing "Score an idea" form. The F1 Markdown export (§4) becomes the format a future upload will accept. | Brief |
| F2.2 strictness slider | **Deferred.** Every assessment uses the default rubric, and the results say so. | Brief |
| F2.3 Shark engine | One shared rubric and model; each Shark has its own persona and area of expertise. | Review |
| F2.3 Shark names | **Parks** (Marketplace), **Bucks** (Finance), **Sparks** (Customer), already in `config/sharks.ts`. The internal ids stay `ecommerce`, `opsfin` and `market` so old sessions still load. | Brief + current code |
| F2.3 "improvement notes" | Each Shark gives a **strength**, a **concern** and a **suggested improvement**. Every Shark judges desirability, viability and feasibility through its own expertise. | Brief |
| F2.4 one idea | Assessment only; no winner is declared. | PDF + brief |
| F2.4 two or more ideas | A **holistic** recommendation with a written justification. When the pick isn't the top scorer, the app says so and explains why. | Brief (this replaces the review's earlier "highest total wins" suggestion) |
| F2.5 "no interaction with the Sharks" | No chat with the Sharks. The user still makes the call: accept the recommendation or choose another direction (today's Gate 3 choice) before moving on. | Review |
| F2.6 refine and re-upload | Refine happens inside the platform: edit the idea, reassess it, and keep every version and assessment for comparison. Nothing is uploaded again. | Brief |
| Mentor/TV mode | Changes presentation only, never scoring. | Brief |

## 3. Target flow

Every step gets a unique ID (F1.x / F2.x) so the PDF, the app and the tests can refer to the same step.

The app is split into the PDF's two functions:
- **Ideate** is Function 1 and covers Discover, Define and Develop.
- **Evaluate** is Function 2 and covers Deliver.

The progress bar shows the two functions as two groups, with the Double Diamond stages inside them:

```
IDEATE                                   EVALUATE
Discover ─ Define ─ Develop      ──▶     Shark review ─ Refine ─ Prepare to test
(brief)   (confirm) (3 ideas)              ▲               │
                                           └── reiterate ──┘
```

| ID | Step | Stage | Screen | Who acts |
|---|---|---|---|---|
| F1.1 | Visit the app | (landing) | Home | User |
| F1.2 | Questionnaire: 6 questions + "Already have something in mind?" (optional) | Discover | Questions | User |
| F1.3 | Summarise the brief: customer, problem, business model, constraints | Define | Brief | Platform |
| F1.4 | **Decision:** edit (back to F1.2, inputs kept) or confirm | Define | Brief | User |
| F1.5–6 | Generate three ideas (§4) | Develop | Ideas | Platform / AI or operator |
| F1.7 | Export the brief and ideas as Markdown (optional) | Develop | Ideas (secondary link) | User |
| F1.8 | **Decision:** select ideas (one at a time or Select all) / Replace a card / Reiterate a card (free text) / "None of these? Rework my brief" | Develop | Ideas | User |
| F2.1 | Ideas enter assessment (from F1.8, or from the "Score an idea" form) | Deliver | — | — |
| F2.2 | Strictness: deferred, default rubric | — | — | — |
| F2.3 | Shark assessment: short animation (skippable), then each Shark's strength, concern and improvement | Deliver | Shark review | Platform / AI or operator |
| F2.4 | Results: DVF summaries; recommendation only when 2+ ideas | Deliver | Shark review | Platform |
| F2.5 | **Decision:** accept the direction or choose another; export results | Deliver | Shark review | User |
| F2.6 | **Next step:** Refine this idea (Reiterate with free text or edit directly, then reassess and compare; no limit on rounds) / Explore new ideas (back to Ideate: F1.5 or F1.2) / Prepare to test | Deliver | Shark review → Refine | User |
| F2.7 | **Finish:** export the build skill (builder kickoff) and the ideation log with its flow diagram | Deliver | Prepare to test | User |

The loop from F2.6 "Refine" back to F2.3 appears both in the Double Diamond diagram (an arrow from Deliver back to Develop) and in the progress bar.

**Research layer (kept separate from the user flow):**
- test conditions (`?condition=`);
- the Wizard-of-Oz operator, who can fill any AI output;
- the event log;
- the AI run log;
- JSON/CSV exports.

None of these show up in the participant's journey.

## 4. Data and content changes

### Idea card (F1.6)

Fields generated per idea. Cards show the first three; the rest appear on demand ("Show details").

| Category | Field(s) | Feeds |
|---|---|---|
| Name and one-line summary | `name`, `pitch` | All |
| Target customer and problem | `target_customer`, `problem_solved` | Desirability |
| Product and how it works | `how_it_works` (new) | Feasibility |
| Pricing, revenue and minimal-inventory fulfilment | `price_point`, `business_model` (new: revenue and fulfilment, e.g. pre-order, dropship, OEM batch) | Viability |
| Differentiation | `differentiation` | Desirability |
| Capabilities and partners needed | `capabilities_partners` (new) | Feasibility |
| Key assumptions | `key_assumptions` (new, list, each marked "untested") | Validation tasks |
| Ideation method (kept) | `method`, `method_detail` | — (shown as a label) |

The colour-coded labels for customer, problem and ideation method stay.

### Shark evaluation (F2.3)

- **Kept:** the 9 criterion scores (`D1`–`F3`, 1–5) stay as the scoring internals.
- **New fields:** `strength`, `concern` and `improvement`.
  - `concern` and `improvement` each carry an optional `dimension`: `desirability`, `viability` or `feasibility`. This lets responses be coded by dimension (§9).
  - The prompt asks for the dimension; the operator form offers it as an optional dropdown.
  - It appears as a small label on screen and as its own column in the CSV and JSON.
- **Old sessions:** their `verdict` and `tough_question` still render. The verdict shows as the strength or summary, and the question as the concern.

### Score display (F2.4)

- **The headline score is out of 45.** This is the team's decision, and it overrides the brief's 1–5 summaries.
- **D, V and F:** each is out of 15, the sum of that group's three criteria (each 1–5), averaged across the three Sharks.
- **How it's worked out:** one sentence on screen ("Each Shark scores 9 criteria from 1 to 5; D, V and F add up three criteria each, averaged across the Sharks"), with the full table behind "Show detailed scores".
- **Scoring internals, exports and the CSV are unchanged,** so old and new sessions compare directly.

### Recommendation (F2.4)

`recommendation: { idea_id | null, rationale, score_leader_id, differs_from_leader_reason? }`

- **One idea:** `idea_id = null`. The screen shows the assessment and no winner.
- **When the pick differs from the score leader,** `differs_from_leader_reason` is required. If the AI or the operator leaves it out, the app shows a short explanation built from the data (e.g. "Bucks and Sparks rated its feasibility higher; the score leader carries a larger sourcing risk"). It never silently pretends the pick was the score leader.

### Replace vs Reiterate (F1.8 and F2.6)

- **Replace** (today's regenerate) swaps a card for a new, different idea. The old card is marked `replaced`.
- **Reiterate** keeps the same idea and changes it as the user asks:
  - a free-text box asks "What should change?", e.g. "make it cheaper", "aim it at pet owners", "fix Bucks's margin concern";
  - in Evaluate, the box is pre-filled with the Sharks' suggested improvements, and the user can edit them;
  - the result is a new version (`version` n+1, `parent_id`, `reiterate_note` = the user's text, `origin` = AI or operator);
  - the earlier version stays visible under "Earlier versions".
- **Plumbing:** a new output slot, `reiterate`, that the AI or the operator can fill (`src/lib/slots.ts`, operator view). Each round is logged as `idea_reiterated`, with the note and both versions.
- **No limit on rounds.** The comparison always shows the latest version against the one before it, and any earlier version can be opened.

### Refinement history (F2.6)

- **Idea versions:** a refined idea is a new version (`version`, `parent_id`), whether it came from Reiterate or a direct edit; earlier versions are kept.
- **Assessment rounds:** `assessments: Panel[]` holds one entry per round, and the current panel is the last one.
- **Comparison view:** previous vs current DVF, plus what changed in the idea.

### Session version and migration

- **Session version 3 → 4,** with a `migrate(s)` step in `src/lib/store.ts`. It replaces the current "older version" error.
- **How a v3 session maps:**
  - `assessments = panel ? [panel] : []`;
  - every idea gets `version: 1`;
  - missing new fields stay empty and render as "not provided".
- **Undo keeps working:** the Undo checkpoint keys in `src/lib/undo.ts` gain `assessments` and the idea versions.

### Prompts

Following the repository convention (copy to a new version, update the header, log it in `docs/iteration-log.md`):

- **`product_ideas` v2.0** (new fields, aspiring owners, the "already in mind" input, no creativity labels).
- **`shark_evaluate` v2.0** (strength/concern/improvement; each Shark scores all of D, V and F from its own point of view; no claimed evidence).
- **`panel_recommendation` v2.0** (holistic pick, justification, explanation when it differs from the score leader, single-idea mode).
- **`idea_reiterate` v1.0** (new). Inputs: the current version, the user's free-text note, the brief and, in Evaluate, the Sharks' feedback. Output: the same idea revised, in the same fields, with a one-line "what changed".
- **Demo data:** the scripted answers in `src/lib/mock.ts` and the operator's "Insert sample" are updated to match.

### Exports

- **F1.7 Markdown:** the brief and the three ideas, using the §4 field order. This file is the format a future upload (F2.1) will accept.
- **Builder kickoff (under "Prepare to test"):**
  - the selected product;
  - the seller's constraints;
  - key assumptions;
  - Shark feedback (strength, concern, improvement);
  - validation tasks (one per key assumption plus the main concerns);
  - build work packages.
- **Ideation log with flow diagram (the finish, F2.7):** documents the session as a process for the write-up.
  - **Format:** one Markdown file (`ideation-log-<session>.md`) containing a **Mermaid** flowchart, which renders in GitHub, VS Code, Notion and most Markdown viewers, followed by a dated step-by-step log.
  - **The diagram shows the actual path taken:**
    - the brief, including the draft vs the final problem statement;
    - each idea card, with Replace and Reiterate shown as linked versions and discarded cards greyed;
    - the selection;
    - each Shark assessment round with its total /45;
    - the recommendation and the user's decision (accepted or overridden, with the reason);
    - every refine loop;
    - the final direction.
  - **The log lists for each step:** timestamp, step ID (F1.x/F2.x), what happened, and the user's notes (reiterate instructions, override reason).
  - **A "Copy diagram" button,** so the Mermaid code can be pasted into slides or a diagram tool.
  - **Privacy:** the participant's copy never shows operator vs AI origin (that stays in the research JSON, matching the debrief rule). Untrusted text is escaped so it can't break the Mermaid syntax.
- **Session JSON:** adds versions and assessment rounds.
- **Scores CSV:** gains a `round` column.
- **Helper-skill discovery (Skill Sweeper):** stays optional and outside the main journey.

## 5. Build passes

### Pass 1: landing page, terminology and progress (done 2026-12-03)

1. **Home:**
   - headline "Find a product idea worth pursuing.";
   - supporting copy "Turn your business context into three product ideas. Let the Sharks challenge them, then refine the strongest direction.";
   - a compact journey in two groups: **Ideate** (Your brief → Three ideas) and **Evaluate** (Shark review → Refine & test);
   - one primary start button;
   - "Meet the Sharks" (Parks, Bucks, Sparks with their cartoon avatars) and "How it works" as optional expandable sections.
2. **Double Diamond diagram** (the real diagram is kept): Discover / Define / Develop / Deliver with the brief's one-line descriptions, plus an arrow from Deliver back to Develop labelled "refine". Add the line: "You leave with a direction to validate, not proof of a viable business."
3. **Progress:** a compact stage bar that stays visible, grouped under **Ideate** and **Evaluate**, with clear loading, completion and error states for each stage.
4. **Terminology pass:** use Ideate / Evaluate for the two functions, and Brief / Ideas / Shark review / Refine & test for the stages, consistently on every screen, in the README and in `docs/concepts.md`. Remove repeated explanations.
5. **Palette check:** restrained navy, warm neutral surfaces, colour only where it carries meaning. The current tokens (`#152c40` ink on `#f7f6f2` paper) already match; check contrast (at least 4.5:1).

**Check:**
- the Home page shows one primary action;
- the diagram shows the refine loop;
- there's no horizontal scroll at 375px, 768px or 1440px.

### Pass 2: brief and richer idea content

1. **Questions:**
   - wording that works for aspiring owners as well as existing sellers;
   - the optional "Already have something in mind?" field;
   - inputs kept when navigating back.
2. **Brief (Define):**
   - a summary of customer, problem, business model and constraints;
   - edit or confirm;
   - edits are logged as they are today.
3. **Ideas (Develop):**
   - new fields generated (prompt v2.0, schema, demo data, operator form);
   - concise cards with a "Show details" disclosure;
   - colour-coded labels kept;
   - no creativity labels.
4. **Replace and Reiterate on each card:**
   - Replace works as today;
   - Reiterate opens a free-text box and returns a new version, with earlier versions kept and viewable;
   - this needs the `idea_reiterate` prompt, the `reiterate` slot and an operator form.
5. **Selection:**
   - picking cards one at a time and Select all both work as they do today;
   - Select all excludes discarded and replaced cards;
   - add "None of these? Rework my brief";
   - add "Export brief and ideas (Markdown)" as a secondary link.

**Check:**
- three ideas, each with all 7 categories;
- the details are keyboard-accessible;
- Select all ignores discarded and replaced cards;
- "Rework my brief" keeps the inputs;
- the Markdown export opens cleanly and escapes the user's text.

### Pass 3: assessment, refinement loop and export integration

1. **Animation:** the short cartoon-shark animation stays, with a "Skip" button. With reduced motion turned on, it is skipped automatically.
2. **Verdict reveal:**
   - each Shark's strength, concern and improvement;
   - the total out of 45, with D, V and F out of 15 and the calculation explained;
   - detailed scores expandable.
3. **Recommendation:**
   - **one idea:** an assessment and no winner;
   - **two or more:** a justified holistic recommendation, with an explanation whenever it differs from the score leader;
   - the user still accepts it or chooses another direction.
4. **Next step:** Refine this idea / Explore new ideas / Prepare to test.
   - After the first review, **Refine this idea** is primary, and Prepare to test is a visible secondary link.
   - Once a reiterated version has been reassessed, **Prepare to test** becomes primary.
5. **Refine:**
   - **Reiterate**, pre-filled with the Sharks' suggestions (and editable), or edit the idea directly, then reassess;
   - no limit on rounds;
   - earlier versions and assessments are kept, with a side-by-side comparison of the scores and of what changed.
6. **Prepare to test (the finish):**
   - two downloads of equal standing: the **build skill** (builder kickoff, §4) and the **ideation log with its flow diagram** (§4);
   - validation tasks drawn from the key assumptions;
   - helper-skill discovery offered only as an optional link.
7. **Exports and research:**
   - JSON and CSV include the versions and assessment rounds;
   - the operator view can fill the new fields;
   - the event log covers refine, reassess and rework-brief.

**Check:**
- a one-idea run shows no winner;
- a holistic pick that differs from the score leader shows the explanation;
- reiterating twice shows three versions and three assessment rounds;
- the ideation log's Mermaid diagram renders (checked in VS Code or on GitHub) and matches the path taken;
- an old v3 session opens and exports without errors.

## 6. Tests to add (`tests/*.cjs`, run with `npm test`)

- **Selection:** Select all picks only visible, non-discarded, non-replaced ideas, and Undo restores the previous selection.
- **Single-idea assessment:** `recommendation.idea_id` is null and the results say "assessment only".
- **Recommendation logic:**
  - the score leader is computed correctly, including tie-breaks;
  - a holistic pick that differs from the leader always carries an explanation (a fallback is generated when it's missing);
  - the pick must be one of the assessed ideas.
- **Reiterate vs Replace:**
  - Reiterate creates version n+1 of the same idea, with `parent_id` and the user's note;
  - Replace creates a different idea and marks the old one `replaced`;
  - Undo reverses either.
- **Refinement history:**
  - a refined idea creates version n+1 with `parent_id`;
  - reassessment appends a round;
  - earlier rounds stay unchanged;
  - the comparison uses the last two rounds.
- **Backward compatibility:**
  - a stored v3 session migrates to v4;
  - old `verdict`/`tough_question` evaluations still render and export;
  - the CSV keeps its old columns.
- **Exports:** the Markdown and builder kickoff exports include the required sections and escape untrusted text (extending the existing `productBriefHTML` test).
- **Ideation log:**
  - the Mermaid diagram includes every step taken (brief, ideas, Replace/Reiterate versions, selection, each assessment round, decision, final direction);
  - quotes and brackets in user text don't break the Mermaid syntax;
  - operator origin never appears in the participant's copy.

## 7. Verification at the end

- `npm run lint`, `npm test`, `npx tsc --noEmit` and `npx next build` all pass.
- Browser check at 375px, 768px and 1440px:
  - Home, Questions, Brief, Ideas (collapsed and expanded), Shark review (animation, reveal, one-idea and multi-idea cases), Refine comparison and Prepare to test;
  - no horizontal page scroll;
  - visible keyboard focus;
  - reduced motion respected.
- The demo case runs end to end in demo mode (no API key), and in operator mode on a second tab.
- `docs/iteration-log.md` gets one entry per pass; the README flow table and this file's status are updated.

## 8. Out of scope (deferred)

- The strictness slider (F2.2) and the Markdown upload (F2.1). Their placeholders are documented here, not built.
- Talking to the Sharks.
- Any claim of market validation: AI output is labelled as judgement, and assumptions as untested.

## 9. Team decisions (2026-12-03)

1. **Score:** keep the total out of 45 as the headline (D, V and F out of 15). The brief's 1–5 summaries are dropped.
2. **Structure:** two main functions, **Ideate** then **Evaluate**, matching the PDF's Function 1 and Function 2.
3. **Refinement:**
   - no limit on rounds;
   - add a **Reiterate** button with free text, next to Replace, so the user can steer a new version instead of only swapping the idea out.
4. **Finish:**
   - end with two exports: the build skill and an **ideation log** that documents the session as a flow diagram (Mermaid in Markdown);
   - the ideation log gives the team process documentation for the write-up.

5. **Primary next step:**
   - after the first Shark review, **"Refine this idea"** is the primary button;
   - once a reiterated version has been reassessed, **"Prepare to test"** becomes primary;
   - "Prepare to test" is always visible as a secondary link from the first review onwards, so nobody is forced to reiterate.
6. **Shark feedback wording:** keep **strength / concern / improvement**. Each concern and each improvement gets an optional `dimension` field (`desirability`, `viability` or `feasibility`) so responses can be coded by dimension (§4).

**Pending confirmation from the study owner:** whether strength / concern / improvement with the optional dimension tag fits the research protocol's coding scheme. Build as decided; adjust if the study owner asks.
