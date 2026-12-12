# Iteration log

Our shared process log (spec: ideation_part1c.md, section 5). One entry per test or
change. Each entry should be short enough to paste into the report.

Template:

```
## YYYY-MM-DD: <short title>
- Version: prompt / app version (e.g. mutate_generate v1.0 -> v1.1)
- Tester: who ran it
- Input: which path and intake inputs (same inputs every round, so results compare)
- Active modules: e.g. M1-M4, technique mutation (shown on the session and in the run log)
- Sample outputs: one good and one bad, with session id / run log id
- What we noticed:
- What we changed and why:
- Linked concept: e.g. M3 story probing (design thinking slides)
```

---

## 2026-12-12: Fewer decisions, practicality matrix and save-the-plan flow

- **Baseline:** `042126e`. **Input:** fresh example run, optional follow-up questions skipped, first dealt what-if selected; Doc Slip, Switchyard, Inklight and Talkspan kept. Example still opens at Brief.
- **Changes:** removed shelf-distance scoring, its API, normalisation prompt and chart. Product references now appear separately with Evidence/Assumption labels and source links. Added novelty × practicality, one short batch estimate call, labelled AI estimates and later Shark positions with movement arrows. All baseline ideas remain grey references; a plain-text list contains every position. Moonshots survive filtering and shuffling and remain in “Worth showcasing”, including unkept ideas.
- **Flow:** “Generate my ideas” starts generation directly; custom industries and model settings live behind “Change industries”. Ideas asks for up to four choices. Design review is optional; the two paths are “Review this design” and “Skip to Sharks”. Mobile has a six-stage menu. After crowning, “Save the plan” leads to the primary PDF action; research/developer exports are collapsed. Direct AI chat offers **Claude and GPT only**, enforced by the server.
- **Click count, homepage to first ideas:** **7 before → 6 after** on the shortest example path. Before: See an example run (1), Skip follow-up questions and build brief (2), Continue to Explore (3), Deal what-if cards (4), pick a card (5), Continue to Ideas (6), Show ideas (7). After: the first five are unchanged; Generate my ideas (6) opens Ideas and starts generation automatically. This is a source trace, not an observed browser click count. Text entry, waiting, optional detail and scrolling are excluded.
- **Sample movement (0–100 practicality):** Doc Slip **72 → 63 (−9)**; Switchyard **38 → 63 (+25)**; Inklight **35 → 47 (+12)**; Talkspan **44 → 67 (+23)**. The initial moonshots stay in the showcase even when Shark feedback lifts them into “Build this”. Each run logs `practicality_estimated` and `practicality_moved` with idea IDs and signed changes.
- **Verified:** full HTTP sample journey from session creation through brief, what-if, 16 ideas, novelty, estimates, four kept ideas, Sharks and crowning. Both permitted chat models return four sample answers with novelty; GLM/Kimi requests return 400. Component rendering verifies the matrix without any product-score state, accessible positions, arrows, grey baseline points, missing estimates, invalidated estimates and preserved moonshots. Printable report renders all five sections without undefined/NaN values; its CSS is in the production bundle. TypeScript, lint, production build and tests pass (261 passed, 5 existing skips). The build retains two pre-existing Claude CLI filesystem-tracing warnings.
- **Not completed:** desktop and 390px browser walkthroughs/screenshots, observed click counts, and actual PDF generation/pagination inspection. Both browser and native Chrome access failed (“browser access host is unavailable”, “native pipe startup failed”); a retry returned no browsers/apps. No substitute images are presented as screenshots, and PDF cleanliness is not claimed from markup alone.
- **Evidence:** [sample measurements](measurements/2026-12-12-cleanup.json), [matrix regression tests](../tests/tank-practicality.cjs). No new stage screenshots could be captured this round.


## 2026-12-12: "Resources and model training" section on the landing page
- Version: app only; no prompt changed
- Tester: Keziah, with Claude Code
- Input: landing page, desktop (1280 px) and phone (390 px)
- Active modules: landing page (src/components/tank/landing/Resources.tsx)
- Sample outputs: screenshots of the metrics, model choice, Shark roles and persona sections checked by eye
- What we noticed: how the scores are worked out, why these models, and how the Sharks are built were spread across code comments and docs/sharks.md. A reader of the app could not check them.
- What we changed and why: a folded section at the very bottom of the landing page (link "Resources" in the header, or /#resources). It holds five parts: metrics and scores (novelty and shelf index formulas, R, the four boxes, the Shark totals and penalty, call-outs, design scores); model choice; Shark roles and rationale; Shark personas and why they are needed; and references. Counts and source lists are read from the data files (shelf, case book, knowledge graph), so the page cannot drift from what the app uses.
- Linked concept: novelty is measured, not claimed (stage 3); DVF and the Contrarian (stage 5)

---

## 2026-12-12: "Ask an AI yourself" on the shelf chart, and GPT connected
- Version: new prompt tank_ask v1.0; tank_normalise v1.0 reused; GPT (OpenAI) added as a callable model, not an idea lane
- Tester: Keziah, with Claude Code
- Input: the example brief (sample run, session tank_20261211_539bce), plain question "I want to sell an AI gadget to busy parents in Singapore. What should I make?"
- Active modules: Ideas stage, shelf chart
- Sample outputs: sample answers placed with bge-small-en-v1.5: Family Voice Recorder 25 across / 28 up (Me-too, nearest Plaud NotePin), AI Note Pendant 44 / 28 (Me-too), AI Reminder Speaker 38 / 52 (Obvious, not yet sold), Smart Family Hub Display 58 / 37 (Fresh idea, already sold, nearest Echo Show 15). Our 12 ideas: 10 Truly new, 2 Fresh idea, already sold.
- What we noticed: the chart only showed the AI suggestions the app itself generated. A viewer could not test the claim "a plain question gets an average answer" with their own words or with the chatbot they use.
- What we changed and why: a box beside the chart takes a plain question (prefilled from the brief, editable), sends it to Claude, GPT, GLM or Kimi with nothing added, and plots the answers as purple diamonds. Each answer is described in the six shelf fields by the same model that describes the board's ideas, then embedded and measured exactly like the board: across against this session's "what any AI suggests" ideas, up against the hand-checked shelf. The answers never join the idea board, every call is in the run log, and a run drops off the chart if the board's AI suggestions change. GPT needs OPENAI_API_KEY (and OPENAI_MODEL if the default is not offered) on the server; keys stay server-side.
- Linked concept: regression to the mean (stage 3)

![Ask an AI yourself beside the shelf chart, with four sample answers plotted](screenshots/2026-12-12-app-ask-an-ai.png)

## 2026-12-12: The product shelf, wired into the app (Ideas page and idea panel)
- Version: shelf step (src/lib/tank/shelfServer.ts, POST /api/tank/shelf), runs after the novelty measurement; prompts/tank_normalise v1.0 now live
- Tester: Keziah (with Claude Code), example brief in sample mode
- Where it shows:
  - Ideas page, below the idea map: "New to the AIs, and new to the shelf?" Across is the novelty index, up is the shelf index. The dotted line at 20 means "as close as two rival products are to each other". The split at 50 is drawn as a proposal ("not agreed"). It has a table view, and ideas in an industry with no shelf are listed under the chart with "No shelf for this industry. Novelty is measured against AIs only."
  - Idea side panel, under Novelty: "Closest thing you can buy". It shows the shelf index, the nearest product (maker, price, status, paid plan, source links, "checked on" date), and a six-field table comparing the idea with that product (same / close / different). Near-ties are named, not hidden ("Nothing is clearly closest: ...").
- Evidence rule in code: a product line is tagged Evidence only if the product is on the shelf with an http(s) source (claimKind in shelf.ts). Anything else is tagged Assumption. Field comparisons are tagged Measured.
- Live run: one model call writes the six fields for every idea that lacks them. A reworked idea is described again (the fields are tied to its text hash), and its old shelf point is cleared.
- Sample run: uses the hand-written fields. If the embedding engine is running, the shelf is measured live. If it is off, the app uses the measurement from 12 Dec (src/lib/tank/demo/shelfMeasured.ts, generated by scripts/measure-shelf.cjs --fixture) and says so with the date. There is no word-based fallback for the shelf, because its yardstick was set with bge-small.
- Result: the in-app numbers match the 12 Dec measurement idea for idea, both with the engine on and with it off (Doc Slip 48, Holdfast 72, Talkspan 59, Beadline 76; Voice recorder 17).
- Tests: tests/tank-shelf.cjs (8 tests). They cover: every product has maker, price, sources and a "checked on" date; no Evidence without a source; the index curve; the yardstick skipping a maker's own variants; no number for an industry with no shelf; near-ties; and sample fields plus measured copies for every scripted idea.
- Not yet: Contrarian Shark v2.4 using the shelf and "shelf incomplete", and the partnership block (Phase 5). The 50 split is still a proposal.
- Caveat: with the engine off, the novelty index (across) falls back to the word-based measure while the shelf (up) uses the dated copy, so the two axes come from different engines. Run `npm run backend` for demos.

- Follow-up (same day): the chart was too hard to find below the map. Two changes: a summary line at the top of the Ideas page ("Against real products: your ideas sit 48 to 76 from the closest thing on sale, what any AI suggests sits 17 to 47", with "See the chart" jumping to it), and a "Shelf" number on every idea card next to "Novelty".

![Top of the Ideas page with the shelf summary and the Shelf number on each card](screenshots/2026-12-12-app-ideas-top-shelf.png)

- Second follow-up: the four boxes are now shaded and named, with a key under the chart that says what each means and how many ideas sit in it. Truly new (green): no AI would suggest it and nothing like it is on sale, 10 of our 12. Fresh idea, already sold (amber): partner or differentiate, 2 of ours (Doc Slip 48, Quillo 49, both on the line). Obvious, not yet sold (blue): none. Me-too (red): all 4 AI suggestions. The split at 50 is still marked as a proposal.

![The shelf chart on the Ideas page](screenshots/2026-12-12-app-shelf-chart.png)

![Doc Slip's side panel: closest thing you can buy](screenshots/2026-12-12-app-closest-product-panel.png)

## 2026-12-12: Novelty against real products, measured (before and after the reviewer's chart)
- Version: product shelf v1 (config/tank/shelf.ts, 25 products, 4 industries), shelf maths (src/lib/tank/shelf.ts), prompts/tank_normalise v1.0; measured with scripts/measure-shelf.cjs
- Tester: the team with Claude; product facts checked against fetched pages on 2026-12-12 (sources listed per product)
- Input: the example run's Ideas board, Sample run mode (4 industries: 4 "What any AI suggests" cards and 12 ideas)
- Method, fixed before measuring: every idea and product is rewritten into six fields (where it lives, form, input, output, AI job, revenue). Each field is embedded on its own with bge-small-en-v1.5 and compared by cosine distance; the six are averaged. The shelf index uses the same 0 to 100 curve as the novelty index, scaled against the typical distance between a shelf product and its nearest rival from another maker (0.1455), so **20 means "as close as two rival products are to each other"**. The idea fields were written by hand from each idea's own text before any product was researched.
- Check: the across-the-page values reproduce the app's numbers exactly (Beadline 100, Holdfast 89, Doc Slip 87; AI cards 17 to 23).

![Measured two-axis chart: AI cards bottom-left, all twelve ideas above 48 on the shelf axis](screenshots/2026-12-12-measured-two-axis-chart.png)

| Idea | Reviewer's guess (up the page) | Measured shelf index | Nearest product | Moved? |
|---|---|---|---|---|
| Doc Slip | low ("looks new, already sold") | 48 | Plaud Note Pro | Up, to just under the middle line |
| Talkspan | middle | 59 | Timekettle T1 | Up, just over the middle line |
| Holdfast | high (white space) | 72 | Plaud NotePin S (near-tie with two others) | Stayed high |
| Beadline | high (white space) | 76 | Limitless Pendant (a near-tie: nothing is close) | Stayed high |

- Why Doc Slip moved up but stayed lowest: its **form and input are close to the Plaud Note Pro** (field distances 0.178 and 0.171), but its **AI job is the most different field** (0.419): it keeps only the medicine instructions and deletes the audio. The measure agrees with the reviewer's reading ("same form, different job"), but it scores the different job as real distance, so Doc Slip lands at 48 rather than at the bottom.
- Why Talkspan moved up: a two-faced speaker on the dinner table is a different form and place from every handheld or earbud translator on the shelf. **Caution:** the measure compares form and function, not language coverage. Talkspan's pitch says Pocketalk does not cover these dialects, but Pocketalk and Vasco both list Cantonese. Hokkien and Teochew were not checked. The pitch needs that claim narrowed.
- Beadline: the reviewer linked it to the Skylight chore chart. Measured, Beadline is 86 from Skylight (adding "for each family member" to Skylight's fields moves it only to 85). The field measure does not see the conceptual link "a chart per person in the kitchen". That judgement has to come from the Shelf check and the Contrarian Shark, labelled as an Assumption.
- Where the "What any AI suggests" cards landed (the independent check): AI Voice Note Recorder 17 (below the rival line: as close to the Plaud Note as two rivals are). AI Family Calendar Display 34 and AI Translator Device 34. AI Storytelling Speaker 47: **not near the bottom**, because the shelf has no AI story speaker (the candidates found could not be verified and were left off). So the check passes for one industry clearly, partly for two, and points to a gap in the kids' shelf for the fourth.
- Corrections to the reviewer's facts, found while checking: Skylight's chore chart is free on every Skylight Calendar (stars and rewards, Sidekick AI import and the photo screensaver need Calendar Plus, US$79 a year). Bee was bought by Amazon but is still sold, so it is marked "acquired", not "exited". The Plaud Note Pro attaches through a magnetic case, at US$179 to 189. Timekettle WT2 Edge Cantonese support could not be confirmed and is left off; the SCMP "US$210, 36 languages" device was the 2019 WT2 Plus.
- Limits: one embedding model; short phrases; idea fields written by hand in sample mode (a model writes them in a live run); "nearest" is a near-tie when an idea is far from everything (Holdfast, Beadline), so the Shelf check should say "nothing close" instead of naming one.
- Data: docs/measurements/2026-12-12-shelf.json
- What we changed and why: Phases 1 and 2 of the shelf plan. No screens yet.
- Linked concept: novelty against the market, not only against other AI answers; evidence versus assumption

---

## 2026-12-12: AI review of the example run: novelty needs a second reference point
- Version: deployed build, example run taken all the way to Ideas
- Tester: an AI reviewer (feedback pasted in by the team), working from the example run
- Input: the example brief, Sample run mode
- What the reviewer found working: the novelty number is real. The ideas land about 2.5 times as far from the average answer as the plain-prompt ones (Beadline 100, Holdfast 89, Doc Slip 87, against 17 to 23 for the "What any AI suggests" cards). That covers the rubric line about beating ChatGPT-style prompting.
- What the reviewer found missing: the distance is from what other AIs would suggest, not from what is already on sale. The rubric asks for both, and for novelty and fit judged against specific companies, with evidence separated from assumption. The "What any AI suggests" cards already describe real products: Skylight's calendar with chore charts, Plaud's voice recorders, Timekettle's translators. (These product claims are the reviewer's and have not been checked by us yet.)
- Evidence: the reviewer's chart. Left to right is our current novelty score. Bottom to top is distance from the nearest real product. **The up-the-page positions are the reviewer's rough guesses, not measured.** Only the left-to-right values come from the app.

![Two-reference novelty chart: Beadline and Holdfast in "White space", Talkspan and Doc Slip in "Looks new, already sold"](screenshots/2026-12-12-ai-review-novelty-two-reference-chart.png)

- Example the reviewer gave of a false positive: Doc Slip scores 87 against the AI average, but a card that sticks to the back of a phone matches the Plaud Note Pro. What is new is the job (keep only the medicine instructions, delete the audio), not the device.
- Proposed changes (not built yet):
  1. **A product shelf per industry:** 5 to 8 real products each, with name, maker, price, what it does and a source link, embedded with the same bge-small model. Either fetched live or a hand-checked list for the demo.
  2. **A "Shelf check" panel on each idea card:** nearest product, what is the same, the one difference. Each line labelled Evidence (linked source) or Assumption (the AI's guess), which matches the rubric's wording.
  3. **A two-reference chart on the Ideas page,** and a third item in the printed pair: the real product, the obvious AI design, then ours.
  4. **A fairer distance:** before embedding, rewrite every idea and shelf product into the same fixed fields (where it lives, its form, how information goes in, how it comes back, what job the AI does, how it makes money), so "same form, different job" can be told apart from "different form, input and output".
  5. **Use the shelf in Function 2:** give it to the Contrarian Shark as evidence, and let the partnership step start from the nearest products' makers.
- Suggested demo line: "Every AI suggests a Skylight. Our process lands here. Here is the closest thing you can actually buy, and here is the one thing it can't do."
- What we changed and why: nothing yet. This entry records the feedback so we can decide what to build.
- Linked concept: novelty against the market, not only against other AI answers; separating evidence from assumption

---

## 2026-12-12: AI-driven test of the deployed app (Sample run)
- Version: deployed build at syntheticsharktank.vercel.app, after the optional product profile step was added to Stage 1
- Tester: Claude, driving a browser on its own (an AI agent used as a tester, alongside our manual testing)
- Input: the example brief, in Sample run mode (scripted answers from Claude, GLM and Kimi, no live model calls)
- What the agent did: read the structured brief, clicked through to Explore, then to Ideas, reading each page as it went
- Evidence: screenshots of the agent's browser session, in order

| Brief built | Explore a what-if | See the ideas |
|---|---|---|
| ![The structured brief, with the agent about to click Explore](screenshots/2026-12-12-ai-test-1-brief.png) | ![Explore a what-if, before any cards are dealt](screenshots/2026-12-12-ai-test-2-explore.png) | ![See the ideas, with four industries shown](screenshots/2026-12-12-ai-test-3-ideas.png) |

- What we noticed: the Brief to Explore to Ideas path works end to end on the live site, and the stage rail, the "Saved" marker and the "Sample run" label stayed correct at each step. This is a smoke test of one path, not a full test.
- Linked concept: testing with AI as a user stand-in, which finds broken flows quickly but does not replace testing with real shoppers

---

## 2026-12-03: Version 4, pass 1 of 3: landing page, terminology and progress

Plan: [documentation/IDEATION.md](../documentation/IDEATION.md) (aligns the app with "MGMT6114 Idea Generation Process Flow.pdf").

- **Home:** headline "Find a product idea worth pursuing.", the new supporting copy, the Shark line-up (Bucks, Parks, Sparks), a compact journey grouped as Ideate (Your brief → Three ideas) and Evaluate (Shark review → Refine & test), one primary start button. "Meet the Sharks" and "How it works" are optional expandable sections (now with `aria-expanded`).
- **Double Diamond:** one diagram with Ideate / Evaluate brackets and a "refine" loop from Deliver back to Develop; stage descriptions from the brief; "You leave with a direction to validate, not proof of a viable business."
- **Progress bar:** grouped under Ideate and Evaluate; each stage shows completed, current, loading (spinner plus what is being generated, in AI and operator mode) or error ("Something went wrong. Your work is saved; try the last action again."). On phones it shows numbers and ticks only; the status line names the step.
- **Terminology:** every step label now reads "Ideate · …" or "Evaluate · …"; step labels in `src/lib/flow.ts` are Your context, Your brief, Three ideas, Shark review, Refine & test (also used by the operator views). README and `docs/concepts.md` updated, including the Shark names.
- **Tests:** a new test for the Ideate/Evaluate grouping and the legacy step mapping (16 tests pass).
- **Why:** the process-flow PDF describes two functions; the app's four-stage wording didn't map onto it, and the progress bar had no loading or error state.

## 2026-12-01: Version 3.4, Shark Panel readability polish

- **Shark Panel, progressive disclosure:** verdict first ("Start with …", a smaller 32.3 / 45, the first sentence of the rationale, the main risk = the tough question from the Shark who scored the pick lowest), plus a data-driven "Close call" line when the top two are within 3 points. Then one D/V/F comparison with bars (cards on phones), "Where the Sharks disagree" (only 2+ point splits, max 3 per idea), verdicts in keyboard-operable tabs (default = the Panel's pick) with the full scorecard behind a "Show full scorecard" toggle, the Continue to Gate 3 action, and "Meet the Sharks" / "How we score" as collapsed reference at the bottom. "Placeholder rubric" wording removed from the UI.
- **Scorecard:** no filled cells or amber row fills; plain tabular numbers coloured only for 4–5 and 1–2; split rows get a 3px amber left edge plus the Split tag; heavier subtotal rows; total row on the table background with a thick top rule; one-line legend.
- **Gate 1:** answers as plain text with muted question labels, "Edit answers" link back to Questions (new `edit_answers` action, only before Gate 1 is confirmed; logged as `answers_reopened`); labels now "Customer: who exactly is it for?" etc.
- **Questions:** no card per question; Q2 single-line; Q4 chips plus "Details (optional)" (still stored as one string, e.g. "OEM: two Shenzhen manufacturers…"); column centred at 720px.
- **Home:** headline and example scorecard top-aligned; headline wraps to three lines at 1440px.
- **Why:** team review found the Panel screen too long and too dense; the decision (and how close it was) was buried under personas, rubric and three stacked full scorecards.

## 2026-12-01: Version 3.3, dark "tank at night" theme and soft buttons

- **What changed:** palette moved from light cool grey + indigo to deep navy (#0D1B26) with navy panels and an aqua action colour (#3FD0C9). Score colours re-tuned for dark (strong #5FD39A, weak #FF8AA0, split amber #4A3A12 / #F5CF6B). Buttons are now soft-rounded (10px) and filled: aqua primary with dark text, raised navy secondary with no border, ring for selected.
- **Why:** team feedback on v3.2: the colour scheme and the thin-bordered buttons felt flat. The team picked the dark direction and the filled button style from four options each.
- **Unchanged:** flow, scoring, data and exports; colour still only carries meaning. All text pairs checked at 4.5:1 or above (lowest: weak score on split row, 4.9:1).

## 2026-12-01: Version 3.2, visual redesign ("designed, not generated")

- **Version:** app v3.2. Visual layer and copy only; flow, gates, scoring, data and exports unchanged.
  `panel_recommendation` v1.0 -> v1.1 (rationale opens with the reason, not the product name).
- **What we changed and why:** the dark navy + gold, all-caps condensed look read as a generic "premium AI app".
  We redesigned from the Shark Tank world instead: a light, cool "pitch room paperwork" base (IBM Plex Sans and
  Plex Sans Condensed, sentence case, tabular numerals), with one memorable element, the judges' scorecard
  (three Sharks x nine criteria, D/V/F subtotal bands, total, and amber rows where Sharks are 2+ points apart).
  Colour now only carries meaning: indigo = primary action, green/raspberry = strong/weak scores, amber = disagreement.
  Idea cards became product hang-tags. Unicode arrows were replaced with Lucide icons. Home lost the public
  condition picker (now `?condition=human|chatgpt|tool`) and gained a real stepper with the gates drawn as diamonds.
- **Linked concepts:** making disagreement between judges visible supports critical reading of AI scores
  (cognitive surrender); human gates shown as distinct decision points.

## 2026-12-01: Version 3.1, build-skill export and Skill Sweeper (revision brief)

- **Version:** app v3.1. No new prompts: everything after the Recommendation is deterministic.
- **What we changed and why:**
  - **Build-skill export (Gate 5):** the chosen product, seller context, Shark verdicts and a six-stage build
    plan are packaged as a Claude skill (`<slug>.zip` with SKILL.md and reference files), so the ideation output
    carries straight into building. Filled from templates by plain substitution: no AI call, nothing invented,
    missing values are labelled "Not captured in session".
  - **Skill Sweeper (Gates 4a and 4b):** build needs come from the build stages, the Sharks' open questions and
    product traits. Public helper skills are ranked with a transparent keyword formula from a cached index of 49
    real skills (live GitHub search optional). The user decides every need; nothing is pre-selected.
  - **Human gates added:** needs review (4a), skill map (4b), export preview (5). Each decision is logged in the
    session's `sweep` and `export` blocks for the A/B/C test data.
  - **Safety and licensing:** third-party skills are linked and attributed only, shown as plain text, never run or
    copied. Licence badges flag non-commercial/share-alike terms (one community pack is CC BY-NC-SA 4.0).
- **Linked concepts:** human-in-the-loop decision gates; open-source reuse with attribution; cognitive surrender
  (the user, not the ranking, picks every helper skill).

## 2026-12-01: Version 3, narrowed scope with human gates and Wizard of Oz (revision brief)

- **Version:** app v3. New prompts `product_ideas` v1.0, `shark_evaluate` v1.0,
  `panel_recommendation` v1.0. All v1/v2 prompts moved to `prompts/archive/` (kept as process evidence).
- **What we changed and why:**
  - **Scope narrowed to one job:** a new physical product for an e-commerce seller. Removed the
    Path A / Path B choice, the adaptive interview, insights, mutation and the module system. A focused
    demo that works end to end in ~2 weeks beats a broad platform.
  - **Questionnaire reduced to 6 fixed questions** with a "Load demo case" button, so every test starts
    from the same inputs.
  - **Three visible human gates** (problem statement, idea selection, final choice). Gate 1 is drafted
    by a template from the answers, not by AI, so every condition starts identically.
  - **Exactly three ideas, each from a different named method** (TRIZ, SCAMPER, analogy, random word),
    with identical card fields so ideas are comparable.
  - **Shark Panel with a transparent DVF rubric.** One AI call per Shark, so each persona judges
    independently; ranking is computed by code from the scores, and the AI only writes the rationale.
  - **Wizard-of-Oz mode:** every output slot can be filled by a teammate or by the AI with the same
    data shape, so we can test the experience before trusting the AI, and swap later without changing screens.
  - **Test conditions and Score an idea:** Human-only and ChatGPT ideas are judged by the same panel
    and rubric, blind to their source.
  - **Full session logging and export** (JSON and CSV) of answers, gate decisions, scores, final choice
    and override reasons.
- **Linked concepts:** human-in-the-loop gates (cognitive surrender); desirability / viability /
  feasibility; Wizard-of-Oz prototyping; TRIZ, SCAMPER, analogy, random stimulus.

## 2026-11-30: Version 2, the double diamond backbone (part 1c, Phase 1)

- **Version:** app v2. New prompts `observations_insights` v1.0, `hmw_draft` v1.0,
  `mode_play` / `mode_discipline` v1.0, `rule_story_probing` v1.0,
  `rule_desirability_only` v1.0. Updated `intake_next_pathA/B` v1.0 -> v1.1,
  `mutate_generate` v1.0 -> v1.1, `idea_push_further` v1.0 -> v1.1.
- **Active modules:** M1 to M4 (Round 1 in the spec), technique `mutation`.
- **What we changed and why:**
  - The **double diamond is now the base of the flow**. Every step belongs to a
    phase, and the phase decides the AI's tone (Play vs Discipline), so the tone is
    not left to each prompt author.
  - **New flow:** Intake -> Summary -> Insights (M2) -> How might we (M1) ->
    Mutation. Generation now has to answer the chosen problem statement, and only
    insights the person accepted or edited reach it.
  - **Module rules are separate, versioned prompt snippets** inserted only when the
    module is on. Turning a module off removes its text completely, so we can compare
    runs with and without it.
  - **Follow-up questions moved out of the base intake prompt.** v1.0 already told
    the model to "follow up on vague answers", which would have made M3 impossible to
    switch off. In v1.1 the base prompt moves on after each answer, and probing lives
    only in the M3 rule. Probes have their own budget and do not count as main questions.
  - **M4 is enforced in three places:** the generation prompts get the desirability
    rule, "make more practical" is locked until Deliver, and every generation call
    logs any feasibility words it finds (a flag, not a rejection, to avoid pointless
    retries).
  - **Sessions remember their module set**, so changing the config never relabels
    old runs. Sessions from before this change show as "v1 flow".
- **Linked concepts:** double diamond; Csikszentmihalyi (playfulness and discipline);
  M1 to M4 (see [concepts.md](concepts.md)).

## 2026-11-29: Version 1 (part 1 Phase 1 build)

Design decisions in the first build, and the reasons for them:

- **Business Model Mutation is two AI calls, not one.** Call 1 (`baseline_blocks`) writes the
  baseline business model as 7 building blocks; call 2 (`mutate_generate`) mutates those
  blocks. Splitting it makes the baseline visible and editable before mutation, and each step
  shows up separately in the run log.
- **Path B baseline is "the most obvious business"**, deliberately unclever, so the mutations
  have a conventional starting point to move away from.
- **The NEAR / STRETCH / FAR mix is enforced by code.** If the model returns the wrong mix
  (default 3 / 3 / 2) or the wrong count, the call is retried once with the error message.
  Retries show up in the run log as attempt 2.
- **Each idea records `operators`, `blocks_mutated` and a `mutation_note`**, so we can later
  analyse which operators produce the most original or winning ideas.
- **The user's own idea is NOT given to the summary or the generator.** This keeps AI ideas
  from being anchored on it, so the human vs AI comparison stays clean. It enters the pool as
  a separate card with `source = human`.
- **"Do you already have an idea?" is a fixed question**, not chosen by the AI, so every
  session asks it.
- **Path B confidentiality**: a visible note on the intake screen, and the Path B intake prompt
  tells the model never to ask for employer, client or incident details.
- **Blind by construction**: `ideaText()` sends only the idea's content to the model, never its
  source, star or edit flags. The tournament in Phase 2 will reuse it.
- **Provenance tracking**: AI ideas changed by a person are flagged `edited_by_user`; human
  ideas later transformed by the AI become `source = hybrid`. Without this we couldn't
  honestly label "human" vs "AI" ideas in the blind rating study.
- **Push further / make more practical create a new linked version** (v2, `parent_id`)
  instead of overwriting, so the before/after is preserved. "Make more practical" must keep
  the core twist.
- **Effort levels**: intake questions and summary at `low` (fast), baseline and card actions
  at `medium`, the main mutation call at `high`.
