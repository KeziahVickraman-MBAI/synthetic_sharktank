# Build spec part 1c: Concepts and the double diamond backbone

This file extends ideation_part1.md (platform) and ideation_part1b.md (data sources).
It defines the design thinking and human cognition concepts the platform is built
on, and how they appear as features.

The core idea: the double diamond is the BASE of the platform. Every stage belongs
to a diverge or converge phase, users can loop back to earlier phases, and each
concept below is a toggleable module so our team can test which ones actually
improve the ideas.

---

## 1. The backbone: double diamond

### The four phases

| Phase | Mode | Platform stages | Goal |
|---|---|---|---|
| Discover | Diverge | Stage 1 Intake, Stage 2 Context pull | Open up the problem: gather observations, context, stories |
| Define | Converge | End of Stage 1 (new step: problem framing) | Narrow to one "How might we" problem statement |
| Develop | Diverge | Stage 3 Generation | Open up solutions: many ideas, near to far |
| Deliver | Converge | Stage 4 Shark Tank, Stage 5 Revision, Stage 6 Prototype | Narrow to the best ideas and make them tangible |

### UI requirements
- A double diamond progress bar at the top of every screen, highlighting the
  current phase and showing whether it is a diverge or converge phase.
- Mode labels that change the AI's tone:
  - "Play mode" (diverge phases): encouraging, expansive, no criticism.
  - "Discipline mode" (converge phases): rigorous, evidence-focused, critical.
  (Concept: Csikszentmihalyi, creative people combine playfulness and discipline,
  divergent and convergent thinking.)

### Loop-backs (double diamond in action)
Real design is not linear. The platform must let users go back:
- From Deliver to Develop: "Generate new ideas using what the judges taught us."
- From Deliver to Define: "Maybe we solved the wrong problem." Triggered as a
  suggestion when all ideas for a problem statement score poorly.
- From Develop to Discover: "I need more context before I can ideate."
Every loop-back is logged with the reason, the phase left and the phase entered.
(Concept: co-evolution of problem space and solution space, design thinking
slides.)

---

## 2. Core modules (ON by default)

Each module has a toggle name for the config file.

### M1. "How might we" problem framing — `hmw_framing`
- Phase: Define.
- What it does: after intake, the AI drafts 2 or 3 problem statements in the format
  "How might we help [user] do [X] so that [Y]?". The user picks one, edits it or
  writes their own. Generation then targets that statement.
- Source: Stanford d.school design thinking process (problem statement step).
- Log: drafted statements, the chosen statement, and whether the user edited it.

### M2. Observations vs insights — `observations_insights`
- Phase: Discover, end of intake.
- What it does: shows two columns built from the intake:
  "What you told us" (observations) and "What this might mean" (insights). The
  user confirms, edits or rejects each insight.
- Source: design thinking slides (jotting observations vs insights).
- Log: insights proposed vs accepted vs rejected. Report angle: is the AI better at
  observations than insights?

### M3. Story probing — `story_probing`
- Phase: Discover, during intake.
- What it does: when an answer is vague or generic, the AI follows up with "why",
  "why not", "how" or "can you tell me about a specific time when...", rather than
  moving on.
- Source: design thinking slides (from Five Whys to why, why not, how, tell a story).
- Log: number of probes per session and which answers triggered them.

### M4. Desirability-only ideation — `desirability_only`
- Phase: Develop.
- What it does: during generation, ideas are never filtered or criticised for
  feasibility or viability. The CFO, operations and regulator judges only appear
  in Deliver.
- Source: design thinking slides (only consider desirability during brainstorming;
  desirability, feasibility, viability).
- Log: confirm no feasibility language appears in generation outputs.

### M5. Human-picked distant analogies — `human_analogy`
- Phase: Develop.
- What it does: the AI proposes 5 analogies from unrelated industries (for example
  "what if this worked like a gym membership?" or "like a library?"). The user
  picks one or writes their own ("what does this remind you of?"). Ideas are then
  generated from the chosen analogy. The analogy's author (AI or human) is
  recorded.
- Source: Hofstadter and Sander via Mitchell (analogy underlies concepts); Bubeck
  et al. (LLMs struggle with conceptual leaps).
- Log: analogy source (AI or human) and the resulting ideas' tournament performance.
  Report angle: do human-picked analogies produce more original ideas?

### M6. Second generation technique — `technique_variant`
- Phase: Develop.
- What it does: lets us switch between generation techniques so we can compare them:
  - `mutation` (default): Business Model Mutation from part 1.
  - `drucker`: Drucker's seven sources of innovation as triggers. The intake asks
    about unexpected successes or failures, incongruities, process needs, industry
    or market changes, demographic shifts, changes in perception and new knowledge,
    and ideas are generated from the user's answers.
  - `random_stimulus`: de Bono's random word technique. The platform picks a random
    word or object and forces a connection to the problem statement.
  - `combined`: the user chooses one technique per batch.
- Source: Drucker (2002) The Discipline of Innovation; de Bono (random stimulus);
  the photo exercise from Lecture 3.
- Log: technique used for every idea, so the dashboard can compare techniques.

### M7. Boden label check — `boden_check`
- Phase: Deliver.
- What it does: the generator labels ideas NEAR, STRETCH or FAR. The originality
  judge independently classifies each idea as combinational, exploratory or
  transformational WITHOUT seeing the generator's label. The dashboard shows the
  agreement rate.
- Source: Boden's three types of creativity (Lecture 4).
- Log: both labels per idea. Report angle: does the AI overclaim originality?

### M8. Predict before verdict — `predict_first`
- Phase: Deliver.
- What it does: before each matchup result is revealed, the user predicts the
  winner. Predictions are compared with the judges' verdicts.
- Source: cognitive surrender (Shaw and Nave, cited in Lecture 1); Mitchell (2026)
  on evaluating AI.
- Log: prediction, verdict, and whether the user changed their mind after seeing
  the judges' reasoning.

### M9. Real-world sense check — `sense_check`
- Phase: Deliver, after the tournament.
- What it does: the human user (ideally a practitioner, like our e-commerce
  teammate) reviews the top ideas and flags anything that would fail in reality,
  with a short reason. Flagged ideas go to revision with the human critique added
  to the Critique Bundle.
- Source: Mitchell (2019), the "barrier of meaning" and intuitive theories; Bender
  and Koller (2020), grounding.
- Log: number of flags, reasons, and which judges missed the problem.

### M10. Problem-or-solution revision — `coevolution_revision`
- Phase: Deliver (Stage 5).
- What it does: when an idea loses badly, the revision step first asks "Is the idea
  wrong, or is the problem statement wrong?" If the problem is wrong, offer a
  loop-back to Define.
- Source: design thinking slides (co-evolution of problem and solution spaces).
- Log: revision type (idea fix vs problem reframe).

---

## 3. Optional modules (OFF by default)

Teammates can switch these on for experiments.

| Module | Toggle | Phase | What it does | Source |
|---|---|---|---|---|
| Incubation pause | `incubation` | Between Develop and Deliver | Save the session and return later; the platform asks "any new ideas since last time?" | Classic creative process: preparation, incubation, illumination, validation (Lecture 4) |
| Experience framing | `experience_framing` | Develop | Generate ideas as customer experiences ("what does their day look like?") rather than products; warn when ideas anchor on one technology | Design thinking slides (solutions as experiences; avoid anchoring on technology) |
| Reverse brainstorming | `reverse_brainstorm` | Develop | Ask "how could this business fail?", then flip each answer into an idea | Common creativity technique |
| Jobs to be done | `jtbd` | Discover | Ask what job the customer is "hiring" the product to do | Christensen, jobs to be done |
| ERRC grid | `errc` | Deliver (revision) | Revise ideas by eliminating, reducing, raising and creating relative to industry norms | Kim and Mauborgne, Blue Ocean Strategy |
| Premortem | `premortem` | Deliver | For top ideas: "it is a year later and this failed; why?" as a final judge round | Gary Klein, premortem |
| Assumption map | `assumption_map` | Deliver (prototype) | Plot assumptions by importance and evidence; the riskiest becomes the 30-day pilot test | Lean startup practice |

---

## 4. Config and experiments

- All toggles live in one file, for example `/config/modules.ts`, with a short
  comment per module naming its concept and source.
- Every session records which modules were active and which technique variant was
  used. This appears in the run log and the export.
- The comparison dashboard (from part 1) gains filters by module set and technique,
  so we can compare runs.

### Suggested revision rounds for the report
- Round 1: backbone plus `mutation` only, with M1 to M4. Baseline for the platform.
- Round 2: add M5 (human analogies) and M6 `drucker` or `random_stimulus`. Compare
  originality and tournament results against Round 1.
- Round 3: add M7 to M10 in Deliver. Compare AI judges with human judgement and
  measure cognitive surrender.
Each round uses the same intake inputs from both teammates, so results are
comparable.

---

## 5. Team collaboration in the repo

Teammates will join the repository, so keep it easy to follow:

- `/prompts`: one file per prompt, versioned (see part 1).
- `/config/modules.ts`: module toggles.
- `/config/sources.ts`: data sources (see part 1b).
- `/docs/concepts.md`: a plain-language explanation of each module and its source,
  for teammates who did not write the code.
- `/docs/iteration-log.md`: our shared process log. One entry per test, with:
  version, tester, input, active modules, sample outputs (good and bad), what we
  noticed, what we changed and why, and the linked concept.
- Use one git branch per experiment (for example `exp/round2-human-analogy`), and
  write commit messages that say what changed and why. The history becomes
  evidence for the development process section.

---

## 6. Build order
- Phase 1: double diamond progress bar, Play and Discipline modes, M1 to M4,
  module config.
- Phase 2: loop-backs, M5 to M7, M10.
- Phase 3: M8, M9, optional modules, dashboard filters by module and technique.

---

## 7. References for the report (course readings and frameworks)
- Boden, M. A. Types of creativity: combinational, exploratory, transformational
  (as presented in Lecture 4).
- Bubeck, S. et al. Sparks of Artificial General Intelligence (as discussed in
  Lecture 4).
- Csikszentmihalyi, M. (1996). The Creative Personality. Psychology Today.
- de Bono, E. Random stimulus / random word technique.
- Drucker, P. F. (2002). The discipline of innovation. Harvard Business Review,
  80(8), 95-102.
- Hofstadter, D. and Sander, E. Surfaces and Essences (analogy and concepts), as
  cited in Mitchell.
- Kim, W. C. and Mauborgne, R. Blue Ocean Strategy (ERRC grid).
- Klein, G. The premortem technique.
- Mitchell, M. (2019). Artificial Intelligence: A Guide for Thinking Humans.
- Mitchell, M. (2026). On Evaluating Cognitive Capabilities in Machines (and Other
  "Alien" Intelligences).
- Stanford d.school. Design thinking mode guide, and "Let's stop talking about the
  design process".
- Bender, E. and Koller, A. (2020). Climbing towards NLU: On meaning, form, and
  understanding in the age of data.
- Shaw and Nave, on cognitive surrender (as cited in Lecture 1).
- Christensen, C. Jobs to be done.

Check full citation details before the final report.
