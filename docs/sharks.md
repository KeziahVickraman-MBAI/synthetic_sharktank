# The Sharks: how the personas work, and how to keep them honest

Four cartoon Sharks judge the ideas the owner kept: Parks (e-commerce and retail), Bucks (money),
Sparks (marketing, brand and people) and Snarks (the Contrarian). Each scores every idea 1 to 10 on
desirability, viability and feasibility (30 in all), says in or out, writes a verdict, asks one
tough question and suggests the one change that would raise its lowest score. Snarks also takes up
to 10 points off anything close to the obvious answer.

The scale is strict on purpose: each lens starts at 5 or 6 and each Shark's home lens is pushed to 4
or below, or 8 or above, so an ordinary idea lands near 18 of 30. Ideas climb by being reworked:
"Improve" on the Sharks screen turns the verdicts and the suggestions the person ticks into the next
version (`src/lib/tank/rework.ts`), which gets a new 3D model on Prototype and is judged again.

Judging again climbs instead of starting over (`src/lib/tank/lastRound.ts`, prompt 2.3): each Shark
starts from its own last scores for every idea it judged before. An unchanged idea keeps its scores.
For a new version the Shark sees its own suggestion and whether the version applied it; it raises the
lens the suggestion was about when the description shows the change (usually 1 to 3 points), lowers
a lens only if the change made it worse, and suggests a different next change. The sample Sharks do
the same with fixed steps (`sampleGain`: +2 up to a 6, then +1). The results show the change since the
version before ("Up 1.1 since version 3, which scored 25.8"). A round is two clicks on the Sharks screen:
"Improve this idea" (or "Improve it again"), then "Rework and judge version n", which reworks the
idea and judges it at once with the last panel's model and control; the results then lead with the
round's outcome. Checking the new 3D model on Prototype is offered but not required. On the fixture, Readback Slip goes
22.8, 24.8, 25.8, 26.9 over three rounds.

Each Shark's judging style is modelled on the public investing record of a real investor:

| Shark | Modelled on | Home lens |
|---|---|---|
| Parks | Lori Greiner | desirability |
| Bucks | Kevin O'Leary | viability |
| Sparks | Barbara Corcoran and Daymond John, blended | desirability (brand pull) |
| Snarks | Mark Cuban | feasibility, plus the generic penalty |

Nothing is fine-tuned. "Training" here means grounding: each Shark is given its record (who the
investor is, how they decide, real pitch decisions and the rules we read from them) and is told to
judge by it.

## 1. How a persona is built

There are four layers, all plain files you can read and edit.

1. **The knowledge graph**, `config/tank/shark-graph.json` (read by `src/lib/tank/sharks.ts`).
   58 nodes: each Shark, its expertise, its ways of deciding, 22 well-known deals and its pet hates,
   joined by typed edges. Every claim has a `source` URL. `personaText(id)` turns one Shark's part
   of the graph into the profile block of the prompt.
2. **The case book**, `config/tank/shark-cases.json` (read by `src/lib/tank/sharkCases.ts`, re-exported
   from `sharks.ts`). 85 real, publicly reported pitch decisions, favouring consumer tech, gadgets,
   smart-home, hardware, subscription and e-commerce: Parks 20, Bucks 20, Sparks 23 (Barbara
   Corcoran and Daymond John), Snarks 22. Each case has the product, the year or season, the
   decision (`backed`, `passed`, `offer_declined`, `lost_out`), the terms if public, the reason the
   investor gave publicly (paraphrased, never quoted), what happened later if the source says,
   tags, and the source URL. The 22 graph deals are in the book too (`graph_deal` links them).
3. **The rules**, in the same file. For each Shark, 3 to 5 rules per lens (47 in all). A rule names a
   feature of an idea, how many points it moves that lens, the rule in words, and the cases it was
   read from. For example, Parks: "Marks desirability down when it takes a paragraph to say what
   the product is, or the product confuses on first sight" (−3, from Keen Home Smart Vent). Bucks:
   "Marks viability up when the clever part could be licensed to a company that already makes the
   appliance, with a royalty coming back" (+2, from BenjiLock, ilumi, Copa di Vino, Chefee).
   Snarks: "Marks feasibility down hard when the device must be right about something that matters
   and nobody has shown how often it is wrong" (−3, from Breathometer, Pavlok, Petnostics,
   SmartPlate). The rules are this project's reading of the cases, not something the investors said.
4. **Question patterns**, also in the file: each Shark's typical tough questions, each linked to the
   cases that show it ("How often is it wrong, and how do you know?" from Breathometer and Pavlok).

### Features: how an idea is read

`src/lib/tank/ideaReading.ts` reads each idea's pitch, description, form and parts list, plus the
measured novelty index and the brief's shelf price. It finds what the device senses with (camera,
microphone, radar, weight, motion, air), what moves, cloud or on the device, a subscription or a
refill, app dependence, a safety or health claim, a model that decides on its own whether a day was
normal, battery or mains, installation, whether it can be shown working in seconds, the named buyer,
the appliance it attaches to, and a rough parts cost (`PART_COST`, deliberately rough, always shown
as "a rough count"). `RULE_FEATURES` turns these into the 31 features the rules can name
(`one_sentence_demo`, `repeat_revenue`, `cloud_camera`, `safety_claim`, `licensable_trick`,
`generic` …), each with a label and the test that sets it.

### Retrieval and the live prompt

On a live run (`src/lib/tank/panelServer.ts`), each Shark's prompt gets a **"Your record"** block from
`recordText(sharkId, readings)`:

- all of the Shark's rules, by lens, with their points and the cases behind each;
- the 5 cases from its own book most like the ideas being judged (`relevantCases`): 2 points for
  each tag shared with an idea's tags, 3 for each rule that cites the case and fires on an idea, and
  up to 3 for shared words; summed over the ideas;
- its usual tough questions.

The prompt is `prompts/tank_shark.v2.3.md` (2.0 to 2.2 are kept unchanged; 2.2 adds the suggestion,
2.3 the last round; first-time scoring is the same in all three). It puts the record directly
before the judging steps: apply the rules, be decisive on the home lens, cite at most one case per
verdict and only when it truly applies, write two sentences of at least 15 words, end the question
with a question mark, and speak only as the cartoon. It ends with one worked example per Shark on a
fictional product ("Fridge Whisper"), marked as an example.

### Checks on every reply

`checkSharkReply` (`src/lib/tank/panel.ts`) sends a reply back once, with the reason, when:

- an option is missing, repeated or out of range, or a score is not a whole number from 1 to 10;
- a verdict is under two sentences or 15 words ("accept" is rejected);
- a question does not end with a question mark;
- a suggestion is under 6 words (it must name one concrete change: a part, price, material or
  feature to add, cut or swap);
- the Contrarian gives a penalty of 0 to an option whose measured novelty index is 35 or below (the
  feedback tells it the index).

If the second answer also fails, that one Shark falls back to its sample verdict (built from the same record), the rest of the panel stays live, and the Sharks screen names the Shark whose verdict is a sample (`panel.sample_sharks`).

## 2. Sample mode (no model connected)

`src/lib/tank/demo/panel.ts` writes the sample verdicts from the same case book and rules, so the
sample panel shows how the real one is meant to behave.

1. Each idea is read with `readIdea` (above).
2. For each Shark, every rule whose feature the idea has moves its lens from the Shark's starting
   point (`START`); the home lens is then pushed off the middle (`decisive`). Snarks' penalty comes
   from the measured novelty index (`demoPenalty`: 0 above about 70, 9 for a typical baseline idea).
3. In or out is decided from the home lens (Snarks: no penalty to speak of, feasibility 6 or more).
4. Each lens's reason is the strongest rule that fired there, said about this idea.
5. The verdict cites one case from the Shark's own book behind a rule that points the way it decided
   ("In the record I am modelled on, BenjiLock was backed because the clever part could be licensed
   to an existing maker, and Doc Slip has that too."). For one idea, no two Sharks cite the same
   product.
6. The tough question is the Shark's question pattern closest to the rules that fired.
7. The suggestion fixes the rule that cost the Shark's lowest lens the most (`suggestionFor`: a
   monthly fee becomes "drop the monthly fee", a camera with a cloud becomes a simpler sensor); with
   no such rule, the lens's own fix.

On the fixture session (`POST /api/tank/session {"fixture": true}` then
`POST /api/tank/panel {"id": …, "action": "run", "force": true, "judge": "sample"}`), the panel ranks
Readback Slip first (21.6 / 30, three Sharks in), Doc Slip second (20.9) and Holdfast Chime third
(18.1). Snarks is out on both pucks because speech recognition in a real home is not yet proven;
Bucks is in on both because the paper rolls are bought again. The AI Assistant Speaker control comes
last (6.1) after Snarks takes 10 points off. The three call-outs (most novel, most practical, most
integrated) depend on the novelty measurement; when two ideas tie, the call-out goes to one that has
none yet, so the three say different things whenever the scores allow it.

## 3. Adding cases

The owner can add cases, for example from their own reading of the investors' public critiques.

**Format**: one row per case, as CSV (header row) or a JSON array. See
`config/tank/shark-cases.example.csv`.

| Column | Needed | What goes in it |
|---|---|---|
| `shark` | yes | `parks`, `bucks`, `sparks` or `snarks` |
| `investor` | for Sparks | The real investor whose decision it was. Defaults to the one the Shark is modelled on. For Sparks, say Barbara Corcoran or Daymond John. |
| `product` | yes | Short product or company name |
| `what` | no | One sentence: what the product is |
| `year` | yes | A year or a season, as the source gives it |
| `decision` | yes | `backed`, `passed`, `offer_declined` (offered, founders said no) or `lost_out` (offered, founders took another Shark's deal) |
| `terms` | no | The terms if public: "$200,000 for 20%" |
| `reason` | yes | The reason the investor gave publicly, in your own words. No long quotes. |
| `outcome` | no | What happened later, if the source says |
| `tags` | yes | Separated by `;`. Use the list in `CASE_TAGS` (`src/lib/tank/sharkCases.ts`) |
| `source` | yes | The https link to a page you read that supports the decision and the reason |
| `also_source` | no | A second link |

**Import**:

```
node scripts/import-shark-cases.mjs my-cases.csv --dry-run   # see what would be added
node scripts/import-shark-cases.mjs my-cases.csv             # add them
npm test                                                     # check the book is still valid
```

Rows with no source URL are refused, as are rows with an unknown Shark, decision or tag, or a reason
that quotes at length. A case the Shark already has is skipped unless you pass `--replace`.
New cases are used by retrieval straight away. To make one count in sample mode, add its id to the
`cases` of a rule it supports (or write a new rule; every rule must link to at least one case).

## 4. Running a live panel

Put the keys in `.env.local` (copy `.env.local.example`; never commit it) and restart the server:

| Model | Setting |
|---|---|
| Claude | `ANTHROPIC_API_KEY` (and optionally `ANTHROPIC_MODEL`), or `CLAUDE_LANE=cli` to use the Claude sign-in on this machine |
| GLM (Z.ai) | `HF_TOKEN` for the Hugging Face router; model id `HF_MODEL_GLM`. The Sharks run at temperature 0.3, each Shark's persona in one system message |
| Kimi (Moonshot) | the same `HF_TOKEN`; model id `HF_MODEL_KIMI`. Same temperature and single system message |

On the Sharks screen, the model picker (`src/components/tank/sharks/JudgePicker.tsx`) chooses who
writes the verdicts: sample verdicts (no model), Claude, GLM or Kimi. Lanes that
are not connected are shown but cannot be picked. The API takes the same choice:
`POST /api/tank/panel {"id": …, "action": "run", "force": true, "judge": "claude"}` (judge is
`sample`, `claude`, `glm` or `kimi`; the retired `gpt` and `open` are refused with a message).

**Claude is the tested judge for the Sharks.** The personas held best on Claude (and on GPT, a lane
since dropped). The note below is from the earlier local 8B open-weight lane (since replaced by the
GLM and Kimi lanes through Hugging Face, which have not yet been measured on the panel): an 8B open-weight model gave generic verdicts. In a live run of `llama3.1:8b` on the fixture session (session
`tank_20261208_1a2a33`, run `panel_20261208_919b0c`, prompt `tank_shark` 2.0, about 50 seconds per
Shark):
- the voices were interchangeable ("offers a robust and reliable solution");
- no Shark used its rules or its record;
- Snarks' verdict was the single word "accept";
- Snarks gave the baseline control (novelty index about 20) no penalty, so the control scored
  21.3 / 30, level with the real ideas;
- the scores bunched at 7 to 9.

Version 2.1 of the prompt and the stricter checks above are the response. The checks now send such
a reply back once; a reply that fails again is replaced by that Shark's sample verdict, and the
screen says which Shark it was. Treat the
GLM and Kimi lanes as options to test against Claude, not as the default judge.

## 5. Checking that the personas hold

After any change to the case book, the rules or the prompt, run a panel (sample, then a live model)
and check:

- [ ] **The Sharks disagree.** At least one kept idea has Sharks both in and out, and the Disagreements
      section shows splits of 3 or more points. Four identical score lines mean the personas collapsed.
- [ ] **Each verdict follows its own rules.** Open the Shark's record under its verdict: the lens
      reasons should match rules that apply to the idea (Bucks on repeat purchases and margin, Parks on
      the one-sentence demonstration, Sparks on the buyer and trust, Snarks on proof and on being
      generic). A cited case should be one from that Shark's own book, about the same feature.
- [ ] **The control is punished.** Snarks takes 6 or more points off the baseline control and says what
      it resembles; the control ranks last or near it.
- [ ] **Nobody speaks as the real person.** No verdict says "I am Lori", "as Kevin I…", "Mark said",
      or puts words in quotation marks as theirs. Cases are introduced as "the record I am modelled
      on". The tests check the sample verdicts for this (`tests/tank-panel.cjs`); read live ones yourself.
- [ ] **Verdicts are specific.** Two sentences or more, about this idea's parts, price, sensors or
      buyer. "Robust and reliable" is a failure.

`npm test` covers the case book (every case sourced, every rule linked to a case), retrieval, the
reply checks, the import script and the sample panel's behaviour.

## 6. Honesty rules

- The Sharks are cartoon characters with their own names and pictures. No photos or likenesses of
  real people.
- Wherever a persona appears, show "Judging style modelled on the public investing record of <name>"
  (`modelledOnLine`) and the disclaimer (`SHARK_DISCLAIMER`): "A simulation for a class project. Not
  affiliated with or endorsed by the people named; nothing here is a real statement by them."
- A generated verdict is never presented as something the real person said. Cases are paraphrased
  from published pages, with the link; nothing is quoted or invented. Where a source gave no reason,
  the case was left out.
- The rules and the "reading" of each deal are this project's own interpretation.
- Only material about how the investors judge products is included: nothing personal or
  reputational beyond that.
