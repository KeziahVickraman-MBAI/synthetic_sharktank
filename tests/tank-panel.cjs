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
  // A tie goes to the idea ranked higher.
  const tied = rankPanel([ev('parks', 'x', [9, 7, 7]), ev('parks', 'y', [7, 7, 7])], ['y', 'x']);
  assert.equal(calloutsFor(tied, null).find((c) => c.id === 'most_practical').idea_id, 'x');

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
