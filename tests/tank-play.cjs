/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// Stage 2 (Explore): the what-if deck, the persona deck, and the pure dealing logic.
// Set PRINT_CARDS=1 to print sample hands for three briefs, so their wording can be judged.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const { RULEBREAK_TEMPLATES } = require('../config/tank/rulebreak-cards.ts');
const { PERSONA_DECK, PERSONA_REALMS } = require('../config/tank/personas.ts');
const { EXAMPLE_ANSWERS } = require('../config/tank/questions.ts');
const { buildBrief } = require('../src/lib/tank/brief.ts');
const { EXAMPLE_CARDS, EXAMPLE_PERSONAS } = require('../src/lib/tank/demo/example.ts');
const { CardsOutput, PersonasOutput, EMPTY_ANSWERS } = require('../src/lib/tank/types.ts');
const deck = require('../src/lib/tank/playDeck.ts');
const { DEAL_KINDS, briefSlots, fillTemplate, slotsIn, canFill, demoDeal, demoWildcard, demoDealsLeft, demoWildcardsLeft, checkHand, checkPersonas, sameKey, firstSentence, shorten, hands, seededRandom, isExampleBrief } = deck;

const BIKE = {
  target_user: 'Office workers who cycle to work in a rainy city and have nowhere to dry their gear.',
  problem: 'Wet jackets, gloves and helmets are still damp at 6 pm, so the ride home starts cold and smelly. Radiators are banned in most offices.',
  context: 'Under an open-plan office desk, from about 9 am to 6 pm, with colleagues sitting close by.',
  constraints: 'Must not drip on the carpet; No heating element above 40 °C; Folds flat into a pannier; Silent',
  budget: 'Tooling under USD 8,000. Sells for USD 45 to 60.',
};
const SNACK = {
  target_user: 'Grandparents with arthritis who look after toddlers two days a week.',
  problem: 'They cannot open child-proof snack containers, so they leave them open and the toddler helps himself.',
  context: 'On a sofa or a park bench, one hand holding a wriggling child.',
  constraints: 'No small parts that can be swallowed\nDishwasher safe\nOpens with one stiff hand\nNo magnets',
  budget: 'About GBP 3 to make and GBP 12 in the shop; first run of 1,000.',
};
const TERSE = { target_user: 'Dog owners', problem: 'muddy paws', context: 'front door', constraints: 'cheap', budget: '$10' };

const session = (answers, { example = false, id = 'tank_test' } = {}) => ({ id, kind: 'tank', version: 1, created_at: '', updated_at: '', mode: 'demo', example, answers: { ...EMPTY_ANSWERS, ...answers }, brief: buildBrief(answers), play: { cards: [], personas: [], deals: 0, wildcards: 0 }, runs: [], ideas: [], novelty: null, panel: null, winner: null, events: [], prompt_versions_used: {} });
/** Apply a demo deal the way the server does (ids aside). */
function deal(s) {
  const out = demoDeal(s);
  if (!out) return null;
  assert.equal(checkHand(out.cards, s.play.cards), null);
  assert.ok(CardsOutput.safeParse(out).success);
  s.play.cards.push(...out.cards.map((c, i) => ({ id: `c${s.play.cards.length + i}`, ...c, source: 'deck' })));
  s.play.deals += 1;
  return out.cards;
}
function wild(s) {
  const out = demoWildcard(s);
  if (!out) return null;
  assert.equal(checkPersonas(out.personas, s.play.personas), null);
  assert.ok(PersonasOutput.safeParse(out).success);
  s.play.personas.push(...out.personas.map((p, i) => ({ id: `p${s.play.personas.length + i}`, ...p, source: 'deck' })));
  s.play.wildcards += 1;
  return out.personas;
}
const BRIEFS = { example: EXAMPLE_ANSWERS, bike: BIKE, snack: SNACK, terse: TERSE };

test('the deck has at least 24 cards, 6 or more of each kind, with unique titles', () => {
  assert.ok(RULEBREAK_TEMPLATES.length >= 24, `${RULEBREAK_TEMPLATES.length} cards`);
  for (const k of DEAL_KINDS) assert.ok(RULEBREAK_TEMPLATES.filter((t) => t.kind === k).length >= 6, k);
  assert.equal(new Set(RULEBREAK_TEMPLATES.map((t) => sameKey(t.title))).size, RULEBREAK_TEMPLATES.length);
  assert.equal(new Set(RULEBREAK_TEMPLATES.map((t) => t.key)).size, RULEBREAK_TEMPLATES.length);
  for (const e of EXAMPLE_CARDS) assert.ok(!RULEBREAK_TEMPLATES.some((t) => sameKey(t.title) === sameKey(e.title)), `deck repeats the example card "${e.title}"`);
});

test('every card names something from the brief, in one or two sentences, with a short instruction as its title', () => {
  for (const t of RULEBREAK_TEMPLATES) {
    assert.ok(slotsIn(t).length >= 1, `${t.key} has no slot`);
    const sentences = (t.text.match(/[.?!]["”’)]*(?=\s|$)/g) ?? []).length;
    assert.ok(sentences >= 1 && sentences <= 2, `${t.key} has ${sentences} sentences`);
    const words = t.title.split(' ').length;
    assert.ok(words >= 2 && words <= 6 && /^[A-Z][a-z]+ /.test(t.title) && !/[.!]$/.test(t.title), `${t.key} title "${t.title}"`);
    assert.ok(!t.text.includes('!'), t.key);
  }
});

test('the persona deck has at least 30 personas across six realms, with unique names', () => {
  assert.ok(PERSONA_DECK.length >= 30, `${PERSONA_DECK.length} personas`);
  for (const r of PERSONA_REALMS) assert.ok(PERSONA_DECK.filter((p) => p.realm === r).length >= 5, r);
  assert.equal(new Set(PERSONA_DECK.map((p) => sameKey(p.name))).size, PERSONA_DECK.length);
  for (const p of PERSONA_DECK) {
    assert.match(p.name, /^(A|An|The) /, p.key);
    assert.ok(p.world.length > 8 && p.lens.length > 40 && !/[{}!]/.test(p.name + p.world + p.lens), p.key);
  }
});

test('the brief is read into short phrases in its own words', () => {
  const ex = briefSlots(buildBrief(EXAMPLE_ANSWERS));
  assert.equal(ex.user, 'adults whose elderly parent lives alone in a flat across town');
  assert.equal(ex.problem, "They cannot tell from afar whether their parent's day is going normally");
  assert.equal(ex.place, "the parent's kitchen and living room");
  assert.equal(ex.budget, 'First batch of 300 units for under SGD 12,000');
  assert.deepEqual(ex.constraints, buildBrief(EXAMPLE_ANSWERS).constraints);
  const bike = briefSlots(buildBrief(BIKE));
  assert.equal(bike.user, 'office workers who cycle to work in a rainy city');
  assert.equal(bike.place, 'under an open-plan office desk, from about 9 am to 6 pm');
  assert.equal(briefSlots(buildBrief(TERSE)).user, 'dog owners');
  // Proper nouns and acronyms keep their capital; "for ..." loses the "for".
  assert.equal(briefSlots(buildBrief({ ...BIKE, target_user: 'London couriers on cargo bikes' })).user, 'London couriers on cargo bikes');
  assert.equal(briefSlots(buildBrief({ ...BIKE, target_user: 'HDB residents with no balcony.' })).user, 'HDB residents with no balcony');
  assert.equal(briefSlots(buildBrief({ ...BIKE, target_user: "It's for busy parents of twins" })).user, 'busy parents of twins');
  assert.equal(firstSentence('Small makers, e.g. potters and bakers. They sell at weekend markets.'), 'Small makers, e.g. potters and bakers');
  assert.equal(shorten('one two three four five six seven eight nine ten', 20), 'one two three four…');
});

test('every template fills without leftover slot markers, for four very different briefs', () => {
  for (const [name, answers] of Object.entries(BRIEFS)) {
    const brief = buildBrief(answers);
    const slots = briefSlots(brief);
    for (const t of RULEBREAK_TEMPLATES) {
      assert.ok(canFill(t, slots), `${name}: ${t.key} cannot be filled`);
      const card = fillTemplate(t, slots, seededRandom(t.key));
      assert.ok(!/[{}]/.test(card.text) && !/\bundefined\b|\(\)|“”|\s{2,}|\.\./.test(card.text), `${name}: ${t.key}: ${card.text}`);
      assert.ok(card.text.length <= 400, `${name}: ${t.key} is ${card.text.length} characters`);
      // The card really does carry the brief's words.
      const words = [slots.user, slots.problem, slots.place, slots.budget, ...slots.constraints];
      assert.ok(words.some((w) => card.text.includes(w)), `${name}: ${t.key} names nothing from the brief`);
    }
  }
});

test('a card that suspends a rule avoids the safety rule when another will do', () => {
  const slots = briefSlots(buildBrief(SNACK));
  const tear = RULEBREAK_TEMPLATES.find((t) => t.key === 'constraint-tear');
  for (let i = 0; i < 40; i++) assert.ok(!fillTemplate(tear, slots, seededRandom(`s${i}`)).text.includes('swallowed'));
});

test('a deal is always one card of each kind, and ten deals in one session never repeat a card', () => {
  for (const [name, answers] of Object.entries(BRIEFS)) {
    for (let run = 0; run < 25; run++) {
      const s = session(answers, { example: name === 'example', id: `tank_${name}_${run}` });
      for (let d = 1; d <= 10; d++) {
        const cards = deal(s);
        assert.ok(cards, `${name} run ${run}: the deck ran out at deal ${d}`);
        assert.deepEqual(cards.map((c) => c.kind), DEAL_KINDS);
      }
      assert.equal(s.play.cards.length, 40);
      assert.equal(new Set(s.play.cards.map((c) => sameKey(c.title))).size, 40, `${name} run ${run}: a title repeats`);
      assert.equal(new Set(s.play.cards.map((c) => sameKey(c.text))).size, 40, `${name} run ${run}: a text repeats`);
      assert.deepEqual(hands(s.play.cards).map((h) => h.length), Array(10).fill(4));
    }
  }
});

test('the example session is dealt the example cards first, then the deck; an edited example is not', () => {
  const s = session(EXAMPLE_ANSWERS, { example: true });
  assert.ok(isExampleBrief(s));
  assert.deepEqual(deal(s).map((c) => c.title), EXAMPLE_CARDS.map((c) => c.title));
  const second = deal(s);
  assert.ok(second.every((c) => RULEBREAK_TEMPLATES.some((t) => t.title === c.title)));
  assert.deepEqual(wild(s).map((p) => p.name), EXAMPLE_PERSONAS.map((p) => p.name));
  assert.ok(wild(s).every((p) => !EXAMPLE_PERSONAS.some((e) => e.name === p.name)));

  const edited = session({ ...EXAMPLE_ANSWERS, problem: 'Basil bolts and goes bitter in a week.' }, { example: true });
  assert.ok(!isExampleBrief(edited));
  assert.ok(deal(edited).every((c) => !EXAMPLE_CARDS.some((e) => e.title === c.title)));
});

test('the deck runs out politely, and a brief with no constraints still gets full hands', () => {
  const s = session(BIKE);
  let n = 0;
  const promised = demoDealsLeft(s);
  while (deal(s)) n++;
  assert.equal(n, promised);
  assert.ok(n >= 12, `${n} deals`);
  assert.equal(demoDealsLeft(s), 0);
  assert.equal(demoDeal(s), null);

  const bare = session(BIKE);
  bare.brief.constraints = [];
  for (let d = 0; d < 10; d++) assert.ok(deal(bare).every((c) => !/[{}]|“”/.test(c.text)));
});

test('the wild card draws three personas from three realms and never repeats one', () => {
  const s = session(SNACK);
  const promised = demoWildcardsLeft(s);
  let n = 0;
  for (let p = wild(s); p; p = wild(s)) {
    n++;
    const realms = p.map((x) => PERSONA_DECK.find((d) => d.name === x.name).realm);
    if (n <= 10) assert.equal(new Set(realms).size, 3, `draw ${n}: ${realms}`);
  }
  assert.equal(n, promised);
  assert.ok(n >= 10, `${n} draws`);
  assert.equal(new Set(s.play.personas.map((p) => p.name)).size, s.play.personas.length);
});

test('a model reply is refused unless it is four cards, one of each kind, none repeated', () => {
  const good = [
    { kind: 'goal', title: 'Make it worth stealing', text: 'Stop trying to protect the bike and make the lock the prize.' },
    { kind: 'constraint', title: 'Forget the key', text: 'Drop the rule that the lock opens with a key.' },
    { kind: 'environment', title: 'Lock it underwater', text: 'Design it for a bike parked on a canal bed.' },
    { kind: 'borrow', title: 'Steal from beekeepers', text: 'Beekeepers calm a hive with smoke instead of force.' },
  ];
  assert.equal(checkHand(good, []), null);
  assert.match(checkHand(good.slice(0, 3), []), /exactly 4 cards/);
  assert.match(checkHand([good[0], good[1], good[2], { ...good[2], title: 'Another place' }], []), /one card of each kind/);
  assert.match(checkHand([good[0], good[1], good[2], { ...good[3], title: 'forget the key.' }], []), /own title/);
  assert.match(checkHand(good, [{ title: 'FORGET THE KEY!', text: 'x' }]), /"Forget the key" repeats/);
  assert.match(checkHand([good[0], good[1], good[2], { ...good[3], text: ' ' }], []), /needs a short title/);

  const cast = [{ name: 'A falconer', world: 'A windy moor', lens: 'Trains the bird to come back instead of chaining it.' }, { name: 'A castle gatekeeper', world: 'Wales, 1290', lens: 'Thinks a lock is a ceremony, not a gadget.' }, { name: 'A salvage pilot', world: 'The asteroid belt', lens: 'Everything is tethered twice and found by touch.' }];
  assert.equal(checkPersonas(cast, []), null);
  assert.match(checkPersonas(cast.slice(1), []), /exactly 3 personas/);
  assert.match(checkPersonas([cast[0], cast[1], { ...cast[2], name: 'a Falconer' }], []), /three different/);
  assert.match(checkPersonas(cast, [{ name: 'A falconer.' }]), /already dealt/);
});

if (process.env.PRINT_CARDS) {
  test('sample hands (printed for reading)', () => {
    for (const [name, answers] of Object.entries({ example: EXAMPLE_ANSWERS, bike: BIKE, snack: SNACK, terse: TERSE })) {
      const s = session(answers, { id: `tank_print_${name}` });
      console.log(`\n===== ${name} =====`);
      for (let d = 0; d < Number(process.env.PRINT_CARDS); d++) for (const c of deal(s)) console.log(`[${c.kind}] ${c.title}: ${c.text}`);
      for (const p of wild(s)) console.log(`(persona) ${p.name} | ${p.world} | ${p.lens}`);
    }
  });
}
