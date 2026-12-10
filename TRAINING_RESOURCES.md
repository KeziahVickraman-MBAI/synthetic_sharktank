# Training resources

Everything the Synthetic Shark Tank feeds its models, in one place. It separates the **normal LLM**
(the model as it comes, asked plainly) from the **tuned version** (the same model given our reference
material, frameworks, case books, rules and checks).

> **What "tuned" means here.** No model weights are changed. Claude, GLM and Kimi are used as they
> come, through their APIs. The tuning is *grounding*: the material below is put into each prompt,
> and every reply is checked against rules and sent back if it fails. This works like a light
> fine-tune, but you can read it, edit it and trace it to a source. It also works on any of the three
> models without retraining.

## At a glance

| | Normal LLM | Tuned version |
|---|---|---|
| **Ideas (stage 3)** | The plain brief plus "suggest one AI product idea". Gives the obvious answer every model agrees on. | The YouTube and gadget-list reference set, a what-if, a persona and a forced distant analogy, then an 8-point product test. |
| **Sharks (stage 5)** | "Judge this idea." Gives generic praise ("robust and reliable"), bunched scores and no disagreement. | Four personas built from 58 sourced graph entries, 85 real pitch decisions, 47 judging rules and 21 question patterns, scored on the design thinking lenses, with reply checks. |
| **Design scores (stage 4)** | No scoring. | The six design dimensions from the course slide, each scored with evidence from the 3D model. |
| **Plan (stage 6)** | A free-text plan. | Eight weeks in four phases with pass or fail gates, and a Business Model Canvas. |
| **Where it lives** | `prompts/tank_area_obvious.v1.1.md`, `prompts/tank_baseline.v1.1.md` | `docs/reference-products.md`, `config/tank/*`, `prompts/tank_area_ideas.v1.2.md`, `prompts/tank_shark.v2.3.md`, `prompts/tank_design_review.v1.0.md` |

---

## Part 1. The normal LLM

### The models

| Lane | Model | How it is called |
|---|---|---|
| Claude (circle, C) | Anthropic Claude (`ANTHROPIC_MODEL`) | Anthropic API, `ANTHROPIC_API_KEY` |
| GLM (square, Z) | Z.ai GLM (`HF_MODEL_GLM`, default `zai-org/GLM-5.3`) | Hugging Face router, `HF_TOKEN` |
| Kimi (triangle, K) | Moonshot Kimi (`HF_MODEL_KIMI`, default `moonshotai/Kimi-K3`) | Hugging Face router, the same `HF_TOKEN` |

All three get the same brief and the same prompts, so differences come from the models.

### What the normal LLM is asked

The control prompt (`prompts/tank_area_obvious.v1.1.md`) is plain on purpose. It has no what-if, no
persona, no analogy and no push to be creative:

```
You are a product design assistant. Reply with one JSON object and nothing else.

Suggest 1 new AI-native hardware product idea for the home for this brief, of this kind: {{industry}}
{{brief}}
```

The app shows its answer in grey as **"What any AI suggests"**, the obvious answer. It is the
yardstick: novelty (0 to 100) is how far an idea sits from the centre of these obvious answers.

### What the normal LLM does

- **Ideas regress to the mean.** Asked for an AI device that remembers what the family said, three
  different models give three voice recorders. A better prompt alone does not fix this.
- **Untrained judges are generic.** A live panel on an 8B open-weight model (`llama3.1:8b`, session
  `tank_20261208_1a2a33`, run `panel_20261208_919b0c`) gave these results:
  - the four voices were interchangeable ("offers a robust and reliable solution");
  - no Shark used its rules or its record;
  - one verdict was the single word "accept";
  - the Contrarian gave the obvious answer (novelty about 20) no penalty, so it scored 21.3 of 30,
    level with the real ideas;
  - scores bunched at 7 to 9.

Everything in Part 2 is there to correct these two failures.

---

## Part 2. The tuned version

### 2.1 Idea knowledge base: the YouTube and gadget-list reference set

**File:** `docs/reference-products.md`. **Used by:** `prompts/tank_area_ideas.v1.2.md` (the target is "a
real, buyable AI gadget in the style of the reference set"), and the sample ideas and 3D looks
(`src/lib/tank/demo/example.ts`, `src/lib/tank/demo/products.ts`).

**Sources fed in:**

| Source | Kind |
|---|---|
| "15 Crazy AI Devices You Can Buy Right Now" | YouTube roundup, summarised by the team |
| "20 AI Gadgets You Can Actually Buy in 2026" | YouTube roundup, summarised by the team |
| awesome-ai-gadgets (tysoncung) | Curated GitHub list |
| Gadgetflow AI collection | Product catalogue |
| Forbes wearables article | Not read yet (blocked, 403) |
| Robocraze collection | Not read yet (rate limited) |

**The pattern taken from every entry** (this is what the model is taught to copy):

1. **One job, said in one line.** "Records meetings and turns them into searchable notes." Never "a smart assistant".
2. **A familiar form factor:** pendant, clip, ring, puck, pen, lamp, dock, pod, mask, dial, glasses, cone or mouse.
3. **A named sensor or signal** the AI works from: radar, thermal, microphone, camera, weight, touch, motion or vein scan.
4. **A twist in what it does or who it is for**, not in how odd it looks.
5. **A price and a shelf.** A shopper can say what it costs and what it sits next to.

**The reference set, by group:**

| Group | Products |
|---|---|
| Capture and memory | Plaud NotePin, Rewind / Limitless Pendant, NeoSapien Neo 1, SwitchBot MindClip, Commolytic Note Pro, DockOrb A1, Looki L1, BOYA Notra, Pebble Index O1 |
| Companions and desk characters | Casio Moflin, Loona, KAMOMO, Razer AVA Mini, Dipal D1, Elecrow AI Panda, Mokuku, AIPAL Dock, Friend |
| Home sensing | Sleepal AI Lamp, HHOLOVE YUNO, Camerahub G350, SwitchBot Lock Vision Pro, Einsen automated iron, Veebac DeskPal, Samsung Frame Pro |
| Language, reading, writing | Timekettle W4 Pro, ili / Pocketalk / Vasco, NEWYES AI Pen, DuRoBo Krono, iFLYTEK AINOTE 2, Cuneflow, MemoMind One |
| Focus, health, body | MIRA Dial, Therabody SleepMask, RingConn / Circular / Oura, Smart Hip Guardian, Hypershell X Pro S, Drilllight E-Cones, Luna Band |
| Odd but real | OIKKEI AI Voice Mouse, Godox C100, Tacit, Intricuit Magic Screen, DIVOOM MiniToo, Insta360 Luna Ultra, Amazfit V1tal, Lenovo Project Maxwell |

**What a good idea is not:** a borrowed mechanism (a sundial, a bell) sitting on a plain device; a
gadget whose name needs explaining; "a smart X" where the AI does nothing a timer could not; a long
list of features.

**How it reaches the model.** The ideas prompt opens with ten of these products as worked examples
(Plaud NotePin, Sleepal AI Lamp, DockOrb A1, HHOLOVE YUNO, MIRA Dial, Casio Moflin, Smart Hip
Guardian, NEWYES AI Pen, Camerahub G350, Mokuku). It then makes the model list the 3 to 5 obvious
products first and forbids them. Every idea must pass an **8-point product test**:

1. One job: the pitch says what it does in one plain sentence.
2. Familiar form: a shopper can picture it.
3. The AI is the point: take the AI away and it stops working.
4. A named signal: it names the sensor or signal the AI works from.
5. A real rival: it names the existing product it sits next to, and what it does better.
6. A price: a plausible retail price.
7. A buyer: who in the household wants it, and why now.
8. Not a curiosity: it needs no explaining and is not a mechanism for its own sake.

### 2.2 Creativity frameworks that push ideas away from the average

| Framework | Where in the app | Material | File |
|---|---|---|---|
| **Problem framing** | Stage 1, Brief | Five questions become one structured brief, so every model answers the same problem | `config/tank/questions.ts` |
| **Provocation (what-if cards)** | Stage 2, Explore | 51 card templates in four kinds: change the goal (12), ignore a usual constraint (14), an absurd environment (12), borrow from an unrelated field (13). A hand is one of each, filled with the brief's own words | `config/tank/rulebreak-cards.ts` |
| **Wild-card personas** | Stage 2, Explore | 39 characters from six realms (history, fiction, craft, sport, science, nature), for example "A lighthouse keeper in 1890", "A Star Trek engineer", "A Formula One pit mechanic", "A giant Pacific octopus". Kinds of people, never real individuals | `config/tank/personas.ts` |
| **Forced analogy** (after Boden's transformational creativity) | Stage 3, Ideas | 54 distant domains, each with one working principle: railway signalling, tide pools, beekeeping, origami, mycelium networks, sundials, canal locks, termite mounds, clock escapements, astrolabes, diving bells and more. The server picks the domain, not the model. The rule is to borrow the logic, not the look | `config/tank/analogy-domains.ts` |
| **Random twists (mutate)** | Stage 3, Ideas | 34 literal constraints: "It must work upside down", "A dog must be able to operate it", "It must post through a letterbox", "Remove its most important part" | `config/tank/twists.ts` |
| **Regression to the mean**, measured | Stage 3, Ideas | The obvious answer per industry; the novelty index (0 to 100) is the distance from their centre | `src/lib/tank/ideaBoard.ts` |
| **Prototyping and iteration** | Stage 4, Prototype | A printable 3D model, design scores and a rework loop that makes version 2, 3 and so on | `src/lib/tank/rework.ts` |
| **Double Diamond** (Design Council) | Whole journey | Discover and define (Brief), Develop (Explore, Ideas), Deliver (Prototype, Sharks, Plan) | `src/app/(tank)/page.tsx` |

### 2.3 How the Sharks are trained

**Files:** `config/tank/sharks.ts` (roster), `config/tank/shark-graph.json` (knowledge graph),
`config/tank/shark-cases.json` (case book, rules, questions), `config/tank/frameworks.ts` (lenses),
`prompts/tank_shark.v2.3.md` (prompt). The full write-up is in `docs/sharks.md`.

#### The four layers

1. **Knowledge graph:** 58 nodes (4 Sharks, 12 areas of expertise, 8 ways of deciding, 22 well-known
   deals, 12 pet hates), joined by 91 typed edges. Every claim has a source URL; it was researched on
   9 December 2026.
2. **Case book:** 85 real, publicly reported Shark Tank (US) pitch decisions, favouring consumer tech,
   gadgets, smart home, hardware, subscriptions and e-commerce. Each case gives the decision, the
   terms if public, the reason given publicly (paraphrased, never quoted), the outcome and the source.
3. **Rules:** 47 judging rules, 3 to 5 per lens per Shark. Each names a feature of an idea, how many
   points it moves a lens, and the cases it was read from. The rules are this project's reading of the
   cases, not something the investors said.
4. **Question patterns:** 21 typical tough questions, each linked to the cases that show it.

#### The scoring framework: design thinking's three lenses

*Source: Tim Brown, Change by Design (2009).* Each lens is scored 1 to 10, so the total is out of 30.

| Lens | Question | 1–2 | 5 | 9–10 |
|---|---|---|---|---|
| **Desirability** | Would the household want it, understand it at once, keep using it and tell someone? | They would not notice if it did not exist | It answers the problem, but they would not miss it | Understood in one sentence, wanted on sight, shown to someone |
| **Viability** | Can it be a business that lasts: cost, price, support, payback? | The costs cannot fit under the brief's price, or it is undercut at launch | The money works if one assumption holds | Clear margin, cheap to ship and support, hard to undercut |
| **Feasibility** | Can it be built now with parts a small seller can buy, and does it really work in a real home? | It cannot do what it claims with today's parts | Buildable, with one or two open questions | Known parts doing a job they already do well |

#### How the tuning is applied on a live run

- **Strict scale.** Each lens starts at 5 or 6. Each Shark must be decisive on its home lens (4 or
  below, or 8 or above), so an ordinary idea lands near 18 of 30.
- **Reading the idea.** `src/lib/tank/ideaReading.ts` turns the pitch, parts and novelty index into
  31 features the rules can name (`one_sentence_demo`, `repeat_revenue`, `cloud_camera`,
  `safety_claim`, `licensable_trick`, `generic` and others).
- **Retrieval.** Each Shark's prompt gets a "Your record" block: all its rules, the 5 cases from its own
  book most like the ideas being judged, and its usual questions.
- **The Contrarian penalty.** Snarks takes up to 10 points off anything close to the obvious answer,
  using the measured novelty index.
- **Judging again climbs.** Each Shark starts from its own last scores. It raises a lens only when the
  new version shows its suggested change.
- **Reply checks** (`checkSharkReply`). A reply is sent back once, with the reason, if:
  - a score is not a whole number from 1 to 10;
  - a verdict is under two sentences or 15 words;
  - the question has no question mark;
  - the suggestion is under 6 words;
  - the Contrarian gives no penalty to an idea with novelty 35 or below.

  If it fails again, that Shark falls back to its sample verdict and the screen says so.
- **Honesty rules.** The Sharks are cartoons. Each shows "Judging style modelled on the public
  investing record of …" and a disclaimer. Nothing is presented as the real person's words.

#### Prompt versions

| Version | Change |
|---|---|
| `tank_shark` 1.0 | First personas |
| 1.1 | Home lenses and pet hates move the score |
| 2.0 | Three lenses only; personas modelled on sourced public records; speak only as the cartoon |
| 2.1 | Adds "Your record" (rules per lens tied to real cases, plus the most similar cases) and one worked example per Shark, after the generic 8B results; verdict and question checks in code |
| 2.2 | Each Shark suggests one concrete change, which feeds the rework loop |
| 2.3 | Judging again climbs from the Shark's own last scores |

#### Each Shark's record

##### Parks: E-commerce and retail Shark (modelled on Lori Greiner)

**Voice:** Quick, warm and practical. Describes the product back in one sentence, then asks who buys it, where, and whether they would hand it back after a week.

**Expertise**

- Inventing and patenting household products. ([en.wikipedia.org](https://en.wikipedia.org/wiki/Lori_Greiner))
- Selling on television and in big stores. ([en.wikipedia.org](https://en.wikipedia.org/wiki/Lori_Greiner))
- Simple products for every household. ([cnbc.com](https://www.cnbc.com/2019/10/14/best-selling-shark-tank-products.html))

**How it decides**

- Hero or zero: Four questions she has published for testing a product idea: what is it (in one or two sentences), will people like it (ask strangers, not friends and family), does it solve a problem, and is it something people need and want, to the point they would not want to be without it. ([entrepreneur.com](https://www.entrepreneur.com/starting-a-business/lori-greiners-4-questions-to-know-whether-your-idea-is-a/278327))
- Show it, then shelve it: Scrub Daddy went on QVC the day after its episode aired and sold 42,000 sponges in under seven minutes. The pattern in her record is a product shown working, then put on a shelf. ([en.wikipedia.org](https://en.wikipedia.org/wiki/Scrub_Daddy))

**Pet hates**

- Takes a paragraph to explain. ([entrepreneur.com](https://www.entrepreneur.com/starting-a-business/lori-greiners-4-questions-to-know-whether-your-idea-is-a/278327))
- Saves nobody any time or work. ([entrepreneur.com](https://www.entrepreneur.com/starting-a-business/lori-greiners-4-questions-to-know-whether-your-idea-is-a/278327))
- Only friends and family have been asked. ([entrepreneur.com](https://www.entrepreneur.com/starting-a-business/lori-greiners-4-questions-to-know-whether-your-idea-is-a/278327))

**Judging rules (13)**

| Lens | Points | Rule | Read from |
|---|---|---|---|
| desirability | +2 | Marks desirability up when the product can be shown doing its job in one sentence and a few seconds, the way a TV-shopping demonstration works. | Scrub Daddy, Frywall, FlexScreen, PhoneSoap |
| desirability | -3 | Marks desirability down when it takes a paragraph to say what the product is, or the product confuses on first sight. | Keen Home Smart Vent |
| desirability | +1 | Marks desirability up when it takes away a problem a household meets every day: a better mousetrap. | Squatty Potty, Peoples Designs scooping bowl, Scrub Daddy |
| desirability | -1 | Marks desirability down when the technology stands in for a conversation people should be having with each other. | LoveSync |
| desirability | -3 | Marks desirability down when a shopper cannot tell it from what is already on the shelf: hero or zero. | Postcard On The Run |
| viability | -2 | Marks viability down when the shelf price is beyond what most shoppers will pay on impulse. | GeoOrbital, LoveSync |
| viability | -2 | Marks viability down when the buyer needs tools, an installer or a stranger in the home before it works. | Toor |
| viability | +2 | Marks viability up when it fits a small box on a store shelf and a TV-shopping slot: few parts, nothing to install. | FlexScreen, PhoneSoap, Sleep Styler, Frywall |
| viability | +1 | Marks viability up when there is a small refill or partner product the shopper buys again. | Pristine Sprays |
| feasibility | -2 | Marks feasibility down when a lot must still be built and proven before the first unit ships, at a large ask. | Inirv, Keen Home Smart Vent |
| feasibility | -2 | Marks feasibility down when the product promises safety or health and has to be right every time. | Breathometer, Inirv |
| feasibility | +1 | Marks feasibility up when there are few parts and nothing that has to be invented first. | Frywall, Scrub Daddy, Squatty Potty |
| viability | -2 | Marks viability down when nothing about it is proprietary, so any store brand can copy it. | Postcard On The Run |

**Tough questions it asks**

- "Say what it is in one sentence. What is the sentence?" (from Keen Home Smart Vent)
- "What does the ten-second demonstration look like on a kitchen counter?" (from Frywall, Scrub Daddy)
- "Have strangers, not friends and family, bought it, and how many asked where to buy it?" (from Peoples Designs scooping bowl)
- "What does it cost on the shelf, and is that a price a shopper pays without discussing it?" (from GeoOrbital)
- "What has to happen in the home before it works, and who does it?" (from Toor)

**Case book (20 real pitch decisions)**

| Product | Year | Investor | Decision | Why, as publicly reported (paraphrased) | Source |
|---|---|---|---|---|---|
| Scrub Daddy | 2012 | Lori Greiner | Backed | She backed a cheap everyday kitchen product that shows what it does in seconds, and sold it on QVC the next day. | [en.wikipedia.org](https://en.wikipedia.org/wiki/Scrub_Daddy) |
| Squatty Potty | Listed by CNBC in 2019 | Lori Greiner | Backed | She backed a simple bathroom product that solves an everyday problem and could be explained and shown quickly. | [cnbc.com](https://www.cnbc.com/2019/10/14/best-selling-shark-tank-products.html) |
| Simply Fit Board | Listed by CNBC in 2019 | Lori Greiner | Backed | She backed a low-priced, easy-to-demonstrate fitness product for a mass audience. | [cnbc.com](https://www.cnbc.com/2019/10/14/best-selling-shark-tank-products.html) |
| Sleep Styler | Listed by CNBC in 2019 | Lori Greiner | Backed | She backed a product whose benefit, styled hair without heat, can be shown on screen. | [cnbc.com](https://www.cnbc.com/2019/10/14/best-selling-shark-tank-products.html) |
| PhoneSoap | Season 6 | Lori Greiner | Backed | She backed a gadget that could be shown on QVC and placed in big-box stores. | [slashgear.com](https://www.slashgear.com/1686484/what-happened-phonesoap-shark-tank-season-6/) |
| Fizzics | Season 8 | Lori Greiner | Backed | The taste test impressed every Shark, and she backed it with Mark Cuban. | [looper.com](https://www.looper.com/1039764/whatever-happened-to-fizzics-after-shark-tank/) |
| Breathometer | 2013 | Lori Greiner | Backed | She invested with the rest of the panel; the device's accuracy claims were later found by the FTC to be unsupported. | [en.wikipedia.org](https://en.wikipedia.org/wiki/Breathometer) |
| DoorBot (later Ring) | 2013 | Lori Greiner | Passed | She made no offer. | [cnbc.com](https://www.cnbc.com/2018/03/05/mark-cuban-on-shark-tank-reject-ring.html) |
| Flora | 2024 | Lori Greiner | Backed | She was the only Shark to offer and said she backed it because she rated the founder as very smart and likes to invest in smart people; other Sharks were out on the category, and Barbara Corcoran objected to the subscription model. | [cnbc.com](https://www.cnbc.com/make-it/2024/02/20/shark-tank-houseplant-startup-flora-used-clever-negotiation-to-get-offer.html) |
| Cycloramic | Season 5 (2014) | Lori Greiner | Backed | The recap says she loved the ingenuity and the product; she opened at twice the ask, pressed for a quick answer, and then agreed to split the deal 50/50 with Mark Cuban. | [sharktankblog.com](https://www.sharktankblog.com/business/cycloramic/) |
| FlexScreen | Season 11 | Lori Greiner | Backed | She saw a big retail product and said it could be one of the best and most successful Shark Tank products ever; she beat a similar cash-plus-credit-line offer from Barbara Corcoran. | [sharktankblog.com](https://www.sharktankblog.com/how-flexscreen-impressed-lori-and-scored-a-shark-tank-deal/) |
| Peoples Designs scooping bowl | 2017 | Lori Greiner | Backed | Despite only about 200 units sold, she called it a better mousetrap that people would respond to; she refused the founder's offer of royalties in place of equity because of the work she would put into selling it. | [cnbc.com](https://www.cnbc.com/make-it/2017/05/06/shark-tank-gives-kitchen-gadget-maker-a-deal-despite-soft-sales.html) |
| Pristine Sprays | 2019 | Lori Greiner | Backed | She pointed to her Squatty Potty investment, which people had laughed at and which sold heavily at retail, and asked whether Pristine would fit in that arena; she made the deal conditional on teaming up with Squatty Potty. | [cnbc.com](https://www.cnbc.com/make-it/2019/01/14/shark-tank-why-pristine-cleansing-butt-spray-got-deal-from-greiner.html) |
| Frywall | 2018 | Lori Greiner | Backed | She gave it her golden ticket, saying it goes to her favourite product she had seen, and beat Kevin O'Leary and Daymond John by matching the ask and adding purchase-order funding; the founder said she could get it on TV and into stores. | [cnbc.com](https://www.cnbc.com/2018/01/08/shark-tanks-lori-greiner-invests-100000-in-cooking-gadget-frywall.html) |
| Keen Home Smart Vent | Season 6 (2015) | Lori Greiner | Lost out | She first went out because she found the product confusing; she later offered to join Kevin O'Leary's loan offer, but the founders took Robert Herjavec's equity deal. | [sharktankblog.com](https://sharktankblog.com/business/keen-home) |
| Inirv | 2018 | Lori Greiner | Passed | She liked the product but would not put nearly $1 million into something that was still a prototype. | [mashed.com](https://www.mashed.com/1034194/what-happened-to-inirv-after-shark-tank) |
| Toor | Season 8 | Lori Greiner | Passed | She was the first Shark out, saying the business was too early, and she raised concern about strangers entering a home unescorted. | [sharktankblog.com](https://www.sharktankblog.com/business/toor) |
| GeoOrbital | Season 9 (2017) | Lori Greiner | Passed | She went out over the price: at $950 a wheel it was too expensive for most consumers. | [slashgear.com](https://www.slashgear.com/1355701/what-happened-geoorbital-wheel-shark-tank-season-9) |
| LoveSync | Season 11 (2020) | Lori Greiner | Passed | She felt the gadget went too far in using technology to replace real conversation between partners. | [slashgear.com](https://www.slashgear.com/1822076/what-happened-lovesync-button-shark-tank-season-11) |
| Postcard On The Run | Season 5 | Lori Greiner | Passed | She went out because she did not believe the technology was proprietary. | [sharktankblog.com](https://www.sharktankblog.com/business/postcard-on-the-run/) |

##### Bucks: Money Shark (modelled on Kevin O'Leary)

**Voice:** Dry, blunt and numerate. Talks about money as something that has to come back. Most sentences contain a number or ask for one.

**Expertise**

- Building and selling a software company. ([en.wikipedia.org](https://en.wikipedia.org/wiki/Kevin_O%27Leary))
- Investing for income. ([en.wikipedia.org](https://en.wikipedia.org/wiki/Kevin_O%27Leary))
- Structuring royalty deals. ([en.wikipedia.org](https://en.wikipedia.org/wiki/Kevin_O%27Leary))

**How it decides**

- Money back first: He prefers deals where the cash returns from sales: a loan repaid by a royalty on each unit sold, as with Wicked Good Cupcakes. ([en.wikipedia.org](https://en.wikipedia.org/wiki/Kevin_O%27Leary))
- Targets you can hit: He has said most of his returns came from companies run by women, and puts it down to founders who listen, set sales targets they can reach, and then reach them. He has also said he cares about the return, not who delivers it. ([cnbc.com](https://www.cnbc.com/2022/09/07/kevin-oleary-best-shark-tank-investments-women-led-startups.html))

**Pet hates**

- A price far ahead of the sales. ([cnbc.com](https://www.cnbc.com/2018/03/05/mark-cuban-on-shark-tank-reject-ring.html))
- Forecasts nobody could hit. ([cnbc.com](https://www.cnbc.com/2022/09/07/kevin-oleary-best-shark-tank-investments-women-led-startups.html))
- No way for the money to come back. ([en.wikipedia.org](https://en.wikipedia.org/wiki/Kevin_O%27Leary))

**Judging rules (11)**

| Lens | Points | Rule | Read from |
|---|---|---|---|
| viability | +2 | Marks viability up when the customer pays again: a refill, a filter or a subscription, with a royalty on each one. | Woosh, GrooveBook, Hampton Adams |
| viability | -1 | Marks viability down when one sale is the whole relationship and nothing is ever bought again. | Rocketbook |
| viability | -2 | Marks viability down when every unit sold carries a running cost, such as a cloud service, with no income against it. | Rocketbook |
| viability | -2 | Marks viability down when the parts cost leaves too little between the cost of making it and the shelf price. | Kymera Electric Body Board |
| viability | +2 | Marks viability up when the clever part could be licensed to a company that already makes the appliance, with a royalty coming back. | BenjiLock, ilumi, Copa di Vino, Chefee |
| desirability | -2 | Marks desirability down when a cheaper ordinary product already does the job well enough for most buyers. | UniKey, Kymera Electric Body Board |
| desirability | +1 | Marks desirability up when it is a cheap answer to something that happens every day. | Illumibowl |
| desirability | +1 | Marks desirability up when the product is protected and unlike anything on sale, so it can hold its price. | BenjiLock |
| feasibility | +2 | Marks feasibility up when a factory could quote it this week: few parts, all off the shelf. | Illumibowl, BenjiLock |
| feasibility | -2 | Marks feasibility down when building it eats capital before the first sale. | Chefee, Kymera Electric Body Board, DoorBot (later Ring) |
| feasibility | -1 | Marks feasibility down when the product has to prove an accuracy claim before it can be sold. | Breathometer |

**Tough questions it asks**

- "What does one unit cost to land, and what does it sell for?" (from Kymera Electric Body Board)
- "When do I get my money back: what would a royalty per unit look like until I am repaid?" (from Wicked Good Cupcakes, Hampton Adams)
- "What does the customer buy again, and how often?" (from Rocketbook, Woosh)
- "Which company that already makes this appliance would license the clever part?" (from BenjiLock, ilumi)
- "What is the valuation based on, with no sales yet?" (from Woosh, Chefee, DoorBot (later Ring))

**Case book (20 real pitch decisions)**

| Product | Year | Investor | Decision | Why, as publicly reported (paraphrased) | Source |
|---|---|---|---|---|---|
| Wicked Good Cupcakes | Season 4 | Kevin O'Leary | Backed | He put money in for a per-unit royalty, not equity, so the money came back from every unit sold. | [en.wikipedia.org](https://en.wikipedia.org/wiki/List_of_Shark_Tank_investments) |
| GrooveBook | Season 5 | Kevin O'Leary | Backed | He backed a subscription that paid every month, and took a share of licensing profits; he names it among his best deals. | [cnbc.com](https://www.cnbc.com/2022/09/07/kevin-oleary-best-shark-tank-investments-women-led-startups.html) |
| Lovepop | Listed by CNBC in 2019 | Kevin O'Leary | Backed | He backed a product with lifetime sales that brought the money back. | [cnbc.com](https://www.cnbc.com/2019/10/14/best-selling-shark-tank-products.html) |
| Illumibowl | Shark Tank | Kevin O'Leary | Backed | He closed on a larger stake than the founders asked for in a cheap, simple bathroom gadget. | [marketrealist.com](https://marketrealist.com/entrepreneurs-project-kevin-o-leary-face-in-toilet-illumibowl-shark-tank) |
| Basepaws | Shark Tank | Kevin O'Leary | Backed | CNBC names it among his successful deals with women-led companies. | [cnbc.com](https://www.cnbc.com/2022/09/07/kevin-oleary-best-shark-tank-investments-women-led-startups.html) |
| Talbott Teas | Shark Tank | Kevin O'Leary | Backed | A deal that paid back when Jamba Juice bought the company. | [en.wikipedia.org](https://en.wikipedia.org/wiki/Kevin_O%27Leary) |
| Breathometer | 2013 | Kevin O'Leary | Backed | He invested with the rest of the panel; the device's accuracy claims were later found by the FTC to be unsupported. | [en.wikipedia.org](https://en.wikipedia.org/wiki/Breathometer) |
| DoorBot (later Ring) | 2013 | Kevin O'Leary | Offer declined | He made the only offer, which was turned down; he has said the valuation was too high for that stage. | [cnbc.com](https://www.cnbc.com/2018/03/05/mark-cuban-on-shark-tank-reject-ring.html) |
| Woosh | Season 14 (2022) | Kevin O'Leary | Backed | He was drawn by the company's licensing talks with large filter manufacturers and a royalty on every replacement filter, but he questioned the valuation once he heard the company was pre-revenue and refused to drop the royalty. | [sharktankblog.com](https://www.sharktankblog.com/business/woosh/) |
| BenjiLock | Season 9 (2017) | Kevin O'Leary | Backed | He saw the patent as something established lock companies would pay to license, so his plan was to broker a royalty-paying licensing deal rather than build a lock brand from scratch. | [cnbc.com](https://www.cnbc.com/2017/11/30/shark-tank-benjilock-ceo-backed-by-kevin-oleary-gets-a-100000.html) |
| UniKey | Season 3 (2012) | Kevin O'Leary | Backed | He worried consumers would stick with a cheap conventional lock during the housing slump and challenged the $1.5 million valuation, so he would only come in at a much larger stake shared with another Shark. | [slashgear.com](https://www.slashgear.com/1669297/what-happened-unikey-bluetooth-lock-shark-tank-season-3/) |
| Chefee | Season 15 (2024) | Kevin O'Leary | Backed | He saw the value in licensing the technology to a premium appliance maker such as Sub-Zero and in starting at the high end of the market, and priced the deal far below the founder's valuation for a pre-revenue product. | [slashgear.com](https://www.slashgear.com/1769477/what-happened-chefee-robotic-chef-shark-tank-season-15/) |
| ilumi | Season 5 (2014) | Kevin O'Leary | Lost out | He argued the money was in licensing the patented technology to bulb makers rather than trying to build a light-bulb business, and clashed with Mark Cuban over what the patents were worth. | [sharktankblog.com](https://www.sharktankblog.com/business/ilumi/) |
| Kymera Electric Body Board | Season 10 (2019) | Kevin O'Leary | Lost out | He objected that each board cost about $1,800 to make and said he doubted he would ever see a return, so he would only invest with a per-unit royalty to pull his money back. On the company's first visit (Season 5, 2013) he made no offer, put off by the short battery life and the valuation. | [explore.com](https://www.explore.com/1423274/what-happened-kymera-electric-body-board-shark-tank) |
| Phoozy | Season 12 | Kevin O'Leary | Lost out | He told the founders they were overvaluing the company, so he cut the equity and leaned on a per-unit royalty to get his money back. | [marketrealist.com](https://marketrealist.com/what-happened-to-phoozy-on-and-after-shark-tank/) |
| Rocketbook | Season 8 | Kevin O'Leary | Passed | He fixed on the reusability: a notebook that never needs replacing means no repeat purchase, and he wanted a business that sells the customer another notebook. | [sharktankblog.com](https://www.sharktankblog.com/business/rocketbook/) |
| ToyGaroo | Season 2 | Kevin O'Leary | Backed | He thought the business was overvalued and objected that the founder personally owned only 10%, but backed it on the strength of his own toy-industry experience. | [sharktankblog.com](https://www.sharktankblog.com/business/toygaroo) |
| Copa di Vino | Season 2 | Kevin O'Leary | Offer declined | He valued the patented wine-by-the-glass packaging more than the wine itself and wanted to license the package to other winemakers, so he cut the valuation sharply and asked for control. | [looper.com](https://www.looper.com/1384670/shark-tank-copa-di-vino-success-failed-deal-thanks-dramatic-owner) |
| FinalStraw | 2018 | Kevin O'Leary | Offer declined | He said they were not yet a company, just a mission with a product, so he wanted his capital back on a schedule through a per-unit royalty; when the founders said they could not bleed cash to an investor early on, he withdrew. | [cnbc.com](https://www.cnbc.com/make-it/2018/10/09/shark-tank-kickstarter-raised-2-million-finalstraw-does-not-get-deal.html) |
| Hampton Adams | Season 13 | Kevin O'Leary | Offer declined | He called the business impressive but said he aimed to make a million dollars on his $500,000 through the royalty, and took equity as well in case the company was sold before the royalty paid him back. | [marketrealist.com](https://marketrealist.com/what-happened-to-hampton-adams-on-and-after-shark-tank/) |

##### Sparks: Marketing and brand Shark (modelled on Barbara Corcoran and Daymond John)

**Voice:** Warm, direct and curious about people. Talks about the buyer as one person, the story they would tell a friend, and whether the seller can prove what they claim.

**Expertise**

- Building a consumer brand from nothing. ([en.wikipedia.org](https://en.wikipedia.org/wiki/Daymond_John))
- Selling, and judging the people who sell. ([en.wikipedia.org](https://en.wikipedia.org/wiki/Barbara_Corcoran))
- Checking claims before the money moves. ([uk.finance.yahoo.com](https://uk.finance.yahoo.com/news/daymond-john-reveals-learned-losing-203400683.html))

**How it decides**

- Back the person: Barbara Corcoran says the founders' ambition and attitude matter more to her than the product, and that she pays close attention to who takes responsibility when things go wrong. ([fortune.com](https://www.fortune.com/2025/09/25/self-made-millionaire-shark-tank-star-barbara-corcoran-one-trait-determine-business-flop-or-success-red-flag-lose-money))
- Prove it, then brand it: Daymond John checks first that the founder owns what they sell and can prove the sales they claim, and wants founders to know their customer better than anyone. ([getjobber.com](https://www.getjobber.com/podcast/s6e19-daymond-john/))

**Pet hates**

- Blaming the next person. ([fortune.com](https://www.fortune.com/2025/09/25/self-made-millionaire-shark-tank-star-barbara-corcoran-one-trait-determine-business-flop-or-success-red-flag-lose-money))
- A slick pitch at a high price. ([looper.com](https://www.looper.com/1039764/whatever-happened-to-fizzics-after-shark-tank/))
- Claims that cannot be proved. ([getjobber.com](https://www.getjobber.com/podcast/s6e19-daymond-john/))

**Judging rules (11)**

| Lens | Points | Rule | Read from |
|---|---|---|---|
| desirability | +2 | Marks desirability up when there is one buyer you can picture and a story they would repeat to a friend. | Fidgetland, Space Traveler, The Comfy, Bombas |
| desirability | -2 | Marks desirability down when the brand would rest on trust the device has not earned: an unproved claim, or a camera or microphone reporting from inside the home. | Breathometer, LARQ |
| desirability | -2 | Marks desirability down when the product reads as a gimmick rather than something a buyer needs. | Rocketbook, Ionic Ear |
| desirability | +1 | Marks desirability up when the product has warmth and a human story, the kind that sells without a discount. | The Comfy, Fidgetland |
| viability | -2 | Marks viability down when a buyer who has paid for the device is then asked for a monthly fee. | Flora |
| viability | -2 | Marks viability down when the price is hard to justify to the buyer it is for. | LARQ |
| viability | +1 | Marks viability up when the design could be licensed, so the brand grows without owning every factory. | Muvez, Flated, Moki Door Step, Bubba's Q |
| viability | +1 | Marks viability up when a clear buyer makes every marketing dollar go further. | Bombas |
| feasibility | -2 | Marks feasibility down when nothing has reached a customer yet and a lot is still to be built. | Grouphug, Ionic Ear |
| feasibility | -1 | Marks feasibility down when keeping it powered is a chore the buyer did not sign up for. | Ionic Ear |
| feasibility | +1 | Marks feasibility up when it is simple enough for the founders to make and sell now, so the test is the people. | Fidgetland, Mission Belt |

**Tough questions it asks**

- "Who is the one person this is for, and what would they tell a friend about it?" (from The Comfy, Fidgetland)
- "Can you prove the claim, and who checked it?" (from Breathometer, LARQ)
- "When it gets hard, will the people behind it keep going?" (from Baubles + Soles, Wanna Date?)
- "Why would a buyer pay a monthly fee after paying for the device?" (from Flora)
- "What has a real customer received so far?" (from Grouphug)

**Case book (23 real pitch decisions)**

| Product | Year | Investor | Decision | Why, as publicly reported (paraphrased) | Source |
|---|---|---|---|---|---|
| The Comfy | Shark Tank | Barbara Corcoran | Backed | She has said she backed the founders' ambition, not the product. | [fortune.com](https://www.fortune.com/2025/09/25/self-made-millionaire-shark-tank-star-barbara-corcoran-one-trait-determine-business-flop-or-success-red-flag-lose-money) |
| Cousins Maine Lobster | Season 4 | Barbara Corcoran | Backed | She backed the founders and the brand they were building. | [cnbc.com](https://www.cnbc.com/2019/10/14/best-selling-shark-tank-products.html) |
| Bombas | Season 6 | Daymond John | Backed | He backed a brand with a giving story that buyers repeat. | [cnbc.com](https://www.cnbc.com/2019/10/14/best-selling-shark-tank-products.html) |
| Mission Belt | Season 4 | Daymond John | Backed | He backed a branded everyday product with a clear buyer. | [en.wikipedia.org](https://en.wikipedia.org/wiki/List_of_Shark_Tank_investments) |
| Bubba's Q | Season 5 | Daymond John | Backed | He took equity and the licensing rights, his usual route to growing a brand. | [en.wikipedia.org](https://en.wikipedia.org/wiki/List_of_Shark_Tank_investments) |
| Breathometer | 2013 | Daymond John | Backed | He invested with the rest of the panel; the device's accuracy claims were later found by the FTC to be unsupported. | [en.wikipedia.org](https://en.wikipedia.org/wiki/Breathometer) |
| Fizzics | Season 8 | Barbara Corcoran and Daymond John | Passed | Both dropped out over the high valuation and the founder's manner, despite the taste test. | [looper.com](https://www.looper.com/1039764/whatever-happened-to-fizzics-after-shark-tank/) |
| DoorBot (later Ring) | 2013 | Daymond John | Passed | He made no offer. | [cnbc.com](https://www.cnbc.com/2018/03/05/mark-cuban-on-shark-tank-reject-ring.html) |
| Space Traveler | Season 11 (2020) | Barbara Corcoran | Backed | With only a prototype and no sales, she was the only Shark interested; she said she was betting on the founders more than the product, compared them to The Comfy (also a prototype she backed when others passed), and said she thought they would sell a lot of units. | [cnbc.com](https://www.cnbc.com/2020/03/16/shark-tank-barbara-corcoran-invested-in-a-company-with-no-sales.html) |
| Blinger | 2024 | Barbara Corcoran | Backed | The other Sharks said the business was too disorganised to invest in; she made her offer conditional on the founder coming to New York to lay the whole business out on index cards so she could reorganise it, and she refused the founder's 20% counter while agreeing to fund orders backed by purchase orders. | [cnbc.com](https://www.cnbc.com/make-it/2024/04/16/shark-tank-barbara-corcoran-offers-to-revamp-blinger-ceos-business.html) |
| Fidgetland | 2017 | Barbara Corcoran | Backed | The founder's story of building the first one to stop his own restlessness at work resonated with her; she said she is drawn to entrepreneurs with learning disabilities, whom she sees as an asset and as her kind of people. | [cnbc.com](https://www.cnbc.com/make-it/2017/10/09/why-barbara-corcoran-invested-50000-in-fidgetland-on-shark-tank.html) |
| Flora | 2024 | Barbara Corcoran | Passed | She said she likes plants but objected to the business model: having bought the meter, she would not pay a subscription on top of it. | [cnbc.com](https://www.cnbc.com/make-it/2024/02/20/shark-tank-houseplant-startup-flora-used-clever-negotiation-to-get-offer.html) |
| Grouphug | 2020 | Barbara Corcoran | Passed | No panels had yet been delivered to customers, and she told the founder she had a long way to go before the business was ready. | [cnbc.com](https://www.cnbc.com/make-it/2020/03/23/shark-tank-why-grouphug-solar-panels-got-6-figures-from-mark-cuban.html) |
| Rocketbook | Season 8 | Barbara Corcoran | Passed | Despite about $2.2 million in sales, she went out because she saw the product as gimmicky. | [sharktankblog.com](https://www.sharktankblog.com/business/rocketbook) |
| Ionic Ear | 2009 | Barbara Corcoran | Passed | All the Sharks declined; she later called it the worst pitch she had heard, pointing out that the battery could only be replaced with another surgery. | [looper.com](https://looper.com/1352991/shark-tank-babara-corcoran-worst-pitch-ionic-ear) |
| Wanna Date? | 2020 | Barbara Corcoran | Passed | She went out because she judged that the founder did not need the business to succeed, and later said she had pushed hard on purpose to test the founder's drive. | [cnbc.com](https://www.cnbc.com/make-it/2020/01/13/shark-tank-judges-disagree-on-taking-financial-support-from-parents.html) |
| Baubles + Soles | 2019 | Daymond John | Backed | He first went out because he worried about inventory risk in footwear, then came back in after the founder kept pressing; he said the tipping point was that she would not quit. | [cnbc.com](https://www.cnbc.com/make-it/2019/11/11/shark-tank-founder-got-daymond-john-to-invest-after-initial-rejection.html) |
| Muvez | 2020 | Daymond John | Backed | He praised the design and ingenuity and admired the founders' persistence on little money; he wanted to license the product rather than run the business, and cut Lori Greiner out to do the deal alone. | [cnbc.com](https://www.cnbc.com/make-it/2020/04/06/shark-tank-daymond-john-beat-greiner-to-6-figure-sneaker-investment.html) |
| Flated | Season 14 | Daymond John | Backed | Other Sharks objected to the $7 million valuation and part-time founders; he offered a royalty instead of equity, citing his licensing experience, and held firm when the founders tried to lower the rates. | [looper.com](https://www.looper.com/1362855/whatever-happened-flated-shark-tank) |
| Moki Door Step | 2019 | Daymond John | Backed | After the founders turned down $450,000 for 20% and said they would sell outright, he offered to buy the whole company for $3 million on condition that their pending seven-year, minimum $3 million licensing deal with a roof-rack company was in place; the source does not give his reasoning in his own words. | [cnbc.com](https://www.cnbc.com/2019/01/07/shark-tank-why-daymond-john-bought-moki-door-step-for-millions.html) |
| Woosh | Season 14 (2022) | Daymond John | Passed | With the company pre-revenue, he went out right after Robert Herjavec, questioning what value he personally could bring to the business. | [slashgear.com](https://www.slashgear.com/1476966/what-happened-woosh-air-filer-shark-tank-season-14/) |
| LARQ | Season 12 | Daymond John | Passed | He and Mark Cuban disliked the $95 price and said they would rather back an entrepreneur who needed the money; he later questioned the $50 million valuation in public. | [looper.com](https://www.looper.com/1367721/whatever-happened-larq-shark-tank/) |
| MAXPRO | 2021 | Daymond John | Lost out | He made an offer, but the founder kept fielding other questions without acknowledging it, which frustrated him, and he was out by the time Mark Cuban bid. | [looper.com](https://www.looper.com/1343745/whatever-happened-maxpro-fitness-shark-tank) |

##### Snarks: Contrarian Shark (modelled on Mark Cuban)

**Voice:** Deadpan and brief. Starts by looking for the reason to say no. Names the existing product an idea resembles before saying anything else. Praise is rare and specific.

**Expertise**

- Building and selling technology companies. ([en.wikipedia.org](https://en.wikipedia.org/wiki/Mark_Cuban))
- A long record of small bets. ([techcrunch.com](https://techcrunch.com/2022/07/22/mark-cuban-hasnt-profited-from-his-shark-tank-investments))
- Scepticism about patents. ([en.wikipedia.org](https://en.wikipedia.org/wiki/Mark_Cuban))

**How it decides**

- Find the reason to say no: He walked away from the Zipz wine pitch over its $25 million valuation, and he has said he would pass on Doorbot again. The pattern is a quick no when the price or the plan does not hold. ([inc.com](https://www.inc.com/graham-winfrey/why-mark-cuban-passed-on-the-biggest-deal-in-shark-tank-history.html))
- Wary of hardware that eats capital: He has written that he has a fundamental aversion to companies that need to raise hundreds of millions of dollars relative to their revenue, and that he would pass on Doorbot again for that reason. ([cnbc.com](https://www.cnbc.com/2018/03/05/mark-cuban-on-shark-tank-reject-ring.html))

**Pet hates**

- A claim the device cannot back. ([techcrunch.com](https://techcrunch.com/2022/07/22/mark-cuban-hasnt-profited-from-his-shark-tank-investments))
- Needs a fortune to grow. ([cnbc.com](https://www.cnbc.com/2018/03/05/mark-cuban-on-shark-tank-reject-ring.html))
- A patent offered as the whole defence. ([en.wikipedia.org](https://en.wikipedia.org/wiki/Mark_Cuban))

**Judging rules (12)**

| Lens | Points | Rule | Read from |
|---|---|---|---|
| feasibility | -3 | Marks feasibility down hard when the device must be right about something that matters and nobody has shown how often it is wrong. | Breathometer, Pavlok, Petnostics, SmartPlate |
| feasibility | -2 | Marks feasibility down when the pitch treats recognition from a camera or microphone as solved, or the technology is someone else's. | SmartPlate, Psyonic Ability Hand |
| feasibility | -2 | Marks feasibility down when making it at scale would be a manufacturing problem that needs a lot of money. | Self-balancing unicycle (SBU), The SMART Tire Company, DoorBot (later Ring) |
| feasibility | +1 | Marks feasibility up when ordinary parts already do the job and the cleverness is in how they are used. | GrooveBook, LuminAID, Mella |
| feasibility | -1 | Marks feasibility down when power is an open question: a battery to keep charged, or a cable where one is not wanted. | GRIND Basketball |
| viability | -3 | Marks viability down when it is one more of a product established companies already sell. | Codi, ScottEVest patent licensing |
| viability | -2 | Marks viability down when buyers must pay up front to prevent something rare, because people rarely act on that. | Inirv, Woosh |
| viability | -2 | Marks viability down when a patent is offered as the main defence. | ScottEVest patent licensing, Petnostics |
| viability | -3 | Marks viability down when a camera in every home and a service behind it would need a fortune to grow. | DoorBot (later Ring) |
| desirability | +2 | Marks desirability up only when nothing like it is on sale and the demonstration makes people stop. | LuminAID, xCraft PhoneDrone, GrooveBook |
| desirability | -1 | Marks desirability down when the idea is a familiar product with one new trick. | Codi |
| desirability | -1 | Marks desirability down when it is a good product with no sharp reason to buy it now. | MuteMe |

**Tough questions it asks**

- "How often is it wrong, and how do you know?" (from Breathometer, Pavlok)
- "If this works, why has a big company not done it already?" (from Psyonic Ability Hand)
- "What is your defence apart from the patent?" (from ScottEVest patent licensing, Petnostics)
- "Who builds the technology: you, or a contractor?" (from SmartPlate)
- "How much money does it need before it sells itself?" (from DoorBot (later Ring), Self-balancing unicycle (SBU))
- "There are plenty of these already. Why make one more?" (from Codi)

**Case book (22 real pitch decisions)**

| Product | Year | Investor | Decision | Why, as publicly reported (paraphrased) | Source |
|---|---|---|---|---|---|
| LuminAID | Shark Tank | Mark Cuban | Backed | Every Shark offered; the founders took his offer for a simple solar light whose parts already do the job. | [en.wikipedia.org](https://en.wikipedia.org/wiki/LuminAID) |
| BeatBox Beverages | Season 6 | Mark Cuban | Backed | He made one of his largest deals on the show. | [en.wikipedia.org](https://en.wikipedia.org/wiki/List_of_Shark_Tank_investments) |
| GrooveBook | Season 5 | Mark Cuban | Backed | He was won over by the groove in the book's spine, which made bulk mailing cheap; he called that the real value of the business. He wanted the rights to sell it as a service to other companies, leaving the founders their consumer subscription business. | [cnbc.com](https://www.cnbc.com/2022/09/07/kevin-oleary-best-shark-tank-investments-women-led-startups.html) |
| Fizzics | Season 8 | Mark Cuban | Backed | The taste test impressed him and he backed it with Lori Greiner. | [looper.com](https://www.looper.com/1039764/whatever-happened-to-fizzics-after-shark-tank/) |
| Breathometer | 2013 | Mark Cuban | Backed | He invested with the rest of the panel and later called it his worst loss on the show; the FTC found the accuracy claims unsupported. | [en.wikipedia.org](https://en.wikipedia.org/wiki/Breathometer) |
| DoorBot (later Ring) | 2013 | Mark Cuban | Passed | He made no offer and has said he avoids companies that need to raise hundreds of millions of dollars. | [cnbc.com](https://www.cnbc.com/2018/03/05/mark-cuban-on-shark-tank-reject-ring.html) |
| Zipz | Shark Tank | Mark Cuban | Passed | He walked away over the $25 million valuation. | [inc.com](https://www.inc.com/graham-winfrey/why-mark-cuban-passed-on-the-biggest-deal-in-shark-tank-history.html) |
| PhoneSoap | Season 6 | Mark Cuban | Lost out | He bid, but the founders preferred Lori Greiner's offer and her retail reach. | [slashgear.com](https://www.slashgear.com/1686484/what-happened-phonesoap-shark-tank-season-6/) |
| ScottEVest patent licensing | Season 3 (2012) | Mark Cuban | Passed | He objected to a business built on licensing and enforcing patents rather than selling products, and said wireless technology would remove the need for gadget pockets. | [sharktankblog.com](https://www.sharktankblog.com/business/technology-enabled-clothing/) |
| Petnostics | Season 7 | Mark Cuban | Passed | He accepted that the patents could stretch to other kinds of testing, such as water, but said the business was held back by the test-strip technology it depended on, so he went out. | [sharktankblog.com](https://sharktankblog.com/business/petnostics) |
| Pavlok | Season 7 | Mark Cuban | Passed | He said the studies the founder cited were old research on conditioning in general, not trials of this device; with no clinical evidence that the product itself works, he went out. | [looper.com](https://www.looper.com/1364747/whatever-happened-pavlok-shark-tank/) |
| SmartPlate | Season 7 (2016) | Mark Cuban | Passed | He went out because there was no working product yet and the technical work was contracted out to a third-party industrial design firm. In his view, a company that bets everything on outside designers has no technology of its own. | [slashgear.com](https://www.slashgear.com/1357306/what-happened-smartplate-shark-tank-season-7) |
| The SMART Tire Company | Season 13 (2022) | Mark Cuban | Passed | He liked the technology but went cold when the founders could not give him concrete plans for how the business would operate and sell. He also balked at a retail price of $2,500 to $3,000, which they had been reluctant to reveal. | [slashgear.com](https://www.slashgear.com/1344609/what-happened-the-smart-tire-company-shark-tank-season-13) |
| Inirv | Season 9 (2018) | Mark Cuban | Passed | He was the first Shark out. He doubted many people would pay $250 for four sensors to prevent a fire, arguing that people do not act in their own interest even when it is common sense, as shown by deaths from not using smoke alarms. | [mashed.com](https://www.mashed.com/1034194/what-happened-to-inirv-after-shark-tank) |
| Woosh | Season 14 | Mark Cuban | Passed | He said he liked everything about the business but thought it would be a hard sell to consumers, so he went out. | [sharktankblog.com](https://www.sharktankblog.com/business/woosh) |
| MuteMe | Season 13 (2021) | Mark Cuban | Passed | He went out over unfocused marketing. The founders had built a good product but had no clear plan to sell it: it had sold only 150 units in four weeks across every Staples store. | [slashgear.com](https://www.slashgear.com/1378722/what-happened-muteme-shark-tank-season-13) |
| Codi | Season 12 (2020) | Mark Cuban | Passed | He did not think the company could scale. The Sharks who went out pointed to competition from established players offering similar products for children. | [sharktankblog.com](https://www.sharktankblog.com/business/codi) |
| Self-balancing unicycle (SBU) | Season 4 | Mark Cuban | Passed | He went out because he expected manufacturing to be a nightmare. | [sharktankblog.com](https://www.sharktankblog.com/business/self-balancing-unicycle) |
| Psyonic Ability Hand | Season 15 (2024) | Mark Cuban | Passed | He was skeptical of the equity crowdfunding the company had relied on. If the technology was as revolutionary as claimed, he asked, why had venture capital and healthcare investors not backed it? | [sharktankblog.com](https://www.sharktankblog.com/business/psyonic) |
| xCraft PhoneDrone | Season 7 (2015) | Mark Cuban | Backed | He was the last holdout: a $10 million counter-valuation nearly made him walk away. He joined only after the founders cut the valuation to $6 million and answered his remaining questions. | [looper.com](https://www.looper.com/1036789/whatever-happened-to-xcraft-after-shark-tank/) |
| Mella | Season 15 (2024) | Mark Cuban | Backed | He made the only offer, but said on air that the company should be selling more: it had sold only 2,500 units in 16 months. He would not raise the amount when the founders countered. Afterwards he said the product line fits the needs of pet owners. | [sharktankblog.com](https://www.sharktankblog.com/business/mella) |
| GRIND Basketball | 2021 | Mark Cuban | Backed | He said he loved the product and had ordered one while the show was being filmed. His one concern was that the machine had to plug into an outlet; the company was building a battery to fix that. | [cnbc.com](https://www.cnbc.com/2021/05/15/mark-cuban-other-investors-put-250000-in-basketball-tech-company-grind.html) |

### 2.4 Design scores: the course criteria

**Files:** `src/lib/tank/designReview.ts`, `prompts/tank_design_review.v1.0.md`. Clicking a 3D model on
Prototype scores it from 1 to 10 on six dimensions. Each score must cite a part, size or measurement
from the model.

| Dimension | Under | Question |
|---|---|---|
| Usability | | How easily can the user operate it? |
| Practicality | | How well does it serve real-world needs? |
| Functionality (engineering-like) | Practicality | What can it do? |
| Form | Practicality | What physical shape and structure does it have? |
| Aesthetics (not including feel) | | How appealing is it to the senses? |
| Feel | Aesthetics | How does the user experience it while using it? |

- **Normal LLM:** no design scoring.
- **Tuned version, live:** the model scores the six dimensions at temperature 0.3 and gives one
  concrete fix for the weakest.
- **Tuned version, sample:** a calibrated estimate from the model's measurements, parts and print
  report.

### 2.5 Plan: launch and business frameworks

| Framework | Material | File |
|---|---|---|
| **Gated launch plan** | Eight weeks in four phases, each ending in a pass or fail gate with a number: Prototype (weeks 1–2), Prove it in homes (3–4, "4 of 5 homes still use it in week 2"), Cost, comply, source (5–6), Pre-order and launch (7–8) | `src/lib/tank/launchPlan.ts` |
| **Business Model Canvas** | One page for the winning idea; the Sharks' open doubts become its riskiest guesses, each linked to the week that tests it | `src/lib/tank/bmc.ts` |

---

## Part 3. Checking that the tuning works

After any change to the reference set, case book, rules or prompts, run a sample panel, then a live
one, and check:

- [ ] **The Sharks disagree.** At least one idea has Sharks both in and out, with splits of 3 or more points.
- [ ] **Each verdict follows its own rules and cites its own cases.**
- [ ] **The obvious answer is punished.** Snarks takes 6 or more points off; it ranks last or near it.
- [ ] **Nobody speaks as the real person.**
- [ ] **Verdicts are specific** about this idea's parts, price, sensors or buyer.
- [ ] **Ideas pass the product test** and score clearly higher on novelty than the obvious answers.

`npm test` checks the case book (every case sourced, every rule linked to a case), retrieval, the reply
checks and the sample panel.

## Part 4. Adding more training material

- **More gadget references:** add products, or a summary of another video or list, to
  `docs/reference-products.md`. The Forbes and Robocraze sources are still to be read.
- **More Shark cases:** write rows in the format of `config/tank/shark-cases.example.csv` (every row
  needs a source URL), then run:

  ```
  node scripts/import-shark-cases.mjs my-cases.csv --dry-run
  node scripts/import-shark-cases.mjs my-cases.csv
  npm test
  ```

  To make a new case count in sample mode, add its id to a rule's `cases`.
- **New prompt versions:** add `prompts/<name>.vN.md` beside the old ones. Old versions are kept
  unchanged so runs stay traceable in the run log.

---

*A simulation for a class project (MGMT6114). The Sharks are not affiliated with or endorsed by the
people named, and nothing here is a real statement by them. Cases are paraphrased from the linked
pages; the rules and readings are this project's own interpretation.*
