# Concepts behind the platform

A plain-language guide for teammates who did not write the code. The spec is in
[ideation_part1c.md](../ideation_part1c.md); the switches are in
[config/modules.ts](../config/modules.ts).

## The backbone: the double diamond

Every screen shows two diamonds. Each diamond first **opens up** (diverge) and then
**narrows down** (converge).

| Phase | Mode | What happens in the app | AI tone |
|---|---|---|---|
| Discover | Diverge | Intake interview, summary, observations and insights | Play mode |
| Define | Converge | Pick one "How might we" problem statement | Discipline mode |
| Develop | Diverge | Business Model Mutation: baseline, then ideas NEAR to FAR | Play mode |
| Deliver | Converge | (next round) Shark Tank, revision, prototype | Discipline mode |

**Play mode vs Discipline mode.** Csikszentmihalyi (1996) found that creative people
combine playfulness with discipline, and divergent with convergent thinking. We copy
that: in diverge phases every prompt gets the Play text (encouraging, no criticism);
in converge phases it gets the Discipline text (rigorous, evidence only). The texts
are versioned prompt files: `prompts/mode_play.v*.md` and `prompts/mode_discipline.v*.md`.

## Modules built in this round (Round 1: M1 to M4)

### M1. "How might we" framing (`hmw_framing`), Define
After the interview, the AI drafts 2 or 3 problem statements in the form "How might
we help [user] do [X] so that [Y]?". You pick one, edit it, or write your own.
All ideas must then answer that statement.
*Why:* a good problem statement focuses ideation (Stanford d.school, problem
statement step). *Recorded:* the drafts, the chosen statement, which draft it came
from, and whether you edited it.

### M2. Observations vs insights (`observations_insights`), Discover
Two columns. Left: **what you told us** (facts, close to your own words). Right:
**what this might mean** (interpretations). You accept, edit or reject each insight.
Only kept insights reach the later prompts.
*Why:* design thinking separates seeing from interpreting. *Recorded:* insights
proposed, accepted, edited and rejected. *Report angle:* is the AI better at
observations than at insights?

### M3. Story probing (`story_probing`), Discover
When an answer is vague or generic ("competition", "SMEs"), the interviewer asks a
follow-up instead of moving on: why, why not, how, or "tell me about a specific time
when...". Probes are shown indented with a "Digging deeper" label. They have their
own budget (`max_probes` in `config/intake_topics.json`) and never probe a probe.
*Why:* stories reveal more than labels (design thinking slides, from Five Whys to
"tell me a story"). *Recorded:* number of probes and the answer that triggered each.

### M4. Desirability-only ideation (`desirability_only`), Develop
While generating, ideas are shaped only by what customers would want. Cost,
feasibility, viability and regulation are kept out, and the "make more practical"
button is locked until Deliver.
*Why:* judging feasibility too early kills unusual ideas (design thinking slides:
desirability, feasibility, viability). *Recorded:* every generation call scans its
ideas for feasibility words ("cost", "margin", "regulation"...) and logs the hits.
A hit is a flag for a human to check, not proof of a violation.

## Modules planned for later rounds

| Code | Module | Phase | Concept |
|---|---|---|---|
| M5 | Human-picked distant analogies | Develop | Hofstadter & Sander via Mitchell; Bubeck et al. |
| M6 | Second generation technique (Drucker, random stimulus) | Develop | Drucker (2002); de Bono |
| M7 | Boden label check | Deliver | Boden's three types of creativity |
| M8 | Predict before verdict | Deliver | Cognitive surrender (Shaw & Nave) |
| M9 | Real-world sense check | Deliver | Mitchell (2019); Bender & Koller (2020) |
| M10 | Problem-or-solution revision | Deliver | Co-evolution of problem and solution |
| O1–O7 | Incubation, experience framing, reverse brainstorm, JTBD, ERRC, premortem, assumption map | various | see part 1c |

## How to run an experiment

1. Open `config/modules.ts`, set `on: true/false` for the modules you want, save.
2. Start a **new** session. Sessions keep the module set they were created with
   (shown as M1, M2... chips at the top of the session).
3. Look at **Run log → Module evidence** for that session, and add an entry to
   [iteration-log.md](iteration-log.md).

A module only counts as active when it is both `on` and `built`, so the log never
claims a module ran when its code does not exist yet.
