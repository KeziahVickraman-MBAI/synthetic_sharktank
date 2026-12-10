/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// Stage 6: the Shark knowledge graph (sourced personas), the three lenses, the panel arithmetic,
// the three call-outs, old five-lens panels, and the scripted sample Sharks.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const graphJson = require('../config/tank/shark-graph.json');
const { TANK_SHARKS, SHARK_DISCLAIMER, modelledOnLine } = require('../config/tank/sharks.ts');
const { LENS_FRAMEWORKS, frameworksText } = require('../config/tank/frameworks.ts');
const { loadGraph, validateGraph, sharkPersona, personaText, personaGraph, personaSources, graphStats, isSourceUrl } = require('../src/lib/tank/sharks.ts');
const { rankPanel, findSplits, toEvaluations, checkSharkReply, panelOptions, stanceSplits, panelProgress, calloutsFor, panelCallouts, readPanel, upgradePanel, practicality, weakestLens, CONTRARIAN_ID, SPLITS_SHOWN } = require('../src/lib/tank/panel.ts');
const { demoSharkReply, demoRecommendation, demoPenalty, clusterLabel, readIdea } = require('../src/lib/tank/demo/panel.ts');
const { fixtureSession } = require('../src/lib/tank/demo/fixture.ts');
const { SharkEvalOutput, RecommendationOutput, LENSES, LENS_IDS, TOTAL_MAX } = require('../src/lib/tank/types.ts');

const clone = (v) => JSON.parse(JSON.stringify(v));
/** One stored evaluation. Scores are given in the order the panel shows them: desirability, viability, feasibility. */
const ev = (shark_id, idea_id, [d, v, f], extra = {}) => ({ shark_id, idea_id, scores: { desirability: d, viability: v, feasibility: f }, why: { desirability: 'd', viability: 'v', feasibility: 'f' }, generic_penalty: 0, stance: 'in', verdict: '', question: '', ...extra });

// A small session of AI hardware for the home: four obvious ideas, four kept ones. Nothing here
// depends on the example brief, which another part of the app owns.
const idea = (id, set, name, pitch, description, materials, extra = {}) => ({ id, set, op: 'generate', name, pitch, description, materials, dimensions: { length_mm: 120, width_mm: 120, height_mm: 60 }, form: 'A rounded puck, 120 mm across and 60 mm tall.', shortlisted: set === 'platform', pruned: false, ...extra });
function homeSession() {
  const ideas = [
    idea('b1', 'baseline', 'Smart Air Purifier', 'An air purifier you control from your phone', 'A fan and a filter with an app.', ['fan', 'HEPA filter', 'plastic shell']),
    idea('b2', 'baseline', 'Smart Air Purifier Pro', 'A bigger air purifier with an app', 'A fan and a filter with an app.', ['fan', 'HEPA filter', 'plastic shell']),
    idea('b3', 'baseline', 'Compact Smart Air Purifier', 'A small air purifier for a desk', 'A fan and a filter with an app.', ['fan', 'HEPA filter', 'plastic shell']),
    idea('b4', 'baseline', 'Smart Purifier Lamp', 'A lamp that also cleans the air', 'A fan, a filter and a light.', ['fan', 'filter', 'LED']),
    idea('p1', 'platform', 'Doorstep Nudge', 'A hallway light that learns when the household comes home and glows before anyone reaches for the switch', 'Made for renters: it sits on a shelf by the front door and plugs into a wall socket. A radar presence sensor notices someone on the path and the light ring glows. Everything runs on the device, with no camera and no cloud. It is used every evening.', ['mmWave radar module', 'LED light ring', 'ABS shell']),
    idea('p2', 'platform', 'Pantry Sentinel', 'A connected shelf unit for the kitchen cupboard which keeps a running record of what is inside it and how long each item has been there so that less of it is wasted', 'A camera above each shelf sends pictures to the cloud, where a model works out what has spoiled. It is wall-mounted with four screws.', ['camera module', 'Wi-Fi board', 'steel bracket', 'plastic shell', 'power cable']),
    idea('p3', 'platform', 'Sleepy Owl', 'A bedside owl that hears a baby stir and turns a quiet fan to settle the room', 'For new parents. A microphone listens on the device, nothing leaves the home, and a small motor turns the fan. It is friendly, runs on a rechargeable battery and is used overnight.', ['microphone', 'fan', 'motor', 'battery', 'silicone shell']),
    idea('p4', 'platform', 'Filter Friend', 'An air purifier that orders its own filter', 'A fan and an air quality sensor; a monthly subscription sends a new filter when the old one is full.', ['fan', 'air quality sensor', 'filter', 'plastic shell']),
  ];
  const index = { b1: 18, b2: 22, b3: 20, b4: 26, p1: 82, p2: 74, p3: 91, p4: 45 };
  const points = Object.fromEntries(ideas.map((i) => [i.id, { x: 0, y: 0, index: index[i.id], dist: 0.06 + index[i.id] / 250, rarity: 0.1, rank: 1, nearest_other_model: 0.1 }]));
  return { id: 'home', mode: 'demo', ideas, novelty: { points, baseline_radius: 0.09 }, brief: { constraints: [] }, panel: null, events: [] };
}
function samplePanel(s = homeSession()) {
  const { options, control } = panelOptions(s);
  const ids = options.map((i) => i.id);
  const evaluations = TANK_SHARKS.flatMap((sh) => toEvaluations(sh.id, demoSharkReply(s, sh.id, options), ids));
  const ranking = rankPanel(evaluations, ids);
  return { s, options, control, ids, evaluations, ranking, splits: findSplits(evaluations) };
}

// ---------- the personas ----------

test('the knowledge graph is valid and grounded: every deal and every claim has a source URL', () => {
  assert.deepEqual(validateGraph(graphJson), []);
  const g = loadGraph();
  assert.equal(g.meta.grounded, true);
  assert.equal(g.meta.disclaimer, SHARK_DISCLAIMER);
  const ids = new Set(g.nodes.map((n) => n.id));
  for (const e of g.edges) assert.ok(ids.has(e.from) && ids.has(e.to), `${e.from} -> ${e.to}`);
  const deals = g.nodes.filter((n) => n.type === 'past_deal');
  assert.ok(deals.length >= 20, `${deals.length} deals`);
  for (const d of deals) assert.ok(isSourceUrl(d.source), `${d.id} has a source URL`);
  for (const n of g.nodes.filter((x) => x.type !== 'shark')) assert.ok(/^https:\/\//.test(n.source), `${n.id} (${n.type}) has a source URL`);
  for (const e of g.edges.filter((x) => x.rel === 'MADE_DEAL')) assert.ok(['backed', 'passed', 'offer_declined', 'lost_out'].includes(e.stance), `${e.from} -> ${e.to}`);
  for (const type of ['shark', 'expertise', 'investment_style', 'past_deal', 'pet_hate']) assert.ok(g.nodes.some((n) => n.type === type), type);
  for (const rel of ['HAS_EXPERTISE', 'INVESTS_LIKE', 'MADE_DEAL', 'HATES', 'TAUGHT', 'USED', 'SHAPED', 'CLASHES_WITH']) assert.ok(g.edges.some((e) => e.rel === rel), rel);
  assert.ok(graphStats().shared >= 3, 'some deals are shared by two Sharks');
  assert.ok(graphStats().sources >= 12, 'drawn from a spread of pages');
});

test('a broken graph is reported in words', () => {
  const dangling = clone(graphJson);
  dangling.edges.push({ from: 'parks', to: 'exp_missing', rel: 'HAS_EXPERTISE' });
  assert.ok(validateGraph(dangling).some((p) => /does not exist/.test(p)));
  const thin = clone(graphJson);
  thin.edges = thin.edges.filter((e) => !(e.from === 'bucks' && e.rel === 'HATES'));
  assert.ok(validateGraph(thin).some((p) => /Bucks has 0 pet hates/.test(p)));
  const wrongEnds = clone(graphJson);
  wrongEnds.edges.push({ from: 'parks', to: 'hate_blame_game', rel: 'HAS_EXPERTISE' });
  assert.ok(validateGraph(wrongEnds).some((p) => /must join a shark to a expertise/.test(p)));
  const unsourced = clone(graphJson);
  delete unsourced.nodes.find((n) => n.id === 'deal_scrub_daddy').source;
  assert.ok(validateGraph(unsourced).some((p) => /deal_scrub_daddy.*no source URL/.test(p)));
  const ungrounded = clone(graphJson);
  ungrounded.meta.grounded = false;
  assert.ok(validateGraph(ungrounded).some((p) => /grounded/.test(p)));
  const noStance = clone(graphJson);
  delete noStance.edges.find((e) => e.rel === 'MADE_DEAL').stance;
  assert.ok(validateGraph(noStance).some((p) => /needs a stance/.test(p)));
  const renamed = clone(graphJson);
  renamed.nodes.find((n) => n.id === 'snarks').modelled_on = ['Somebody Else'];
  assert.ok(validateGraph(renamed).some((p) => /modelled on/.test(p)));
});

test('each Shark is a cartoon judge modelled on a named public record, and never speaks as that person', () => {
  const expected = { parks: ['Lori Greiner'], bucks: ["Kevin O'Leary"], sparks: ['Barbara Corcoran', 'Daymond John'], snarks: ['Mark Cuban'] };
  for (const s of TANK_SHARKS) {
    const p = sharkPersona(s.id);
    assert.equal(p.name, s.name);
    assert.equal(p.role, s.role);
    assert.equal(p.contrarian, s.contrarian);
    assert.deepEqual(p.modelled_on, expected[s.id]);
    assert.ok(p.deals.length >= 6 && p.deals.length <= 10, `${s.id} has ${p.deals.length} deals`);
    assert.ok(p.expertise.length >= 2 && p.styles.length >= 1 && p.pet_hates.length >= 2 && p.clashes.length >= 1, s.id);
    for (const part of [...p.expertise, ...p.styles, ...p.deals, ...p.pet_hates]) assert.ok(isSourceUrl(part.source), `${s.id} ${part.id}`);
    assert.ok(personaSources(s.id).length >= 4, `${s.id} draws on several pages`);
    const text = personaText(s.id);
    for (const part of [...p.expertise, ...p.styles, ...p.deals, ...p.pet_hates]) assert.ok(text.includes(part.label), `${s.id} text mentions ${part.label}`);
    assert.ok(text.includes(`${s.name} is a cartoon shark. Judging style modelled on the public investing record of ${expected[s.id].join(' and ')}.`));
    assert.match(text, /Speak only as/);
    assert.match(text, /never invent a quote, a deal or a number/);
    assert.equal(modelledOnLine(s.id), `Judging style modelled on the public investing record of ${expected[s.id].join(' and ')}.`);
    assert.ok(personaGraph(s.id).nodes.some((n) => n.ring === 'self'));
    // The cartoon's own voice and signature line never name the real person.
    for (const name of expected[s.id]) assert.ok(!p.voice.includes(name) && !p.signature.includes(name) && !s.intro.includes(name), `${s.id} voice`);
  }
  assert.match(SHARK_DISCLAIMER, /^A simulation for a class project\. Not affiliated with or endorsed by the people named; nothing here is a real statement by them\.$/);
  // Shared deals and each investor's part in them come from edges, not from code.
  const ring = (id) => sharkPersona(id).deals.find((d) => d.id === 'deal_doorbot');
  assert.equal(ring('bucks').stance, 'offer_declined');
  assert.equal(ring('snarks').stance, 'passed');
  assert.deepEqual(ring('parks').shared_with.sort(), ['Bucks', 'Snarks', 'Sparks']);
  assert.equal(sharkPersona('sparks').deals.find((d) => d.id === 'deal_fizzics').stance, 'passed');
  assert.equal(sharkPersona('parks').deals.find((d) => d.id === 'deal_fizzics').stance, 'backed');
  // Change the graph and the persona changes with it.
  const g = clone(graphJson);
  g.nodes.find((n) => n.id === 'hate_no_way_back').label = 'No route home for the cash';
  assert.ok(personaText('bucks', g).includes('No route home for the cash'));
  assert.throws(() => sharkPersona('nobody'), /no Shark/);
});

// ---------- the three lenses ----------

test('there are exactly three lenses, desirability, viability and feasibility, and the total is out of 30', () => {
  assert.deepEqual(LENS_IDS, ['desirability', 'viability', 'feasibility']);
  assert.equal(TOTAL_MAX, 30);
  assert.deepEqual(LENS_FRAMEWORKS.map((l) => l.id), LENSES.map((l) => l.id));
  for (const l of LENS_FRAMEWORKS) for (const band of ['low', 'mid', 'high']) assert.ok(l.anchors[band].length > 20, `${l.id} ${band}`);
  const text = frameworksText();
  for (const l of LENS_FRAMEWORKS) assert.ok(text.includes(l.label.toUpperCase()));
  assert.match(text, /out of 30/);
  assert.ok(!/drucker|boden|market need|novelty/i.test(text), 'no trace of the removed lenses');
  assert.ok(!/drucker|boden|market_need|novelty/.test(JSON.stringify(Object.keys(SharkEvalOutput.shape.evaluations.element.shape))), 'the reply schema has no removed fields');
  // Each Shark is decisive on its own lens.
  assert.deepEqual(Object.fromEntries(TANK_SHARKS.map((s) => [s.id, s.home])), { parks: ['desirability'], bucks: ['viability'], sparks: ['desirability'], snarks: ['feasibility'] });
  for (const id of ['tank_shark', 'tank_recommend']) {
    const prompt = fs.readFileSync(`${__dirname}/../prompts/${id}.v2.0.md`, 'utf8');
    assert.ok(!/drucker|boden|five lenses|out of 50|50 points/i.test(prompt.split('---')[2]), `${id} v2.0 body`);
  }
});

test('rankPanel: three lens averages to one decimal, a subtotal out of 30, the Contrarian\'s penalty and a floor of 0', () => {
  const evs = [
    ev('parks', 'a', [7, 7, 7]), ev('bucks', 'a', [7, 5, 6]), ev('sparks', 'a', [9, 8, 8]), ev('snarks', 'a', [7, 7, 7], { generic_penalty: 2, stance: 'out' }),
    ev('parks', 'b', [1, 1, 1], { generic_penalty: 9, stance: 'out' }), ev('snarks', 'b', [1, 1, 1], { generic_penalty: 10, stance: 'out' }),
  ];
  const [first, last] = rankPanel(evs, ['b', 'a']);
  assert.equal(first.idea_id, 'a');
  assert.deepEqual(first.lens, { desirability: 7.5, viability: 6.8, feasibility: 7 });
  assert.equal(first.subtotal, 21.3);
  assert.equal(first.penalty, 2);
  assert.equal(first.total, 19.3);
  assert.deepEqual([first.ins, first.outs], [3, 1]);
  assert.equal(last.subtotal, 3);
  assert.equal(last.penalty, 10, 'only the Contrarian\'s penalty counts');
  assert.equal(last.total, 0, 'never below 0');
  assert.ok(rankPanel([ev('parks', 'x', [10, 10, 10])], ['x'])[0].total <= TOTAL_MAX);
});

test('rankPanel: ties go to the smaller penalty, then to fewer outs, then to the order shown', () => {
  const byPenalty = rankPanel([ev('snarks', 'x', [8, 8, 8], { generic_penalty: 3 }), ev('snarks', 'y', [7, 7, 7])], ['x', 'y']);
  assert.deepEqual(byPenalty.map((r) => r.idea_id), ['y', 'x']);
  const byOuts = rankPanel([ev('parks', 'x', [5, 5, 5], { stance: 'out' }), ev('parks', 'y', [5, 5, 5])], ['x', 'y']);
  assert.deepEqual(byOuts.map((r) => r.idea_id), ['y', 'x']);
  const byOrder = rankPanel([ev('parks', 'x', [5, 5, 5]), ev('parks', 'y', [5, 5, 5])], ['x', 'y']);
  assert.deepEqual(byOrder.map((r) => r.idea_id), ['x', 'y']);
});

test('findSplits: gaps of 3 or more, biggest first, with the lowest and highest Shark named', () => {
  const evs = [ev('parks', 'a', [5, 7, 7]), ev('bucks', 'a', [6, 2, 4]), ev('sparks', 'a', [7, 8, 7]), ev('snarks', 'a', [5, 8, 6])];
  const splits = findSplits(evs);
  assert.deepEqual(splits.map((x) => [x.lens, x.gap]), [['viability', 6], ['feasibility', 3]]);
  assert.deepEqual(splits[0].low, { shark_id: 'bucks', score: 2 });
  assert.deepEqual(splits[0].high, { shark_id: 'sparks', score: 8 }, 'first on the roster among equals');
  assert.deepEqual(findSplits([ev('parks', 'a', [5, 5, 5]), ev('bucks', 'a', [7, 7, 7])]), []);
  assert.deepEqual(stanceSplits(rankPanel([...evs.slice(0, 3), { ...evs[3], stance: 'out' }], ['a'])).map((r) => r.idea_id), ['a']);
  assert.equal(SPLITS_SHOWN, 3, 'the screen shows three before "Show all"');
});

// ---------- the three call-outs ----------

test('the call-outs on a known panel: most novel, most practical, most integrated', () => {
  // desirability, viability, feasibility
  const evs = [ev('parks', 'a', [9, 4, 5]), ev('parks', 'b', [6, 8, 9]), ev('parks', 'c', [7, 7, 7]), ev('parks', 'k', [8, 9, 9])];
  const ranking = rankPanel(evs, ['a', 'b', 'c', 'k']);
  const novelty = { points: { a: { index: 90.4 }, b: { index: 60 }, c: { index: 40 }, k: { index: 20 } } };
  assert.equal(practicality(ranking.find((r) => r.idea_id === 'b')), 8.5);
  assert.deepEqual(weakestLens(ranking.find((r) => r.idea_id === 'a')), { lens: 'viability', value: 4 });
  // k is the control: the yardstick is left out, though it would have won two of the three.
  assert.deepEqual(calloutsFor(ranking, novelty, 'k'), [
    { id: 'most_novel', idea_id: 'a', value: 90 },
    { id: 'most_practical', idea_id: 'b', value: 8.5 },
    { id: 'most_integrated', idea_id: 'c', value: 7 },
  ]);
  assert.deepEqual(calloutsFor(ranking, novelty, null).map((c) => c.idea_id), ['a', 'k', 'k'], 'with no control, every idea judged is a candidate');
  assert.deepEqual(calloutsFor(ranking, null, 'k').map((c) => c.id), ['most_practical', 'most_integrated'], 'most novel needs a measurement');
  assert.deepEqual(calloutsFor(rankPanel([evs[3]], ['k']), novelty, 'k').map((c) => c.idea_id), ['k', 'k', 'k'], 'a control judged alone is all there is');
  assert.deepEqual(calloutsFor([], novelty), []);
  // A tie goes to the idea ranked higher...
  const tied = rankPanel([ev('parks', 'x', [9, 7, 7]), ev('parks', 'y', [7, 7, 7])], ['y', 'x']);
  assert.equal(calloutsFor(tied, null).find((c) => c.id === 'most_practical').idea_id, 'x');
  // ...unless that idea already has a call-out: then the tie goes to one that has none.
  const spread = { points: { x: { index: 80 }, y: { index: 50 } } };
  assert.deepEqual(calloutsFor(tied, spread).map((c) => c.idea_id), ['x', 'y', 'x']);

  // The helper the Plan screen uses: the same three, with the idea and the number in words.
  const s = { ideas: ['a', 'b', 'c', 'k'].map((id) => ({ id, name: `Idea ${id.toUpperCase()}` })), novelty, panel: { option_ids: ['a', 'b', 'c', 'k'], control_id: 'k', evaluations: evs, ranking, splits: [], callouts: calloutsFor(ranking, novelty, 'k'), lens_count: 3, recommendation: { idea_id: ranking[0].idea_id, rationale: 'r' } } };
  assert.deepEqual(panelCallouts(s).map((c) => [c.label, c.idea.name, c.reading]), [
    ['Most novel', 'Idea A', 'novelty index 90 of 100'],
    ['Most practical', 'Idea B', 'feasibility and viability average 8.5 of 10'],
    ['Most integrated', 'Idea C', 'weakest lens: desirability, 7.0 of 10'],
  ]);
  assert.deepEqual(panelCallouts({ ideas: [], novelty: null, panel: null }), []);
});

test('an old five-lens panel still loads: the extra lenses are ignored and it is ranked again out of 30', () => {
  const old = (shark_id, idea_id, [d, f, v, m, n], extra = {}) => ({ shark_id, idea_id, scores: { desirability: d, feasibility: f, viability: v, market_need: m, novelty: n }, why: { desirability: 'd', feasibility: 'f', viability: 'v', market_need: 'm', novelty: 'n' }, drucker_source: 'process_need', boden_level: 'exploratory', generic_penalty: 0, stance: 'in', verdict: 'An old verdict.', question: 'An old question?', ...extra });
  const evaluations = [
    old('parks', 'a', [5, 5, 5, 10, 10]), old('snarks', 'a', [5, 5, 5, 10, 10]),
    old('parks', 'b', [8, 8, 8, 2, 2]), old('snarks', 'b', [8, 7, 8, 2, 2], { generic_penalty: 1 }),
  ];
  const panel = {
    option_ids: ['a', 'b'], control_id: null, evaluations,
    ranking: [{ idea_id: 'a', lens: { desirability: 5, feasibility: 5, viability: 5, market_need: 10, novelty: 10 }, subtotal: 35, penalty: 0, total: 35, ins: 2, outs: 0 }, { idea_id: 'b', lens: { desirability: 8, feasibility: 7.5, viability: 8, market_need: 2, novelty: 2 }, subtotal: 27.5, penalty: 1, total: 26.5, ins: 2, outs: 0 }],
    splits: [{ idea_id: 'a', lens: 'novelty', low: { shark_id: 'parks', score: 1 }, high: { shark_id: 'snarks', score: 9 }, gap: 8 }],
    recommendation: { idea_id: 'a', rationale: 'The old pick.' }, provider: null, model: 'demo', demo: true, created_at: '2026-12-08T00:00:00.000Z',
  };
  const s = { ideas: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], novelty: { points: { a: { index: 80 }, b: { index: 50 } } }, panel };
  const now = readPanel(s);
  assert.equal(now.lens_count, 3);
  for (const r of now.ranking) {
    assert.deepEqual(Object.keys(r.lens), ['desirability', 'viability', 'feasibility']);
    assert.ok(r.total <= 30 && r.subtotal <= 30, `${r.idea_id} ${r.total}`);
  }
  assert.deepEqual(now.ranking.map((r) => [r.idea_id, r.total]), [['b', 22.5], ['a', 15]]);
  assert.ok(now.splits.every((x) => LENS_IDS.includes(x.lens)), 'no split on a removed lens');
  for (const e of now.evaluations) assert.deepEqual(Object.keys(e.scores), ['desirability', 'viability', 'feasibility']);
  assert.equal(now.evaluations[0].verdict, 'An old verdict.');
  assert.deepEqual(now.callouts.map((c) => [c.id, c.idea_id]), [['most_novel', 'a'], ['most_practical', 'b'], ['most_integrated', 'b']]);
  assert.equal(now.recommendation.idea_id, 'b', 'the pick follows the new ranking');
  assert.match(now.recommendation.rationale, /earlier set of five lenses/);
  assert.equal(panel.ranking[0].total, 35, 'the stored panel is not changed');
  assert.equal(panelCallouts(s).length, 3);
  // A current panel comes back as it is; so does an old one whose top idea did not change.
  assert.equal(upgradePanel(now, s.novelty), now);
  const same = upgradePanel({ ...panel, evaluations: evaluations.map((e) => (e.idea_id === 'a' ? { ...e, scores: { ...e.scores, desirability: 10, viability: 10, feasibility: 10 } } : e)) }, s.novelty);
  assert.equal(same.recommendation.rationale, 'The old pick.');
  // The fixture session is a three-lens panel with call-outs.
  const fx = fixtureSession('fx').panel;
  assert.equal(fx.lens_count, 3);
  assert.ok(fx.ranking.every((r) => r.total <= TOTAL_MAX) && fx.callouts.length === 3);
});

// ---------- one Shark's reply ----------

test('a Shark\'s reply is checked, and only the Contrarian can take points off', () => {
  const s = homeSession();
  const { options } = panelOptions(s);
  const reply = demoSharkReply(s, 'bucks', options);
  assert.equal(checkSharkReply(reply, options.length, false), null);
  const stored = toEvaluations('bucks', { evaluations: reply.evaluations.map((e) => ({ ...e, generic_penalty: 7 })) }, options.map((i) => i.id));
  assert.ok(stored.every((e) => e.generic_penalty === 0));
  assert.deepEqual(stored.map((e) => e.idea_id), options.map((i) => i.id));
  assert.deepEqual(Object.keys(stored[0].scores), ['desirability', 'viability', 'feasibility']);
  assert.equal(checkSharkReply({ evaluations: reply.evaluations.map((e) => ({ ...e, generic_penalty: 99 })) }, options.length, false), null, 'ignored for other Sharks');
  assert.match(checkSharkReply({ evaluations: reply.evaluations.map((e) => ({ ...e, generic_penalty: 99 })) }, options.length, true), /generic_penalty is 99/);
  assert.match(checkSharkReply({ evaluations: reply.evaluations.slice(1) }, options.length, false), /missing: 1/);
  assert.match(checkSharkReply({ evaluations: [...reply.evaluations, reply.evaluations[0]] }, options.length, false), /more than once: 1/);
  assert.match(checkSharkReply({ evaluations: reply.evaluations.map((e, k) => (k ? e : { ...e, viability: 11 })) }, options.length, false), /viability is 11/);
});

test('the options are the kept ideas plus the most typical obvious idea as a control', () => {
  const s = homeSession();
  const withControl = panelOptions(s);
  assert.deepEqual(withControl.options.map((i) => i.name), ['Doorstep Nudge', 'Pantry Sentinel', 'Sleepy Owl', 'Filter Friend', 'Smart Air Purifier']);
  assert.equal(withControl.control.name, 'Smart Air Purifier', 'the baseline idea nearest the centre');
  assert.equal(panelOptions(s, false).control, null);
  assert.equal(panelOptions(s, false).options.length, 4);
  s.ideas.find((i) => i.id === 'p4').shortlisted = false;
  s.ideas.find((i) => i.id === 'b1').shortlisted = true;
  assert.equal(panelOptions(s).control, null, 'not added twice');
  assert.equal(panelOptions(s).options.length, 4);
  for (const i of s.ideas) i.shortlisted = false;
  assert.throws(() => panelOptions(s), /Shortlist at least one idea/);
});

// ---------- sample mode ----------

test('the sample Sharks read an idea as home AI hardware', () => {
  const s = homeSession();
  const read = (id) => readIdea(s.ideas.find((i) => i.id === id), s);
  const nudge = read('p1');
  assert.deepEqual(nudge.senses, ['radar', 'motion sensor']);
  assert.ok(!nudge.camera && nudge.noCamera && nudge.local && !nudge.cloud && nudge.shows && nudge.daily, 'no camera, on the device, visible, daily');
  assert.equal(nudge.who, 'renters');
  assert.equal(nudge.power, 'mains');
  const pantry = read('p2');
  assert.ok(pantry.camera && pantry.cloud && !pantry.subscription && pantry.pitchWords > 22);
  assert.match(pantry.claim, /spoil/);
  assert.match(pantry.install, /wall-mount|screw/);
  const owl = read('p3');
  assert.ok(owl.mic && owl.local && owl.delight && owl.acts.includes('fan') && owl.acts.includes('motor'));
  assert.equal(owl.power, 'battery');
  assert.equal(owl.who, 'new parents');
  const filter = read('p4');
  assert.ok(filter.subscription && /filter/.test(filter.upkeep));
  assert.equal(clusterLabel(s.ideas.filter((i) => i.set === 'baseline').map((i) => i.name)).label, 'smart air purifier');
});

test('the sample Sharks satisfy the schema, judge in their own styles, disagree, and punish the control', () => {
  const s = homeSession();
  const { options, control } = panelOptions(s);
  const ids = options.map((i) => i.id);
  const evaluations = TANK_SHARKS.flatMap((sh) => {
    const reply = SharkEvalOutput.parse(demoSharkReply(s, sh.id, options));
    assert.equal(checkSharkReply(reply, options.length, sh.contrarian), null, sh.id);
    assert.deepEqual(reply, demoSharkReply(s, sh.id, options), 'deterministic');
    for (const e of reply.evaluations) {
      assert.ok(e.verdict.includes(options[e.option - 1].name), `${sh.id} verdict names the idea`);
      assert.ok(!/undefined|NaN|\bnull\b/.test(JSON.stringify(e)), `${sh.id} has no holes`);
      assert.ok(!/\bherbs?\b|\bpots?\b|water|\bplants?\b|windowsill|\bsoil\b/i.test(JSON.stringify(e)), `${sh.id} has no herb-pot wording`);
      assert.ok(!/!/.test(JSON.stringify(e)), `${sh.id} has no exclamation marks`);
      for (const name of sh.modelled_on) assert.ok(!JSON.stringify(e).includes(name) && !JSON.stringify(e).includes(name.split(' ').pop()), `${sh.id} never names ${name}`);
      if (!sh.contrarian) assert.equal(e.generic_penalty, 0);
    }
    return toEvaluations(sh.id, reply, ids);
  });
  const of = (shark, id) => evaluations.find((e) => e.shark_id === shark && e.idea_id === id);
  // Parks: a product shown working in one sentence is in; one that takes a paragraph is out.
  assert.ok(of('parks', 'p1').scores.desirability >= 8 && of('parks', 'p1').stance === 'in');
  assert.ok(of('parks', 'p2').scores.desirability <= 4 && of('parks', 'p2').stance === 'out');
  // Bucks: a subscription and a repeat purchase bring the money back; a free cloud does not.
  assert.ok(of('bucks', 'p4').scores.viability >= 8 && of('bucks', 'p4').stance === 'in');
  assert.ok(of('bucks', 'p2').scores.viability <= 4 && /cloud/.test(of('bucks', 'p2').why.viability));
  // Sparks: a named buyer and a product that is easy to trust; not a camera that reports to the cloud.
  assert.ok(of('sparks', 'p1').scores.desirability >= 8);
  assert.ok(of('sparks', 'p2').scores.desirability <= 4 && of('sparks', 'p2').stance === 'out');
  // Snarks: a claim the device has to prove fails on feasibility, however new the idea is.
  assert.ok(of('snarks', 'p2').scores.feasibility <= 4 && of('snarks', 'p2').stance === 'out');
  assert.match(of('snarks', 'p2').verdict, /the record I am modelled on/);
  assert.equal(of('snarks', 'p1').stance, 'in');
  for (const e of evaluations.filter((x) => x.shark_id === 'snarks')) assert.match(e.verdict, /^(Resembles|Nothing I can name)/, 'Snarks names what it resembles');

  const ranking = rankPanel(evaluations, ids);
  const splits = findSplits(evaluations);
  assert.ok(ranking.every((r) => r.total >= 0 && r.total <= 30), 'totals are out of 30');
  assert.ok(splits.length >= 3, `${splits.length} splits`);
  assert.ok(new Set(splits.map((x) => x.lens)).size >= 2, 'the Sharks split on more than one lens');
  const last = ranking[ranking.length - 1];
  assert.equal(last.idea_id, control.id, 'the control ranks last');
  assert.ok(last.penalty >= 8, `penalty ${last.penalty}`);
  assert.ok(ranking[0].total - last.total >= 8, `${ranking[0].total} against ${last.total}`);
  assert.ok(stanceSplits(ranking).length >= 2, 'more than one option splits the panel on in or out');
  const totals = ranking.map((r) => r.total);
  assert.equal(new Set(totals).size, totals.length, 'no two ideas tie');
  const verdicts = evaluations.map((e) => e.verdict);
  assert.equal(new Set(verdicts).size, verdicts.length, 'no two verdicts are the same sentence');
  for (const sh of TANK_SHARKS) {
    const lines = evaluations.filter((e) => e.shark_id === sh.id).map((e) => LENS_IDS.map((l) => e.scores[l]).join());
    assert.ok(new Set(lines).size >= lines.length - 1, `${sh.id} does not repeat a score line`);
  }
  const callouts = calloutsFor(ranking, s.novelty, control.id);
  assert.deepEqual(callouts.map((c) => c.id), ['most_novel', 'most_practical', 'most_integrated']);
  assert.equal(callouts[0].idea_id, 'p3', 'the highest novelty index');
  assert.ok(callouts.every((c) => c.idea_id !== control.id));

  const rec = RecommendationOutput.parse(demoRecommendation(s, { ranking, evaluations, splits, controlId: control.id, callouts }));
  assert.ok(rec.rationale.length > 80 && !rec.rationale.startsWith(s.ideas.find((i) => i.id === ranking[0].idea_id).name));
  assert.ok(!/novelty \(|market need/i.test(rec.rationale));
  const flipped = [last, ...ranking.slice(0, -1)];
  assert.match(demoRecommendation(s, { ranking: flipped, evaluations, splits, controlId: control.id }).rationale, /did not beat the obvious answer/);
});

test('the Contrarian\'s penalty rises steeply as the novelty index falls', () => {
  assert.equal(demoPenalty(96), 0);
  assert.equal(demoPenalty(70), 0);
  assert.ok(demoPenalty(45) >= 4 && demoPenalty(45) <= 6);
  assert.ok(demoPenalty(20) >= 8, 'a typical baseline idea');
  assert.equal(demoPenalty(5), 10);
  const { ranking } = samplePanel();
  assert.ok(ranking.find((r) => r.idea_id === 'p4').penalty >= 4, 'a familiar product with one twist loses points');
  assert.equal(ranking.find((r) => r.idea_id === 'p3').penalty, 0);
});

test('the sample Sharks work without novelty numbers, with a single option and on the fixture session', () => {
  const s = homeSession();
  s.novelty = null;
  const one = panelOptions(s, false).options.slice(0, 1);
  for (const sh of TANK_SHARKS) assert.equal(checkSharkReply(SharkEvalOutput.parse(demoSharkReply(s, sh.id, one)), 1, sh.contrarian), null);
  const evaluations = TANK_SHARKS.flatMap((sh) => toEvaluations(sh.id, demoSharkReply(s, sh.id, one), [one[0].id]));
  const ranking = rankPanel(evaluations, [one[0].id]);
  assert.match(demoRecommendation(s, { ranking, evaluations, splits: findSplits(evaluations), controlId: null }).rationale, /only idea judged/);
  assert.deepEqual(calloutsFor(ranking, null).map((c) => c.id), ['most_practical', 'most_integrated']);
  // Whatever the example brief currently is, the sample Sharks give a full, valid panel for it.
  const fx = fixtureSession('fx');
  const { options } = panelOptions(fx);
  for (const sh of TANK_SHARKS) {
    const reply = SharkEvalOutput.parse(demoSharkReply(fx, sh.id, options));
    assert.equal(checkSharkReply(reply, options.length, sh.contrarian), null, sh.id);
    assert.ok(!/undefined|NaN|\bnull\b/.test(JSON.stringify(reply)), `${sh.id} has no holes`);
  }
});

test('progress is read from the session events', () => {
  const at = new Date().toISOString();
  const events = [{ at, type: 'panel_started', detail: { run: 'r1', option_ids: ['a', 'b'] } }, { at, type: 'panel_shark_done', detail: { run: 'r1', shark_id: 'parks' } }];
  const p = panelProgress({ events });
  assert.ok(p.running && !p.recommending);
  assert.deepEqual(p.done, ['parks']);
  assert.equal(p.option_count, 2);
  for (const id of ['bucks', 'sparks', CONTRARIAN_ID]) events.push({ at, type: 'panel_shark_done', detail: { run: 'r1', shark_id: id } });
  assert.ok(panelProgress({ events }).recommending);
  assert.equal(panelProgress({ events: [...events, { at, type: 'panel_judged', detail: { run: 'r1' } }] }).running, false);
  assert.equal(panelProgress({ events }, Date.now() + 16 * 60 * 1000).running, false, 'a lost run goes stale');
  assert.equal(panelProgress({ events: [] }).running, false);
});

// ---------- the case books, the rules, retrieval and the stricter reply checks ----------

const caseBookJson = require('../config/tank/shark-cases.json');
const { validateCaseBook, loadCaseBook, sharkRecord, relevantCases, recordText, firedRules, caseStats, CASE_TAGS } = require('../src/lib/tank/sharkCases.ts');
const { ideaFeatures, RULE_FEATURE_IDS, shelfPrice, partsCost } = require('../src/lib/tank/ideaReading.ts');
const { VERDICT_MIN_WORDS, GENERIC_INDEX } = require('../src/lib/tank/panel.ts');
const ALL_NAMES = TANK_SHARKS.flatMap((s) => s.modelled_on);

test('every Shark has a sourced case book of real decisions, and every graph deal is in it', () => {
  assert.deepEqual(validateCaseBook(caseBookJson), []);
  const book = loadCaseBook();
  assert.equal(book.meta.grounded, true);
  assert.equal(book.meta.disclaimer, SHARK_DISCLAIMER);
  for (const c of book.cases) {
    assert.ok(isSourceUrl(c.source), `${c.id} has a source URL`);
    assert.ok(['backed', 'passed', 'offer_declined', 'lost_out'].includes(c.decision), c.id);
    assert.ok(c.tags.length && c.tags.every((t) => CASE_TAGS.includes(t)), `${c.id} tags`);
    assert.ok(!/["“”]/.test(c.reason), `${c.id} paraphrases, never quotes`);
  }
  for (const s of TANK_SHARKS) {
    const rec = sharkRecord(s.id);
    assert.ok(rec.cases.length >= 12 && rec.cases.length <= 30, `${s.id} has ${rec.cases.length} cases`);
    assert.ok(rec.cases.every((c) => s.modelled_on.some((n) => c.investor.includes(n))), `${s.id}'s cases are its own investors' decisions`);
    assert.ok(rec.cases.some((c) => c.decision === 'backed') && rec.cases.some((c) => c.decision !== 'backed'), `${s.id} has deals made and passed`);
    assert.ok(rec.cases.filter((c) => c.tags.some((t) => ['hardware', 'gadget', 'smart-home', 'consumer-tech', 'subscription', 'e-commerce'].includes(t))).length >= 8, `${s.id} leans to tech and e-commerce`);
  }
  // The 22 deals in the knowledge graph are kept, once for each Shark that dealt with them.
  for (const e of graphJson.edges.filter((x) => x.rel === 'MADE_DEAL')) assert.ok(book.cases.some((c) => c.shark === e.from && c.graph_deal === e.to && c.decision === e.stance), `${e.from} ${e.to}`);
  assert.ok(caseStats().cases >= 60 && caseStats().sources >= 30);
});

test('every rule links to at least one of its own Shark\'s cases, on a known feature, 3 to 5 per lens', () => {
  const book = loadCaseBook();
  for (const r of book.rules) {
    assert.ok(r.cases.length >= 1, `${r.id} links to a case`);
    for (const id of r.cases) assert.equal(book.cases.find((c) => c.id === id)?.shark, r.shark, `${r.id} -> ${id}`);
    assert.ok(RULE_FEATURE_IDS.includes(r.feature), `${r.id} feature`);
    assert.ok(r.effect !== 0 && Math.abs(r.effect) <= 3);
  }
  for (const s of TANK_SHARKS) for (const lens of LENS_IDS) {
    const n = book.rules.filter((r) => r.shark === s.id && r.lens === lens).length;
    assert.ok(n >= 3 && n <= 5, `${s.id} ${lens}: ${n} rules`);
  }
  for (const q of book.questions) assert.match(q.pattern, /\?$/);
  // A broken book is reported in words.
  const bad = clone(caseBookJson);
  delete bad.cases[0].source;
  bad.rules[0].cases = [];
  bad.rules[1].feature = 'mind_reading';
  bad.rules[2].cases = [bad.cases.find((c) => c.shark !== bad.rules[2].shark).id];
  const problems = validateCaseBook(bad);
  assert.ok(problems.some((p) => /has no source URL/.test(p)));
  assert.ok(problems.some((p) => /links to no case/.test(p)));
  assert.ok(problems.some((p) => /unknown feature "mind_reading"/.test(p)));
  assert.ok(problems.some((p) => /not one of its own Shark's cases/.test(p)));
});

test('retrieval finds the cases most like an AI device, and the record block reads as the cartoon\'s rules', () => {
  const s = homeSession();
  const read = (id) => readIdea(s.ideas.find((i) => i.id === id), s);
  const products = (shark, ids) => relevantCases(shark, ids.map(read)).map((x) => x.case.product);
  // A cloud camera that claims to spot spoiled food: Snarks recalls the unproven sensors and the capital-hungry camera.
  const pantry = products('snarks', ['p2']);
  assert.equal(pantry.length, 5);
  assert.ok(pantry.some((p) => ['SmartPlate', 'Breathometer', 'DoorBot (later Ring)'].includes(p)), pantry.join(', '));
  // A filter on a subscription: Bucks recalls the filter royalty and the subscription that paid.
  assert.ok(products('bucks', ['p4']).some((p) => ['Woosh', 'GrooveBook'].includes(p)));
  // Retrieval explains itself.
  const top = relevantCases('snarks', [read('p2')])[0];
  assert.ok(top.score > 0 && (top.tags.length || top.rules.length));
  for (const sh of TANK_SHARKS) {
    const text = recordText(sh.id, [read('p1'), read('p2')]);
    assert.match(text, /^YOUR RECORD/);
    for (const lens of ['Desirability:', 'Viability:', 'Feasibility:']) assert.ok(text.includes(lens));
    assert.ok(sharkRecord(sh.id).rules.every((r) => text.includes(r.rule)), `${sh.id} record lists every rule`);
    assert.ok(!/\bI am (Lori|Kevin|Barbara|Daymond|Mark)\b|\bmy (deal|investment) in\b/.test(text), `${sh.id} record never speaks as the person`);
  }
  // Features come from the idea's text.
  assert.ok(ideaFeatures(read('p2')).has('cloud_camera') && ideaFeatures(read('p2')).has('safety_claim'));
  assert.ok(ideaFeatures(read('p4')).has('repeat_revenue') && !ideaFeatures(read('p4')).has('one_time_purchase'));
  assert.ok(firedRules('bucks', read('p4')).some((r) => r.feature === 'repeat_revenue'));
  assert.deepEqual(shelfPrice('First batch of 300 units for under SGD 12,000. Retail price SGD 59 to 89.'), { currency: 'SGD', low: 59, high: 89 });
  assert.equal(shelfPrice('no price'), null);
  assert.equal(partsCost(['Load cell and circuit board', 'Silicone top mat']), 12);
});

test('the sample Sharks differ for their own reasons, cite their own cases, and never speak as the real person', () => {
  for (const s of [homeSession(), fixtureSession('fx')]) {
    const { options, control } = panelOptions(s);
    const ids = options.map((i) => i.id);
    const novelty = options.map((i) => s.novelty?.points[i.id]?.index ?? null);
    const replies = Object.fromEntries(TANK_SHARKS.map((sh) => [sh.id, demoSharkReply(s, sh.id, options)]));
    for (const sh of TANK_SHARKS) {
      // The sample replies pass the same checks a model's reply must pass.
      assert.equal(checkSharkReply(replies[sh.id], options.length, sh.contrarian, novelty), null, sh.id);
      for (const e of replies[sh.id].evaluations) {
        const all = JSON.stringify(e);
        for (const name of ALL_NAMES) assert.ok(!all.includes(name) && !all.includes(name.split(' ').pop()), `${sh.id} never names ${name}`);
        assert.ok(!/["“”]/.test(e.verdict), `${sh.id} quotes nobody`);
        assert.ok(!/\b(said|says|told me|in (his|her|their) words)\b/i.test(e.verdict), `${sh.id} claims no one's words`);
        assert.ok(!/\bI am (an investor|a real|the real)\b|\bmy (show|deal|investment)\b/i.test(e.verdict), `${sh.id} speaks as the cartoon`);
        const cited = sharkRecord(sh.id).cases.filter((c) => e.verdict.includes(c.product));
        if (/the record I am modelled on/.test(e.verdict)) assert.ok(cited.length >= 1, `${sh.id} cites a case from its own book: ${e.verdict}`);
      }
    }
    const evaluations = TANK_SHARKS.flatMap((sh) => toEvaluations(sh.id, replies[sh.id], ids));
    const ranking = rankPanel(evaluations, ids);
    for (const id of ids) {
      const evs = evaluations.filter((e) => e.idea_id === id);
      assert.equal(new Set(evs.map((e) => e.verdict)).size, 4, 'four different verdicts');
      assert.ok(new Set(evs.map((e) => LENS_IDS.map((l) => e.scores[l]).join())).size >= 3, 'the Sharks score differently');
      const whys = evs.flatMap((e) => LENS_IDS.map((l) => e.why[l]));
      assert.ok(new Set(whys).size >= whys.length - 2, 'reasons are each Shark\'s own');
    }
    // The four verdicts on the top idea each cite a different case.
    const top = evaluations.filter((e) => e.idea_id === ranking[0].idea_id);
    const cites = top.map((e) => sharkRecord(e.shark_id).cases.filter((c) => e.verdict.includes(c.product)).map((c) => c.product)[0]).filter(Boolean);
    assert.equal(cites.length, 4, top.map((e) => e.verdict).join('\n'));
    assert.equal(new Set(cites).size, 4, cites.join(', '));
    // Useful disagreement: someone is in and someone is out on at least one kept idea, and the panel splits by 3 or more somewhere.
    assert.ok(stanceSplits(ranking.filter((r) => r.idea_id !== control.id)).length >= 1);
    assert.ok(findSplits(evaluations).length >= 2);
    // The baseline control is still punished by Snarks.
    const ctl = evaluations.find((e) => e.idea_id === control.id && e.shark_id === CONTRARIAN_ID);
    assert.ok(ctl.generic_penalty >= 8 && ctl.stance === 'out' && /^Resembles/.test(ctl.verdict));
    assert.equal(ranking[ranking.length - 1].idea_id, control.id);
  }
});

test('a lazy reply goes back once: short verdicts, questions without a question mark, and no penalty on a generic option', () => {
  const good = { option: 1, desirability: 7, desirability_why: 'd', viability: 6, viability_why: 'v', feasibility: 5, feasibility_why: 'f', generic_penalty: 0, stance: 'in', verdict: 'It shows what it does in seconds on a counter. I would put money behind a first batch, so I am in.', question: 'What does one unit cost to land?', suggestion: 'Drop the monthly fee and run the model on the device instead.' };
  const reply = (patch) => ({ evaluations: [{ ...good, ...patch }] });
  assert.equal(checkSharkReply(reply({}), 1, false), null);
  assert.match(checkSharkReply(reply({ verdict: 'accept' }), 1, false), /too short.*two full sentences/);
  assert.match(checkSharkReply(reply({ verdict: 'Offers a robust and reliable solution for every household in the target market today.' }), 1, false), /too short/, 'one sentence is not enough');
  assert.match(checkSharkReply(reply({ verdict: 'Good idea. I am in.' }), 1, false), new RegExp(`at least ${VERDICT_MIN_WORDS} words`));
  assert.match(checkSharkReply(reply({ question: 'is this a practical and scalable solution' }), 1, false), /question mark/);
  // A suggestion names one concrete change, so "Do research" is sent back.
  assert.match(checkSharkReply(reply({ suggestion: 'Do more research.' }), 1, false), /suggestion .* too short.*concrete change/);
  assert.match(checkSharkReply(reply({ suggestion: '' }), 1, false), /suggestion/);
  // The Contrarian may not take nothing off an option inside the baseline cluster; the feedback gives the index.
  assert.match(checkSharkReply(reply({}), 1, true, [20]), /novelty index of 20 of 100/);
  assert.equal(checkSharkReply(reply({ generic_penalty: 8 }), 1, true, [20]), null);
  assert.equal(checkSharkReply(reply({}), 1, true, [GENERIC_INDEX + 1]), null);
  assert.equal(checkSharkReply(reply({}), 1, true, [null]), null, 'not measured: not checked');
  assert.equal(checkSharkReply(reply({}), 1, false, [20]), null, 'only the Contrarian');
});

test('the live prompt v2.3 carries the record, the last round, the judging steps, worked examples and the suggestion', () => {
  // The loader picks the highest version unless prompts/active.json pins one (src/lib/prompts.ts).
  const versions = fs.readdirSync('prompts').map((f) => f.match(/^tank_shark\.v(\d+\.\d+)\.md$/)?.[1]).filter(Boolean).sort((x, y) => Number(x.split('.')[0]) - Number(y.split('.')[0]) || Number(x.split('.')[1]) - Number(y.split('.')[1]));
  assert.equal(versions[versions.length - 1], '2.3');
  assert.ok(!JSON.parse(fs.readFileSync('prompts/active.json', 'utf8')).tank_shark, 'not pinned to an older version');
  const raw = fs.readFileSync('prompts/tank_shark.v2.3.md', 'utf8');
  const p = { system: raw.split('=== USER ===')[0] };
  const render = (t, vars) => t.replace(/\{\{(\w+)\}\}/g, (_, k) => {
    assert.ok(k in vars, `{{${k}}} is provided by panelServer`);
    return vars[k];
  });
  const at = (t) => p.system.indexOf(t);
  assert.ok(at('{{record}}') > at('{{persona}}') && at('{{record}}') < at('HOW TO JUDGE'), 'the record sits just before the steps');
  assert.ok(at('{{last_round}}') > at('{{record}}') && at('{{last_round}}') < at('HOW TO JUDGE'), 'the last round sits just before the steps');
  assert.match(p.system, /at most one case per verdict/);
  assert.match(p.system, /WORKED EXAMPLES/);
  for (const n of ['Parks', 'Bucks', 'Sparks', 'Snarks']) assert.ok(p.system.includes(`- ${n} (example`), n);
  // 2.2: each Shark suggests the one change that would raise its lowest score, and each example shows one.
  assert.match(p.system, /8\. Suggestion: the one change to THIS product that would raise your lowest score/);
  assert.equal((p.system.match(/Suggestion: "/g) ?? []).length, 4);
  assert.ok(fs.readFileSync('prompts/tank_shark.v2.2.md', 'utf8').includes('version: 2.2'), '2.2 is kept');
  const vars = { shark_name: 'Snarks', shark_role: 'Contrarian Shark', modelled_on: 'Mark Cuban', persona: personaText('snarks'), record: recordText('snarks', []), home_lenses: 'Feasibility', penalty_rule: 'x', frameworks: frameworksText(), brief: 'b', options: 'o', count: '1', evidence: '', last_round: '' };
  assert.ok(render(p.system, vars).includes('YOUR RECORD'));
  assert.ok(fs.readFileSync('prompts/tank_shark.v2.0.md', 'utf8').includes('version: 2.0'), 'the old version is kept');
});

test('the import script refuses unsourced rows and reports what it would add', async () => {
  const { TAGS, toCase, mergeCases, parseCsv } = await import('../scripts/import-shark-cases.mjs');
  assert.deepEqual([...TAGS].sort(), [...CASE_TAGS].sort(), 'the script and the app agree on the tags');
  const rows = parseCsv(fs.readFileSync('config/tank/shark-cases.example.csv', 'utf8'));
  assert.equal(rows.length, 3);
  assert.match(rows[0].terms, /\$500,000 for 15%/, 'quoted commas survive');
  const { book, report } = mergeCases(clone(caseBookJson), rows);
  assert.equal(report.added.length, 3);
  assert.equal(report.refused.length, 0);
  assert.deepEqual(validateCaseBook(book), [], 'the merged book is still valid');
  assert.equal(mergeCases(book, rows).report.skipped.length, 3, 'a second import skips what is there');
  assert.match(toCase({ ...rows[0], source: '' }).problems.join(), /no source URL/);
  assert.match(toCase({ ...rows[0], decision: 'maybe' }).problems.join(), /decision/);
  assert.equal(caseBookJson.cases.length, loadCaseBook().cases.length, 'nothing was written');
});
