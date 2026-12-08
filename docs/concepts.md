# How the prototype works (plain language)

For teammates who did not write the code. Current scope: the v3 revision brief.

## One job
Help a small e-commerce seller come up with a **new physical product** for their store. Our demo
seller sells AI-powered consumer gadgets (voice transcribers and pet companions are examples of that
space, not products we picked).

## Two functions, three human gates
The app follows the process-flow PDF: **Ideate** (Function 1) then **Evaluate** (Function 2).
- **Ideate (Discover, Define, Develop):** six questions → **Gate 1** (confirm or edit the problem statement) → three
  product proposals → **Gate 2** (keep, edit, discard or regenerate cards; choose 1–3 for the panel).
- **Evaluate (Deliver: Shark review, then Refine & test):** three Sharks judge the ideas → **Gate 3** (accept the recommendation or
  override it and say why) → final recommendation.

The gates are where the human stays in charge. Everything decided at a gate is logged, which gives us
evidence on how much people edit, discard or override the AI (and whether they simply accept it).

## Ideation methods
Each of the three ideas must use a different creative method, named on the card:
**TRIZ** (an inventive principle), **SCAMPER** (substitute, combine, adapt...), **Analogy** (borrow from an
unrelated domain), or **Random word** (force a connection with a random word).

## The Shark Panel and the DVF rubric
Three fixed Sharks: **Parks** (Marketplace), **Bucks** (Finance) and **Sparks** (Customer). Each scores every idea 1–5 on nine criteria:

- **Desirability:** D1 clear customer pain · D2 differentiation from existing listings · D3 fit with current customers
- **Viability:** V1 margin potential · V2 repeat purchase / bundling · V3 shipping & returns risk (higher = lower risk)
- **Feasibility:** F1 sourceable via current supplier setup · F2 regulatory/safety complexity (higher = simpler) · F3 time to first batch

D, V and F are each the Sharks' average for that group (out of 15); the total is out of 45. The highest
total is recommended (ties go to higher Desirability). The rubric is a placeholder; anchors for 1, 3 and 5
are in `config/rubric.ts` and show on hover in the app.

**Blind judging:** the Sharks see only the idea's content, never who produced it (AI, operator or
participant), and never the ideation method. That is what lets us compare the three test conditions.

## Test conditions
Every session is labelled **Human-only**, **ChatGPT** or **Our tool**. Human-only and ChatGPT ideas are
entered on **Score an idea** and judged by the same panel, rubric and seller context (use the demo case).

## Wizard of Oz
Before (or without) the AI, a teammate can play the AI from a hidden operator screen. The participant
sees "Generating…" until the operator submits, and the result looks exactly like AI output. At the end,
a debrief note tells participants that a person produced some outputs. Sessions record exactly which
outputs came from the operator and which from the AI.
