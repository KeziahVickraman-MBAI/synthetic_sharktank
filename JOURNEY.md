# The journey: how Synthetic Shark Tank started and how it evolved

This is our look back at how this MGMT6114 (Creative Idea Generation with AI) project took shape
over two weeks. The course grades the quality of the ideation and evaluation process, and our
documented iterations, more than technical polish, so the story of what we tried, dropped and
changed is as much the work as the app itself.

It is written from:

- the build specs (`ideation_part1*.md`, `Synthetic Shark Tank – Build Prompt.md`);
- our process-flow PDF;
- `docs/iteration-log.md`, `DECISIONS.md` and `PROGRESS.md`;
- 57 commits from 29 November to 11 December 2026;
- the long back-and-forth between us and the coding assistant, often a single sentence and a
  screenshot at a time.

---

## The big picture

Looking back, the project went through one real change of mind and many smaller ones. We started
out building a **platform for generating ideas**. We ended up building **an argument about why AI
ideas are average, with the tools to push past that and the evidence that it worked.**

| | Where we started (29 Nov) | Where we are now (11 Dec) |
|---|---|---|
| **Who it is for** | Singapore SME owners and founders, on two paths (run a business or start one) | One owner of a small e-commerce store, looking for an AI-native home device to sell |
| **What it makes** | Business-model ideas, from conventional to unconventional | Physical AI gadgets, each with a printable 3D model |
| **The problem it tackles** | Generate many ideas and run a tournament | Regression to the mean: asked plainly, every model gives the same obvious answer. Push ideas away from it, and measure the distance |
| **Flow** | Adaptive interview, insights, how-might-we, mutation, tournament | Six steps: Brief, Explore, Ideas, Prototype, Sharks, Plan |
| **Judges** | A panel of generic AI personas | Four cartoon Sharks, each grounded in a real investor's public record: 85 sourced pitch decisions and 47 judging rules |
| **Models** | One model | Claude, GLM and Kimi side by side, so you can see where they agree |
| **Iteration** | Revise the losing ideas | A rework loop: score the design, improve it into version 2, 3 and so on, judge it again and watch the score climb |
| **What you leave with** | A report | A crowned idea, a printable 3D file, an 8-week gated launch plan, a Business Model Canvas and a reusable skill |

Three threads run through everything below:

1. **We kept narrowing.** Every time the app felt hard to finish or hard to follow, the answer was
   less, not more: fewer paths, fewer stages, fewer buttons per screen.
2. **We moved from claiming to measuring.** Early on, "novel" and "good" were the AI's opinion.
   By the end, novelty is a distance from the obvious answer, and the Sharks' scores trace back to
   real pitch decisions.
3. **Iteration went from something we did to something the user does.** We iterated on the app
   throughout. Only late did we realise the user needed the same loop inside the app: score it,
   rework it, judge it again.

---

## Phase 1. The broad platform (29–30 November)

### Where it began

The first spec (`ideation_part1.md`) was ambitious. It described an AI ideation platform for
Singapore SMEs with:

- **two user paths**, opening with "Do you run a business, or are you starting one?";
- **an adaptive interview** whose next question depended on the last answer;
- **live market context** pulled in by web search;
- **business-model ideas** running from conventional to unconventional;
- **the user's own ideas** added to the pool;
- **a tournament** judged by a panel of AI personas, in which losing ideas came back with critiques
  to be revised rather than deleted;
- **partial prototypes** of the winners;
- **a log of every step**, so the team could analyse its own process.

Part 1b added data sources. Part 1c set out the design-thinking and cognition concepts the platform
should rest on.

### Version 1 (29 November)

Even in the first build, the decisions that mattered most were about fairness and traceability.

- **Business Model Mutation was split into two AI calls.** The first writes a deliberately
  unclever baseline business; the second mutates it into NEAR, STRETCH and FAR ideas (by default
  3 / 3 / 2). Code checks the mix, and a wrong mix is retried once with the error. Splitting the
  calls made the baseline visible and editable before anything was mutated.
- **The user's own idea was kept away from the generator.** It entered the pool as a separate card
  marked `source = human`, so the AI could not be anchored on it and the human-versus-AI comparison
  stayed clean.
- **The judges were blind by construction.** A single function sent only an idea's content to the
  model, never its source, star or edit flags.
- **Provenance was tracked.** AI ideas a person changed were flagged `edited_by_user`; human ideas
  reworked by the AI became `hybrid`. "Push further" and "make more practical" made a linked
  version 2 instead of overwriting.
- **Effort was matched to the job:** low for interview questions, medium for card actions, high
  for the main mutation.

### Version 2: the Double Diamond as the backbone (30 November)

Part 1c reframed the platform: the Double Diamond would be its base, not a picture on the welcome
page.

- **Every step belonged to a diverge or converge phase, and the phase set the AI's tone.** Play in
  diverging phases, Discipline in converging ones, after Csikszentmihalyi's idea that creativity
  needs both playfulness and discipline.
- **The flow became** Intake → Summary → Insights → How might we → Mutation. Only the insights a
  person accepted or edited reached the generator.
- **Concepts became switchable modules (M1 to M4)**, each a separate versioned prompt snippet, so we
  could compare runs with and without each concept.
- **Follow-up questions moved out of the base interview prompt.** The old prompt told the model to
  "follow up on vague answers", which made the probing module impossible to switch off.
- **The first Vercel deployment** brought its first infrastructure lesson: servers there have no
  shared disk, so storage needed a fallback.

### Looking back

Phase 1 had good instincts: blind judging, provenance and versioning all survived to the end in
some form. But the platform was too broad to finish, and too broad to test with a clean
comparison, in the time we had. Each module and path multiplied the number of conditions we would
have had to evaluate.

---

## Phase 2. Narrowing the scope (1–3 December)

### Version 3: one job, human gates and Wizard of Oz (1 December)

The revision brief was the first big narrowing: **one job, a new physical product for an
e-commerce seller.**

- **What we removed:** the two paths, the adaptive interview, insights, mutation and the module
  system. The old prompts were moved to `prompts/archive/` rather than deleted, as evidence of the
  process.
- **Six fixed questions** and a "Load demo case" button, so every test started from the same
  inputs.
- **Three visible human gates:** the problem statement, idea selection and the final choice.
  Gate 1 was drafted from a template, not by the AI, so every test condition started identically.
- **Exactly three ideas, each from a different named method** (TRIZ, SCAMPER, analogy, random
  word), with identical card fields so ideas could be compared fairly.
- **A Shark Panel with a transparent DVF rubric:** desirability, viability and feasibility, nine
  criteria scored 1 to 5 by three Sharks. Each Shark was a separate AI call, so the personas judged
  independently. Code worked out the ranking, and the AI only wrote the rationale.
- **Wizard-of-Oz mode:** a teammate could fill any AI slot with the same data shape, so we could
  test the experience before trusting the AI.
- **Test conditions:** human-only and ChatGPT ideas were judged blind by the same panel and rubric.
- **Full session logging and export** (JSON and CSV) of answers, gate decisions, scores and override
  reasons.

### Versions 3.1 to 3.4: the finish, the look and readability (1 December)

- **3.1, carrying the idea into building.** The chosen product, the seller's context, the Shark
  verdicts and a six-stage build plan were packaged as a Claude skill (a ZIP with SKILL.md). It was
  filled from templates by plain substitution, with no AI call, so nothing could be invented. A
  "Skill Sweeper" matched public helper skills to the build needs from a cached index of 49 real
  skills; the user decided every one, and nothing was pre-selected.
- **3.2, "designed, not generated".** The dark navy-and-gold, all-caps look read as a generic
  "premium AI app". We redesigned from the Shark Tank world instead, around one memorable element:
  the judges' scorecard, three Sharks by nine criteria, with amber rows where Sharks disagreed by 2
  points or more. Colour was used only where it carried meaning.
- **3.3, the "tank at night" theme.** Team feedback was that the colours and thin-bordered buttons
  felt flat. The team picked a deep-navy theme and filled buttons from four options each. All text
  was checked at 4.5:1 contrast or better.
- **3.4, verdict first.** The team found the Panel screen too long and dense: the decision, and how
  close it was, was buried under personas, the rubric and three stacked scorecards. The screen
  became progressive. It showed the pick first, then a "close call" line when the top two were
  within 3 points. The comparison followed, then "Where the Sharks disagree", then the full
  scorecards behind a toggle.

Around the same time:

- the visual direction became a Shark Tank pitch room;
- illustrated Shark characters replaced the icons;
- a `/welcome` page introduced the Double Diamond and the judges;
- the journey was consolidated into four Double Diamond stages with one-step undo;
- on 2 December the Sharks got the mascot names they still have: **Parks, Bucks and Sparks**.

### Version 4: catching up with our own process flow (2–3 December)

We noticed the app and our process-flow PDF had drifted apart. The PDF still had 15 "to be
confirmed" items, some of its steps contradicted the app, and the app had decision points the PDF
did not show. `documentation/IDEATION.md` mapped every PDF step to a screen and recorded each team
decision in one place. Pass 1:

- grouped the journey as **Ideate** and **Evaluate**, to match the PDF's two functions;
- gave the progress bar loading and error states ("Something went wrong. Your work is saved; try
  the last action again.");
- made the wording consistent across every screen.

It also wrote down a principle we kept to the end: **the output is a direction to validate, not
proof of a market.**

### Looking back

Phase 2 made the app testable. What it did not yet do was say anything distinctive about AI and
creativity. Three named methods producing three ideas is a tidy workflow, but it does not show the
user why AI ideas tend to be average, or whether the platform beat that.

---

## Phase 3. The rebuild around regression to the mean (8–9 December)

### The change of mind

Rereading the build prompt brought us back to the course's central idea. **Asked plainly, every
model gives the most likely answer, so three different models give the same idea.** A better prompt
alone does not fix this. What does is a process that pushes the model, and the person, somewhere
unusual on purpose, and then checks whether it worked. That became the spine of the rebuild.

### A seven-stage platform (8 December)

Following "Synthetic Shark Tank – Build Prompt.md", the app was rebuilt with these stages:

- **Brief:** five questions become one structured brief, so every model answers the same problem.
- **Play:** rule-break cards (change the goal, ignore a constraint, an absurd environment, borrow
  from an unrelated field), after March's Technology of Foolishness, plus wild-card personas such
  as a Star Trek engineer or a 1920s toymaker.
- **Generation on three models:** each model makes a plain BASELINE set beside a pushed PLATFORM
  set. The PLATFORM set uses the brief, the provocation, the persona and one forced distant
  analogy, after Boden's transformational creativity.
- **An Idea Tree:** branch and merge ideas like GitHub branches, made visual.
- **Divergence measured with embeddings:** how far the pushed ideas sit from the baseline.
- **Parametric 3D prototypes** with STL export, from a new Python engine (FastAPI).
- **A four-Shark panel,** adding a Contrarian.
- **A report** with downloads and a skill file.

The earlier research flow moved to `/classic`. The interface was reskinned to a light, quiet look.

The same day brought three practical lessons:

- **"Smart home products" is too vague.** We fixed the scope to **AI-native home hardware for an
  e-commerce owner**, and the idea prompts asked for AI devices instead of banning electronics.
- **"Session not found".** On Vercel, six parallel generation requests each reached a server that
  had never seen the session. The fix was to have the browser keep the newest copy of the session
  and send it with every change. An older copy never replaces newer work.
- **Prompts are versioned and never edited in place.** Every run in the log can be traced to the
  exact prompt that made it.

### Simplifying to six stages (9 December)

Seven stages were too many to explain. We cut them back:

- **Explore:** "break a rule" became "explore a what-if", with one main action.
- **Ideas:** grouped by industry (each a kind of AI device), with three pushed ideas and one grey
  "What any AI suggests" answer in each. The obvious answer became the visible yardstick. There were
  four actions: shuffle industries, shuffle ideas, augment with AI, and keep.
- **Retired:** the Idea Tree and the Divergence stage. Their files were kept, unlinked; measured
  novelty moved onto the idea cards.
- **Sharks:** desirability, viability and feasibility only, out of 30.
- **Plan:** an 8-week launch plan and an idea map, drawn as diagrams.

### Grounding the Sharks in real records (9 December)

The Sharks had been personas with adjectives. We gave each one a record:

- **A knowledge graph** of 58 sourced entries: expertise, ways of deciding, 22 well-known deals and
  pet hates.
- **Case books** of 85 real, publicly reported pitch decisions, favouring tech and hardware.
- **47 judging rules read from those decisions.** For example, Parks marks desirability down 3 when
  a product takes a paragraph to explain (from Keen Home Smart Vent). Snarks marks feasibility down
  hard when the device must be right about something that matters and nobody has shown how often it
  is wrong (from Breathometer, Pavlok and others).
- **A fourth Shark, Snarks the Contrarian.** Snarks takes up to 10 points off anything close to the
  obvious answer, using the measured novelty.

Each Shark is modelled on one investor's record (two for Sparks), always with a not-affiliated
notice:

| Shark | Modelled on |
|---|---|
| Parks | Lori Greiner |
| Bucks | Kevin O'Leary |
| Sparks | Barbara Corcoran and Daymond John |
| Snarks | Mark Cuban |

### The experiment that changed the Sharks

A live panel on a small open-weight model (an 8B model) showed exactly the failure the course warns
about:

- the four voices were interchangeable ("offers a robust and reliable solution");
- no Shark used its rules;
- the Contrarian's verdict was the single word "accept";
- the Contrarian gave the obvious answer no penalty, so it scored 21.3 of 30, level with the real
  ideas;
- the scores bunched at 7 to 9.

It was a useful embarrassment. It led to three changes:

- **Shark prompt 2.1.** Each Shark gets its rules and the cases most like the ideas in front of it,
  plus one worked example.
- **Checks in code.** Every reply is checked: two sentences of at least 15 words, a real question
  mark, and a penalty when novelty is low. A failing reply is sent back once; if it fails again,
  that Shark falls back to a sample verdict and the screen says which.
- **A decision about models.** The small open-weight lane was not good enough to be a judge.

### Making the ideas look like real products

The early ideas were often curiosities: a mechanism borrowed from a sundial, stuck on a plain
device. We fed in two YouTube roundups ("15 Crazy AI Devices You Can Buy Right Now" and "20 AI
Gadgets You Can Actually Buy in 2026") and two curated gadget lists. From them we drew a pattern:

1. **One job**, said in one line.
2. **A familiar form**, such as a clip, lamp, dock or ring.
3. **A named sensor** the AI works from.
4. **A twist** in what it does, not in how odd it looks.
5. **A price.**

This became `docs/reference-products.md` and an 8-point product test in the ideas prompt. The
example run was rewritten around busy parents whose family information is said out loud and lost,
in the vein of the Plaud NotePin.

### Making the prototypes feel finished

- **The 3D viewer gained a finished-product look:**
  - moulded shells, coloured controls, glowing light rings, glass screens and fabric grilles;
  - "Break down by parts", which takes the model apart.
- **The plan became concrete:** eight weeks, four phases, a pass or fail gate with a number after
  each, and a coloured Business Model Canvas.
- **The Sharks started swimming on hover.** It was a small touch, but it set the tone: personality
  lives in the Sharks, and everything else stays calm.

### Looking back

This was the phase where the project found its argument. The grey obvious answer next to every
industry, and a Contrarian whose job is to punish it, made regression to the mean something a user
could see rather than something we told them about.

---

## Phase 4. Learning from use (10–11 December)

The last two days had a different rhythm. We used the app, took screenshots of what felt wrong,
and sent them with a sentence or two. Each fix was checked in the browser, at desktop and phone
widths, and with the test suite before it was committed. Many of the requests are quoted below in
our own words, because they show how the app was shaped.

### Getting 3D online

- **The engine moved to the cloud.** The 3D engine ran only on a laptop, so the online copy had no
  3D. We hosted it on a Hugging Face Space, protected by a token.
- **"Now prototyping 3-D is not working. Fix it."** The Space had been paused. The app had been
  saying "try again in a moment", which was never going to work. It now detects a paused engine and
  says so plainly.
- **The billing scare.** We learned that free Spaces sleep after about 48 hours. We had already paid
  for a Hugging Face plan, but a paid plan does not upgrade a Space's hardware, and we did not need
  to buy more. The practical habit: open the engine's health page before a demo.

### The Sharks, made watchable and fast

- **The race.** "This is great but move the sharks, line swimming race or something." Judging
  became a four-lane race. Each Shark touches the wall with its place (1st to 4th) when its verdict
  arrives.
- **The timeouts.** "Server error (504)… the sharks now keeps running into server error… watch the
  limits there." The cause was model calls with no timeout, plus automatic retries. We added
  deadlines and a fallback verdict.
- **The 45-second cap.** Then: "still too long. max it 45secs no longer." The panel now runs on a
  hard budget:
  - the Sharks must answer within 32 seconds;
  - a retry starts only with time to spare;
  - a late Shark hands in its sample verdict;
  - the recommendation is written from the scores if time runs short.

  The screen says which of these happened.
- **Decision first.** The results lead with the panel's pick, its rationale and its main concern,
  followed by three choices: crown it, improve it, or overrule the panel with a reason.

### Design scores from the course criteria

"For the 3-D models, when I click on the design it should give me the usability, aesthetics and
practicality score." We took the dimensions straight from the course's criteria slide:

- **Usability**
- **Practicality**, with Functionality and Form beneath it
- **Aesthetics**, with Feel beneath it

Each is scored 1 to 10, and each score must cite a part, size or measurement from the model. Live
runs ask a model; sample runs estimate from the measured model.

Then came a placement change: "swap the placement for design scores and dimensions." Clicking the
design pops the scores up, animated. The dimension sliders moved into a popup behind an "Adjust the
design dimensions" button. The list was retitled "See your shortlisted designs come to life", with a
way back to the ideas.

### The rework loop

The most important request of the phase was this one:

> "There should be some process of reiterating. The focus of this platform should be about at
> different points to guide users to come up with a new idea… so a place where there could be
> reiteration."

We had iterated on the app all along, but the user had no loop of their own. We built one in
stages:

1. **Feedback becomes the next version.** On Prototype, the weakest design dimension and its fix
   feed the rework. On Sharks, the weakest lens, the harshest comment, the Contrarian's penalty and
   the open questions feed it. The old version is kept with its scores and the reason it was
   reworked, and the version trail shows v1 → v2 → v3 with score changes.
2. **The Sharks suggest a change.** Each Shark names one concrete change that would raise its
   lowest score (prompt 2.2). "Improve" lists the suggestions as checkboxes, and the ticked ones go
   into the next version.
3. **Judging again climbs.** At first, "Judge again" re-scored every idea from the middle of the
   scale, so a rework rarely showed in the total. That was discouraging, and it was also wrong. Now
   each Shark starts from its own last scores (prompt 2.3). It raises a lens only when the new
   version shows the change it asked for, and it can lower a lens if a change made it worse. On the
   sample run, one idea climbs 22.8, 24.8, 25.8, 26.9 over three rounds, and the results say "Up
   1.1 since version 3".
4. **A round is two clicks.** You can improve an idea and have it judged again without leaving the
   Sharks screen.

### Less clutter, everywhere

A long usability spec from the team led to a pass across every stage:

- **Shared:** one header per stage ("Step n of 6", the course concept and "Why this step?") and a
  "Saved / Working…" status.
- **Ideas:**
  - industry filters;
  - "a star on each card keeps it for the Prototype";
  - hovering shows the product;
  - later, "different colors for different industries", with six colours fixed by an industry's
    place on the board, so filtering never changes them.
- **Prototype:** the viewer first, and a readiness line that separates novelty, design scores and
  Shark scores.
- **Sharks:** decision first, and improving an idea happens in a dialog.
- **Plan:** flattened into Plan, Supporting evidence and Downloads, with full-page diagrams.

Then, looking at the Prototype screen again: "I think can remove the print matched pair. Too much
clutter and difficult to follow." The tab went, and the obvious answer stayed in the list for
comparison. The 3D view got more room at every screen size.

### The models we actually wanted

"Currently the demo works. The live runs is not working. Models in mind should be GLM, Moonshot,
Claude." The three lanes became **Claude (circle), GLM (square) and Kimi from Moonshot (triangle)**.
GLM and Kimi run through one Hugging Face token, and the GPT code was removed. Old sessions still
load, with earlier GPT runs labelled as such.

Finally, live runs were tuned to answer quickly wherever a person is waiting. The one exception is
the 3D shape program, which builds in the background and has to be geometrically right, so it keeps
its full effort.

### A little delight

"Currently the animations on hover is amazing. When we click on each there should be a pop up.
Sparks: there should be sparks like confetti. Bucks: there should be gold coins. Parks: give me a
suggestion based on the 2 above."

Sparks bursts into confetti and stars, and Bucks into flipping gold coins. For Parks, the assistant
suggested shopping bags, price tags and parcels, like an online order arriving, to match the
shopping bag Parks holds. The bursts work from the keyboard, and they fade in place for anyone who
asks their device for less motion.

### Writing it down

- **[TRAINING_RESOURCES.md](TRAINING_RESOURCES.md)** collects everything the models are given. It
  separates the plain model from the tuned version, and says honestly that nothing is fine-tuned in
  its weights: the tuning is grounding material plus checks.
- **This file.**

### Looking back

Phase 4 taught us that the people using a tool find what is wrong faster than the people building
it. Almost every change here began as one honest sentence: "still too long", "too much clutter",
"difficult to follow". The rework loop is the clearest example: it came from noticing that we had
been iterating all along while giving the user nowhere to do the same.

---

## What changed most, and why

| Iteration | From | To | Why |
|---|---|---|---|
| **Scope** | SMEs, two paths, business models | One e-commerce owner, AI home gadgets | Too broad to finish and test; physical products can be prototyped and printed |
| **Creative method** | Named techniques (TRIZ, SCAMPER…) | A playful what-if, a persona and a forced distant analogy, measured against the obvious answer | The course's core idea is regression to the mean, so we made the average visible and measured the distance from it |
| **Judges** | Generic personas, then three Sharks on a 45-point rubric | Four Sharks grounded in 85 real decisions and 47 rules, with a Contrarian, scored out of 30 | Untrained judges were generic and did not punish the obvious answer |
| **Iteration** | Revise losing ideas once | A rework loop with versions, design scores, Shark suggestions and climbing re-judging | Iteration is a course principle, and users needed a clear place to do it |
| **Evidence** | The AI's opinion | Measured novelty, sourced cases, version history and a run log of every call | So the process can be shown, not just claimed |
| **Models** | One model, then Claude, GPT and a small open-weight model | Claude, GLM and Kimi | The small model was too weak to judge; GLM and Kimi were the team's choice |
| **Look** | Dark navy and gold, then a dark tank theme | A clean light interface, with personality only in the Sharks | Earlier looks read as a "generic AI app", and clutter hid the decisions |
| **Screens** | Long, dense pages | One main action per screen, with detail on demand | Repeated feedback: "too much clutter", "difficult to follow" |
| **Speed** | Model calls with no time limit | A 45-second Shark panel, with quick effort where people wait | Server timeouts and slow live runs |

## What we would tell ourselves on day one

- **Start narrower than feels comfortable.** Most of Phases 1 and 2 was spent removing things.
- **Decide what you will measure before deciding what you will build.** The rebuild only clicked
  once "how far is this from the obvious answer?" became a number on every card.
- **A persona needs a record, not adjectives.** The Sharks stopped sounding alike only when each one
  had real cases and rules to judge by, and code that sent generic replies back.
- **Give users the loop you use yourself.** Score, rework and judge again is how we built the app,
  and it is now how the user builds an idea.
- **Version everything you might want to compare later.** Archived prompts, kept idea versions and
  the run log let us write this file at all.

## How we worked

1. **Use it, screenshot it, say what is wrong.** Most changes in Phase 4 began as one sentence and a
   screenshot.
2. **Fix the smallest thing that answers it**, and leave the rest as it was.
3. **Check it:** the type check, lint, the test suite (now 234 tests), and the browser at desktop and
   phone widths.
4. **Commit with the reason**, so the history doubles as a design log.
5. **Keep the old versions.** Prompts are versioned (`prompts/*.vN.md`) and never edited in place.

## Honesty rules that held throughout

- **The Sharks are cartoon characters.** They are modelled on public investing records, and nothing
  they say is presented as a real person's words.
- **The plain model and the tuned version are the same models.** The difference is the material
  and checks we add, and both are documented.
- **The output is a direction to validate, not proof of a market.**
- **API keys stay on the server.** They never reach the browser, logs or exports.
