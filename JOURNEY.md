# The journey: how Synthetic Shark Tank started and how it evolved

A record of how this MGMT6114 (Creative Idea Generation with AI) group project grew: what we began
with, what we changed, and why. The course grades the ideation and evaluation process and our
documented iterations, not technical sophistication, so the iterations are the point.

It draws on the build specs (`ideation_part1*.md`, `Synthetic Shark Tank – Build Prompt.md`), the
process-flow PDF, `docs/iteration-log.md`, `DECISIONS.md`, `PROGRESS.md`, 57 commits from 29 November
to 11 December 2026, and the working sessions between the team and the coding assistant.

---

## The short version

| | Where we started (29 Nov) | Where we are now (11 Dec) |
|---|---|---|
| **Who it is for** | Singapore SME owners and founders, on two paths (run a business or start one) | One owner of a small e-commerce store, looking for an AI-native home device to sell |
| **What it makes** | Business-model ideas, from conventional to unconventional | Physical AI gadgets, each with a printable 3D model |
| **Core problem** | Generate many ideas, then run a tournament | Regression to the mean: every model gives the same obvious answer, so push ideas away from it and measure the distance |
| **Flow** | Adaptive interview, insights, how-might-we, mutation, tournament | Six steps: Brief, Explore, Ideas, Prototype, Sharks, Plan |
| **Judges** | A panel of generic AI personas | Four cartoon Sharks, each grounded in a real investor's public record: 85 sourced pitch decisions and 47 judging rules |
| **Models** | One model | Claude, GLM and Kimi, side by side, so you can see where they agree |
| **Iteration** | Revise the losing ideas | A rework loop: score the design, improve it into version 2, 3 and so on, judge it again and watch the score climb |
| **Output** | A report | A crowned idea, a printable 3D file, an 8-week gated launch plan, a Business Model Canvas and a reusable skill |

---

## Phase 1. The broad platform (29–30 November)

**Starting spec** (`ideation_part1.md`): an AI ideation platform for Singapore SMEs. It would have
two user paths, an adaptive interview, live market context from web search, business-model ideas,
the user's own ideas, a tournament judged by AI personas, critiques that send losing ideas back for
revision, and partial prototypes. Every step would be logged.

### Version 1 (29 November)

Key decisions:

- **Business Model Mutation in two AI calls.** One call writes a plain baseline; the second mutates
  it into NEAR, STRETCH and FAR ideas. The mix is enforced in code.
- **The user's own idea is kept away from the generator**, so the AI is not anchored on it and the
  human-versus-AI comparison stays fair.
- **Blind by construction.** The judge sees only an idea's content, never its source.
- **Provenance is tracked**: AI ideas a person edits are flagged, and a mix of both becomes "hybrid".
  "Push further" makes a linked version 2 instead of overwriting.

### Version 2: the Double Diamond backbone (30 November)

- **The Double Diamond became the base of the flow.** Each step belongs to a diverge or converge
  phase, and the phase sets the AI's tone: Play or Discipline, after Csikszentmihalyi.
- **Concepts as switchable modules (M1–M4)**, so the team could compare runs with and without each.
- **First deployment on Vercel**, with a fallback for servers that have no disk.

**What we learned:** the platform was too broad to finish or to test well in two weeks.

---

## Phase 2. Narrowing the scope (1–3 December)

### Version 3: one job, human gates, Wizard of Oz (1 December)

The revision brief narrowed everything to **one job: a new physical product for an e-commerce
seller.**

- **Removed:** the two paths, the adaptive interview, insights, mutation and the module system. The
  old prompts were archived as process evidence.
- **Six fixed questions** and a demo case, so every test starts from the same inputs.
- **Three visible human gates:** problem statement, idea selection and final choice.
- **Exactly three ideas, one from each named method** (TRIZ, SCAMPER, analogy, random word).
- **A Shark Panel with a desirability, viability and feasibility (DVF) rubric.** Each Shark is one
  separate AI call, so the personas judge independently. Code works out the ranking.
- **Wizard-of-Oz mode:** a teammate can fill any AI slot, so we could test the experience before
  trusting the AI.
- **Test conditions:** human-only and ChatGPT ideas are judged blind by the same panel.

### Versions 3.1 to 3.4: finish, look and readability (1 December)

- **3.1:** a build-skill export, so the chosen product carries straight into building, plus a
  "Skill Sweeper" that matches public helper skills to the build needs. The user picks every one.
- **3.2:** a visual redesign "designed, not generated", built around the judges' scorecard. Colour is
  used only where it carries meaning.
- **3.3:** a dark "tank at night" theme with filled buttons, chosen by the team from four options.
- **3.4:** the Shark Panel shows the verdict first and the detail on demand, because the team
  found it too long and dense.
- **Same day:** a Shark Tank pitch-room look, illustrated Shark characters replaced icons, and the
  Sharks got mascot names: Parks, Bucks and Sparks.

### Version 4: aligning with the process-flow PDF (2–3 December)

- **The problem:** the team's process-flow PDF and the app had drifted apart. The PDF still had 15
  "to be confirmed" items, and some of its steps contradicted the app.
- **The plan** (`documentation/IDEATION.md`) mapped every PDF step to a screen.
- **The changes:** the journey was grouped as Ideate and Evaluate, the progress bar got loading and
  error states, and the wording was made consistent.
- **The principle we kept:** the output is a direction to validate, not proof of a market.

---

## Phase 3. The rebuild around regression to the mean (8–9 December)

Rereading the build prompt made us refocus on the course's central idea: **asked plainly, every
model gives the same average answer.** The platform should make that visible and push past it.

- **A seven-stage platform with a clean light interface** (8 December). It followed the build
  prompt:
  - a structured brief;
  - a "foolishness" stage of rule-break cards and wild-card personas, after March's Technology of
    Foolishness;
  - multi-model generation of a plain BASELINE set beside a pushed PLATFORM set, with a forced
    distant analogy after Boden;
  - an Idea Tree for branching and merging;
  - a novelty map;
  - Sharks;
  - a plan.
- **The scope was fixed to AI-native home hardware for an e-commerce owner.**
- **Sessions were made resilient.** The browser keeps a copy and sends the session with every
  change, so it survives servers that don't share a disk.
- **Simplified to six stages** (9 December):
  - the Idea Tree and novelty map were retired;
  - ideas were grouped by industry (the kind of AI device), each with its "obvious answer" in grey;
  - the Sharks score on the three DVF lenses;
  - the plan is drawn as diagrams.
- **The Sharks were grounded in real records** (9 December):
  - a knowledge graph of 58 sourced entries;
  - case books of 85 real, publicly reported pitch decisions;
  - 47 judging rules read from those decisions;
  - a model picker.

  A fourth Shark, **Snarks the Contrarian**, takes points off anything close to the obvious answer.
- **The ideas were made to look real.** A sample run of AI home devices in the vein of the Plaud
  NotePin, informed by YouTube roundups of AI gadgets you can buy.
- **3D prototypes:** finished-product rendering, breakdown by parts, and an 8-week launch plan.
- **More models:** an open-weight lane through Hugging Face (GLM and Kimi), with a comparison of
  how varied each model's ideas are.

**Evidence that changed the design:** a live Shark panel on an 8B open-weight model gave interchangeable
voices ("robust and reliable"), a one-word verdict ("accept") and no penalty for the obvious answer,
which then scored level with the real ideas. That led to Shark prompt 2.1, with the "Your record"
block and worked examples, and to code that checks every reply and sends weak ones back.

---

## Phase 4. Polishing through use (10–11 December)

This phase was a fast loop: the team used the app, sent screenshots of what felt wrong, and each fix
was checked in the browser and with tests before it was committed.

### Making the 3D engine work online
- **Hosted the 3D engine online** (a Hugging Face Space), so the Vercel copy has 3D too.
- **Said plainly when it is paused.** Free Spaces sleep after about 48 hours; the app now says so
  instead of a vague error, and checks again every few seconds.

### Sharks
- **Sharks judge in parallel** on cloud models, and swim while they judge.
- **Then a swimming race.** "Move the Sharks, a swimming race or something": four lanes with place
  badges, finishing when the verdict arrives.
- **A cap on time.** The panel hit server timeouts (504). We added time limits per call and a
  fallback verdict. When the team said "still too long, max it 45 secs", we set a hard budget so
  the panel always finishes within 45 seconds.
- **Decision first.** The results lead with the panel's pick, its main concern and three choices:
  Crown it, Improve it, or choose another idea with a reason.

### The rework loop (the course's "iteration" made visible)
- **The request:** "There should be some process of reiterating… a place where there could be
  reiteration."
- **The loop:**
  1. Score the design on Prototype.
  2. Improve its weakest point into a new version.
  3. Judge it again.
- **Every version is kept**, with a history of what changed and why.
- **Sharks suggest one concrete change each.** "Improve" applies the ones you tick.
- **Judging again climbs.** Each Shark starts from its own last scores and raises a lens only when
  the new version shows its suggested change. On the sample run, one idea goes 22.8, 24.8, 25.8,
  26.9 over three rounds.
- **A rework round is now two clicks**, without leaving the Sharks screen.

### Prototype
- **Design scores from the course criteria slide:** Usability, Practicality (Functionality, Form) and
  Aesthetics (Feel), each scored 1 to 10 with evidence from the model.
- **Swapped the placement.** Click the design and the scores pop up, animated; the dimensions open
  from an "Adjust the design dimensions" button.
- **Clearer framing:** the list is titled "Your kept designs", with a link back to the ideas.
- **Dropped the "Print the matched pair" tab** ("too much clutter and difficult to follow"), and gave
  the 3D view more room at every screen size.

### Ideas
- **A star on each card** keeps it for Prototype, and hovering shows the product.
- **Industry filters** to show or hide industries on the map.
- **Each industry has its own colour.**

### Models
- **"The demo works, the live runs are not working. Models in mind should be GLM, Moonshot,
  Claude."** The three lanes became Claude, GLM and Kimi (Moonshot). GLM and Kimi run through one
  Hugging Face token.
- **Live runs answer quickly wherever a person waits.** The 3D shape program, which must be exactly
  right, keeps its full effort.

### Usability pass across every stage
- **The spec:** a long usability spec covering every stage.
- **The changes:**
  - a "Step n of 6" header with the course concept and "Why this step?";
  - a "Saved / Working…" status;
  - fewer buttons per screen;
  - a flat Plan, with full-page diagrams.

### Landing page
- **Hover animations** (kept, the team liked them).
- **Click bursts.** "When we click on each there should be a pop up": Sparks bursts into confetti,
  Bucks into gold coins, and Parks into shopping bags, price tags and parcels (the assistant's
  suggestion, matching Parks' shopping bag).
- **"More about the method"** folds away until clicked.

### Documentation
- **[TRAINING_RESOURCES.md](TRAINING_RESOURCES.md)** collects everything the models are given:
  - the gadget reference set from the YouTube roundups;
  - the creativity frameworks;
  - the Shark case books and rules;
  - the design criteria.

  It separates the plain LLM from the tuned version, and says plainly that the tuning is grounding
  and checks, not weight fine-tuning.
- **This file.**

---

## What changed most, and why

| Iteration | From | To | Why |
|---|---|---|---|
| **Scope** | SMEs, two paths, business models | One e-commerce owner, AI home gadgets | Too broad to finish and test; physical products can be prototyped and printed |
| **Creative method** | Named techniques (TRIZ, SCAMPER…) | A playful what-if, a persona and a forced distant analogy, measured against the obvious answer | The course's core idea is regression to the mean, so make the average visible and measure the distance from it |
| **Judges** | Generic personas, then three Sharks | Four Sharks grounded in 85 real decisions and 47 rules, with a Contrarian | Untrained judges were generic and did not punish the obvious answer |
| **Iteration** | Revise losing ideas once | A rework loop with versions, design scores and climbing re-judging | Iteration is a course principle; users needed a clear place to do it |
| **Evidence of iteration** | Implicit | Version history, "Up 1.1 since version 3", the run log | So the process can be shown, not just claimed |
| **Models** | One model, then Claude, GPT and a local 8B model | Claude, GLM and Kimi | The team's choice; the 8B lane was too weak |
| **Look** | Dark navy and gold, then a dark tank theme | A clean light interface, personality only in the Sharks | Earlier looks read as a "generic AI app"; clutter hid the decisions |
| **Screens** | Long, dense dashboards | One main action per screen, detail on demand | Repeated team feedback: "too much clutter", "difficult to follow" |
| **Speed** | Calls with no time limit | 45-second Shark panel, quick effort where people wait | Server timeouts and slow live runs |

## How we iterated

1. **Use it, screenshot it, say what is wrong.** Most changes in Phase 4 began as one sentence and a
   screenshot from the team.
2. **Fix the smallest thing that answers it**, keeping the rest unchanged.
3. **Check it:** type check, lint, the test suite (now 234 tests) and the browser at desktop and
   phone widths.
4. **Commit with the reason**, so the history doubles as a design log.
5. **Keep the old versions.** Prompts are versioned (`prompts/*.vN.md`) and never edited in place, so
   every run in the log can be traced to the exact prompt that made it.

## Honesty rules that held throughout

- **The Sharks are cartoon characters.** They are modelled on public investing records, and nothing
  they say is presented as a real person's words.
- **The plain model and the tuned version use the same models.** The difference is the material and
  checks we add, and both are documented.
- **The output is a direction to validate, not proof of a market.**
- **Keys stay on the server** and never reach the browser, logs or exports.
