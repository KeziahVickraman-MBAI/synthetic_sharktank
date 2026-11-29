# Build spec: Synthetic Shark Tank, an AI ideation platform for Singapore SMEs

## Your role and how to work
You are helping an MBAI group (course: Creative Idea Generation with AI) vibe-code a
working prototype. The grade rewards the quality of the ideation and evaluation
process and our documented iterations, NOT technical sophistication. Keep the code
simple and readable.

Before writing any code:
1. Read this entire spec.
2. Propose a file structure and a phased build plan.
3. List any questions or ambiguities.
4. Wait for my go-ahead, then build Phase 1 only.

## What the platform does (one paragraph)
Singapore SME owners and aspiring founders answer an adaptive sequence of questions
about their situation. The platform pulls real market context via web search,
generates business model ideas from conventional to unconventional, and lets users
add their own ideas. All ideas then compete in a tournament judged by a panel of AI
personas. Losing ideas come back with the judges' critiques and are revised, not
deleted. The top ideas are developed into partial prototypes. Every step is logged
so the team can document and analyse its process.

## Users: two paths
The platform opens by asking: "Do you run a business, or are you starting one?"

Path A: Existing SME, e-commerce hardware seller
- Goal: grow or reinvent an existing business.
- Intake topics: what they sell, sales channels (Shopee, Lazada, own site, B2B),
  customer types, price points and margins, suppliers, biggest current pain,
  existing assets (inventory, customer list, reviews, warehouse, supplier
  relationships), ambition, budget and risk appetite.

Path B: Aspiring founder, cybersecurity professional starting an AI business
- Goal: find a viable business built on their skills.
- Intake topics: skills and experience (described in general terms only), problems
  they have seen up close, who they could sell to, time commitment (side project vs
  full-time), savings runway, solo or with co-founders, comfort with sales, risk
  appetite.
- Show a visible note: "Describe your experience in general terms. Do not enter
  confidential or classified information from your work."

Both paths also ask: "Do you already have an idea you want to develop?" If yes, the
user's idea enters the pool alongside AI ideas.

## Stages

### Stage 1: Intake (interactive questioning)
- One question at a time, conversational, with adaptive follow-ups based on answers.
- Use buttons or dropdowns where answers are categorical, free text otherwise.
- Maximum about 10 questions. Allow "skip".
- End with an editable Intake Summary the user confirms before moving on.

### Stage 2: Context pull (web search)
Use the Anthropic API's server-side web search tool to build a Context Brief:
- Market snapshot for the relevant Singapore industry.
- 3 to 5 named competitors or incumbents, with what they do and how they make money.
- 2 to 3 customer personas grounded in the search results.
- Relevant Singapore support schemes and regulations (for example Enterprise
  Singapore grants, PDPA, Cyber Security Agency programmes), only if found.

EVERY claim must carry an evidence tag:
- RETRIEVED (with source URL)
- ASSUMED (the model's reasoning, no source)
- UNCERTAIN (conflicting or thin evidence)

Show tags as text labels plus colour, never colour alone. The user can edit the brief.

### Stage 3: Idea generation, "Business Model Mutation"
This is our modified ideation technique. Do not just ask the model for a list.
1. Describe a baseline business model in building blocks: customer, value
   proposition, channel, revenue model, key resources, partners, cost structure.
   (Path A: the user's current business. Path B: the most obvious business for
   their skills.)
2. Apply mutation operators to one or more blocks:
   - SEGMENT: split the offer or customer base into a narrower, sharper slice.
   - INVERT WHO PAYS: change the paying party (for example employer, platform,
     supplier pays instead of end user).
   - DISTANT ANALOGY: borrow a model from an unrelated industry.
   - BUNDLE / UNBUNDLE: combine with or strip out products and services.
   - BLESSING IN DISGUISE: turn a weakness or constraint into the selling point.
   - SERVITISE: turn a product into a subscription or service.
   - SHIFT CUSTOMER: move B2C to B2B or the reverse.
3. Label every idea with a distance level:
   - NEAR (combinational: recombines existing elements)
   - STRETCH (exploratory: changes rules within the industry)
   - FAR (transformational: redefines what the business is)
4. Default output: 8 ideas, 3 NEAR, 3 STRETCH, 2 FAR, plus any user ideas.

Each idea card shows: name, one-line pitch, target customer, value proposition, how
it makes money, why now, operator(s) used, distance level, core_twist (the single
novel element that makes it original), and the riskiest assumption to test.

Card actions: edit, delete, star, "push further" (more unconventional), "make more
practical", and "add my own idea" (a form with the same fields, partly optional).

### Stage 4: The Synthetic Shark Tank (tournament)
Judges are defined in an editable config file. Each judge has a name, persona
description, Six Thinking Hats role, what they care about, and scoring rubric.

Core panel:
- Skeptical CFO (white and black hat): unit economics, cash flow, payback.
- Customer persona (red hat): would I actually want and pay for this? Use a persona
  from the Context Brief.
- Regulator (black hat): legal, compliance and liability risks in Singapore.
- Copycat competitor (black hat): how easily could I copy this? What is the moat?
- Operations manager (white hat): can a small team actually deliver this?
- Originality judge (green hat): how novel is this relative to what already exists?

Industry judges added by path:
- Path A: marketplace rival undercutting on price; key supplier.
- Path B: SME owner who knows they need security but cannot afford much; AI skeptic
  asking "why wouldn't customers just use ChatGPT?"

Every judge, for every evaluation, must return:
- Scores 1 to 10 on desirability, feasibility, viability, originality.
- Verdict and top concern.
- A concrete fix or path forward, never just rejection. Ideas outside the user's
  current capabilities must get a BUILD / PARTNER / ADAPT suggestion.
- Evidence-tagged claims (same tags as Stage 2).

Mechanics:
- Elo rating, everyone starts at 1000, K = 32.
- Swiss-style pairing, 3 rounds by default (configurable), so we avoid a full
  round-robin and keep API costs down.
- In each head-to-head matchup, each judge picks a winner with a two-sentence reason.
  Default: one API call per judge (independent views). Config toggle "fast mode":
  one call simulating the whole panel. Log which mode was used.
- Majority of judge votes decides the matchup. Record every individual vote.
- BLIND JUDGING: judges never see whether an idea came from the AI, the baseline or a
  human. Store the source internally only.
- UI: leaderboard with Elo scores, matchup history, and judge vote chips that expand
  to show reasoning.

### Stage 5: Revision loop
- Losing and low-ranked ideas get a Critique Bundle: the top 2 or 3 critiques
  across judges.
- The revision prompt must address those critiques while PRESERVING the idea's
  core_twist. Originality must not be sacrificed for feasibility.
- The revised idea becomes v2, linked to its parent, with a visible before/after diff.
- Revised ideas re-enter the tournament for another round.
- Ideas are never deleted by the system.

### Stage 6: Partial prototype (top 1 or 2 ideas, chosen by the user)
Generate:
- User journey: step-by-step experience from discovery to repeat use.
- MVP feature list: must-have vs later.
- Simple service blueprint: what the customer sees vs what happens behind the scenes.
- Landing page copy: headline, three benefits, call to action.
- 30-day pilot plan: what to test, with whom, and the success metric.
- Rough cost estimate in SGD, every figure tagged ASSUMED unless retrieved.
- Capability gap plan: BUILD / PARTNER / ADAPT for each gap.

### Stage 7: Summary and export
One-page session summary plus export (see logging below).

## Research features (essential for our report)

1. Baseline mode: using the same Intake Summary, run a single plain prompt such as
   "Give me business ideas for [summary]". Store the results tagged
   source = baseline. Option to enter them into the tournament.
2. Blind human rating screen: shows ideas shuffled with no source labels. A human
   rates each 1 to 10 on the same four criteria and can do pairwise picks.
3. Comparison dashboard:
   - Human ranking vs AI judge ranking (show Spearman rank correlation).
   - Win rate and average Elo by source: platform AI, baseline AI, human.
   - Average originality score by distance level (NEAR / STRETCH / FAR).
   - Which judges agree or disagree most with the human rater.
4. Prompt versioning: every prompt lives in its own markdown file in /prompts with a
   version header (for example "intake_pathA v1.2"). Every run records which prompt
   versions were used. The UI shows active versions in a small footer.
5. Run log: every LLM call records timestamp, stage, prompt version, inputs, output
   and token counts.
6. Export: a session as JSON (full data) and as a readable Markdown report (intake,
   context brief, ideas, tournament results, revisions, prototype, prompt versions).

## Tech stack and constraints
- Next.js (App Router), TypeScript, Tailwind.
- Anthropic Messages API called ONLY from server-side API routes. API key in
  .env.local, never exposed to the browser. Model name set via env var
  ANTHROPIC_MODEL. Check current Anthropic docs for the latest model name and the
  correct web search tool definition.
- Ask the model for JSON output; validate with zod; retry once on parse failure;
  show a friendly error otherwise.
- Persist sessions as JSON files in a local /data folder. No database.
- Clear loading states for long steps, especially the tournament (show progress,
  for example "Round 2 of 3, matchup 3 of 4").
- Clean, simple UI with a step indicator across the stages.

## Out of scope
Authentication, payments, deployment, a database, mobile polish.

## Build phases

Phase 1: Path selection, adaptive intake for both paths, Business Model Mutation
generation, idea cards with all actions, human idea entry, prompt files with
versioning, run log.
Acceptance: I can complete both paths end to end and see 8 labelled idea cards plus
my own idea, and every LLM call appears in the log with its prompt version.

Phase 2: Context pull with web search and evidence tags, tournament with blind
judging and Elo, revision loop with core_twist preservation and diffs.
Acceptance: a full tournament runs, judge votes and reasoning are visible, and
losing ideas return as linked v2 revisions.

Phase 3: Prototype stage, baseline mode, blind human rating, comparison dashboard,
JSON and Markdown export.
Acceptance: I can run baseline vs platform on the same intake, rate ideas blind,
see the comparison dashboard, and export a complete session report.
