/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// Stage 6: the Shark knowledge graph, the frameworks, the panel arithmetic and the scripted demo Sharks.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const graphJson = require('../config/tank/shark-graph.json');
const { TANK_SHARKS } = require('../config/tank/sharks.ts');
const { LENS_FRAMEWORKS, DRUCKER, BODEN, frameworksText } = require('../config/tank/frameworks.ts');
const { loadGraph, validateGraph, sharkPersona, personaText, personaGraph, graphStats } = require('../src/lib/tank/sharks.ts');
const { rankPanel, findSplits, toEvaluations, checkSharkReply, panelOptions, stanceSplits, panelProgress, CONTRARIAN_ID } = require('../src/lib/tank/panel.ts');
const { demoSharkReply, demoRecommendation, demoPenalty, clusterLabel } = require('../src/lib/tank/demo/panel.ts');
const { fixtureSession } = require('../src/lib/tank/demo/fixture.ts');
const { SharkEvalOutput, RecommendationOutput, LENSES, DRUCKER_SOURCES, BODEN_LEVELS } = require('../src/lib/tank/types.ts');

const clone = (v) => JSON.parse(JSON.stringify(v));
const ev = (shark_id, idea_id, scores, extra = {}) => ({ shark_id, idea_id, scores: { desirability: scores[0], feasibility: scores[1], viability: scores[2], market_need: scores[3], novelty: scores[4] }, why: {}, drucker_source: 'none', boden_level: 'derivative', generic_penalty: 0, stance: 'in', verdict: '', question: '', ...extra });

test('the knowledge graph is valid, fictional, and every edge joins nodes that exist', () => {
  assert.deepEqual(validateGraph(graphJson), []);
  const g = loadGraph();
  assert.equal(g.meta.fictional, true);
  const ids = new Set(g.nodes.map((n) => n.id));
  for (const e of g.edges) assert.ok(ids.has(e.from) && ids.has(e.to), `${e.from} -> ${e.to}`);
  for (const d of g.nodes.filter((n) => n.type === 'past_deal')) assert.equal(d.fictional, true, d.id);
  for (const type of ['shark', 'expertise', 'investment_style', 'past_deal', 'pet_hate']) assert.ok(g.nodes.some((n) => n.type === type), type);
  for (const rel of ['HAS_EXPERTISE', 'INVESTS_LIKE', 'MADE_DEAL', 'HATES', 'TAUGHT', 'USED', 'SHAPED', 'CLASHES_WITH']) assert.ok(g.edges.some((e) => e.rel === rel), rel);
  assert.ok(graphStats().shared >= 3, 'some nodes are shared by two Sharks');
});

test('a broken graph is reported in words', () => {
  const dangling = clone(graphJson);
  dangling.edges.push({ from: 'parks', to: 'exp_missing', rel: 'HAS_EXPERTISE' });
  assert.ok(validateGraph(dangling).some((p) => /does not exist/.test(p)));
  const thin = clone(graphJson);
  thin.edges = thin.edges.filter((e) => !(e.from === 'bucks' && e.rel === 'HATES'));
  assert.ok(validateGraph(thin).some((p) => /Bucks has 0 pet hates/.test(p)));
  const wrongEnds = clone(graphJson);
  wrongEnds.edges.push({ from: 'parks', to: 'hate_new_chore', rel: 'HAS_EXPERTISE' });
  assert.ok(validateGraph(wrongEnds).some((p) => /must join a shark to a expertise/.test(p)));
  const real = clone(graphJson);
  real.meta.fictional = false;
  assert.ok(validateGraph(real).some((p) => /fiction/.test(p)));
});

test('all four personas are built by walking the graph', () => {
  for (const s of TANK_SHARKS) {
    const p = sharkPersona(s.id);
    assert.equal(p.name, s.name);
    assert.equal(p.role, s.role);
    assert.equal(p.contrarian, s.contrarian);
    assert.ok(p.expertise.length >= 3 && p.expertise.length <= 4, `${s.id} expertise`);
    assert.ok(p.styles.length >= 1 && p.styles.length <= 2, `${s.id} styles`);
    assert.equal(p.deals.length, 3);
    assert.equal(p.pet_hates.length, 3);
    assert.ok(p.voice && p.signature && p.clashes.length >= 1);
    const text = personaText(s.id);
    for (const part of [...p.expertise, ...p.styles, ...p.deals, ...p.pet_hates]) assert.ok(text.includes(part.label), `${s.id} text mentions ${part.label}`);
    assert.ok(text.includes(p.signature));
    assert.ok(personaGraph(s.id).nodes.some((n) => n.ring === 'self'));
  }
  // Shared nodes and cross-links come from edges, not from code.
  assert.deepEqual(sharkPersona('parks').pet_hates.find((h) => h.id === 'hate_me_too').shared_with, ['Snarks']);
  assert.deepEqual(sharkPersona('snarks').deals.find((d) => d.id === 'deal_desk_cable_clip').taught, ['The twentieth copy of the bestseller']);
  assert.ok(sharkPersona('bucks').clashes.some((c) => c.with_name === 'Sparks'));
  // Change the graph and the persona changes with it.
  const g = clone(graphJson);
  g.nodes.find((n) => n.id === 'hate_cost_later').label = 'No cost sheet';
  assert.ok(personaText('bucks', g).includes('No cost sheet'));
  assert.throws(() => sharkPersona('nobody'), /no Shark/);
});

test('the frameworks cover the five lenses, Drucker\'s seven sources and Boden\'s levels', () => {
  assert.deepEqual(LENS_FRAMEWORKS.map((l) => l.id), LENSES.map((l) => l.id));
  for (const l of LENS_FRAMEWORKS) for (const band of ['low', 'mid', 'high']) assert.ok(l.anchors[band].length > 20, `${l.id} ${band}`);
  assert.deepEqual(DRUCKER.map((d) => d.id), DRUCKER_SOURCES.map((d) => d.id));
  assert.equal(DRUCKER.filter((d) => d.n !== null).length, 7);
  assert.deepEqual(BODEN.map((b) => b.id), BODEN_LEVELS.map((b) => b.id));
  assert.match(BODEN.find((b) => b.id === 'derivative').gloss, /none of Boden's three/);
  const text = frameworksText();
  for (const d of DRUCKER) assert.ok(text.includes(`- ${d.id}:`), d.id);
  for (const b of BODEN) assert.ok(text.includes(`- ${b.id}:`), b.id);
  for (const l of LENS_FRAMEWORKS) assert.ok(text.includes(l.label.toUpperCase()));
});

test('rankPanel: averages to one decimal, subtotal, the Contrarian\'s penalty and a floor of 0', () => {
  const evs = [
    ev('parks', 'a', [7, 7, 7, 8, 9]), ev('bucks', 'a', [7, 6, 5, 7, 8]), ev('sparks', 'a', [9, 8, 8, 8, 9]), ev('snarks', 'a', [7, 7, 7, 8, 7], { generic_penalty: 2, stance: 'out' }),
    ev('parks', 'b', [1, 1, 1, 1, 1], { generic_penalty: 9, stance: 'out' }), ev('snarks', 'b', [1, 1, 1, 1, 1], { generic_penalty: 10, stance: 'out' }),
  ];
  const [first, last] = rankPanel(evs, ['b', 'a']);
  assert.equal(first.idea_id, 'a');
  assert.deepEqual(first.lens, { desirability: 7.5, feasibility: 7, viability: 6.8, market_need: 7.8, novelty: 8.3 });
  assert.equal(first.subtotal, 37.4);
  assert.equal(first.penalty, 2);
  assert.equal(first.total, 35.4);
  assert.deepEqual([first.ins, first.outs], [3, 1]);
  assert.equal(last.subtotal, 5);
  assert.equal(last.penalty, 10, 'only the Contrarian\'s penalty counts');
  assert.equal(last.total, 0, 'never below 0');
});

test('rankPanel: ties go to the higher novelty average, then to fewer outs, then to the order shown', () => {
  const byNovelty = rankPanel([ev('parks', 'x', [8, 8, 8, 8, 4]), ev('parks', 'y', [6, 8, 8, 8, 6])], ['x', 'y']);
  assert.deepEqual(byNovelty.map((r) => r.idea_id), ['y', 'x']);
  const byOuts = rankPanel([ev('parks', 'x', [5, 5, 5, 5, 5], { stance: 'out' }), ev('parks', 'y', [5, 5, 5, 5, 5])], ['x', 'y']);
  assert.deepEqual(byOuts.map((r) => r.idea_id), ['y', 'x']);
  const byOrder = rankPanel([ev('parks', 'x', [5, 5, 5, 5, 5]), ev('parks', 'y', [5, 5, 5, 5, 5])], ['x', 'y']);
  assert.deepEqual(byOrder.map((r) => r.idea_id), ['x', 'y']);
});

test('findSplits: gaps of 3 or more, biggest first, with the lowest and highest Shark named', () => {
  const evs = [ev('parks', 'a', [5, 7, 7, 6, 5]), ev('bucks', 'a', [6, 4, 2, 6, 5]), ev('sparks', 'a', [7, 7, 8, 6, 5]), ev('snarks', 'a', [5, 6, 8, 8, 5])];
  const splits = findSplits(evs);
  assert.deepEqual(splits.map((x) => [x.lens, x.gap]), [['viability', 6], ['feasibility', 3]]);
  assert.deepEqual(splits[0].low, { shark_id: 'bucks', score: 2 });
  assert.deepEqual(splits[0].high, { shark_id: 'sparks', score: 8 }, 'first on the roster among equals');
  assert.deepEqual(findSplits([ev('parks', 'a', [5, 5, 5, 5, 5]), ev('bucks', 'a', [7, 7, 7, 7, 7])]), []);
  assert.deepEqual(stanceSplits(rankPanel([...evs.slice(0, 3), { ...evs[3], stance: 'out' }], ['a'])).map((r) => r.idea_id), ['a']);
});

test('a Shark\'s reply is checked, and only the Contrarian can take points off', () => {
  const s = fixtureSession('fx');
  const { options } = panelOptions(s);
  const reply = demoSharkReply(s, 'bucks', options);
  assert.equal(checkSharkReply(reply, options.length, false), null);
  const stored = toEvaluations('bucks', { evaluations: reply.evaluations.map((e) => ({ ...e, generic_penalty: 7 })) }, options.map((i) => i.id));
  assert.ok(stored.every((e) => e.generic_penalty === 0));
  assert.deepEqual(stored.map((e) => e.idea_id), options.map((i) => i.id));
  assert.equal(checkSharkReply({ evaluations: reply.evaluations.map((e) => ({ ...e, generic_penalty: 99 })) }, options.length, false), null, 'ignored for other Sharks');
  assert.match(checkSharkReply({ evaluations: reply.evaluations.map((e) => ({ ...e, generic_penalty: 99 })) }, options.length, true), /generic_penalty is 99/);
  assert.match(checkSharkReply({ evaluations: reply.evaluations.slice(1) }, options.length, false), /missing: 1/);
  assert.match(checkSharkReply({ evaluations: [...reply.evaluations, reply.evaluations[0]] }, options.length, false), /more than once: 1/);
  assert.match(checkSharkReply({ evaluations: reply.evaluations.map((e, k) => (k ? e : { ...e, viability: 11 })) }, options.length, false), /viability is 11/);
});

test('the options are the shortlist plus the most typical baseline idea as a control', () => {
  const s = fixtureSession('fx');
  const withControl = panelOptions(s);
  assert.deepEqual(withControl.options.map((i) => i.name), ['Tilt Keel Pot', 'Gimbal Herb Cradle', 'Chime Pods', 'Self-Watering Herb Pot']);
  assert.equal(withControl.control.name, 'Self-Watering Herb Pot');
  assert.equal(panelOptions(s, false).control, null);
  assert.equal(panelOptions(s, false).options.length, 3);
  s.ideas.find((i) => i.name === 'Self-Watering Herb Pot').shortlisted = true;
  assert.equal(panelOptions(s).control, null, 'not added twice');
  assert.equal(panelOptions(s).options.length, 4);
  for (const i of s.ideas) i.shortlisted = false;
  assert.throws(() => panelOptions(s), /Shortlist at least one idea/);
});

test('the demo Sharks satisfy the output schema, disagree, and punish the control', () => {
  const s = fixtureSession('fx');
  const { options, control } = panelOptions(s);
  const ids = options.map((i) => i.id);
  const evaluations = TANK_SHARKS.flatMap((sh) => {
    const reply = SharkEvalOutput.parse(demoSharkReply(s, sh.id, options));
    assert.equal(checkSharkReply(reply, options.length, sh.contrarian), null, sh.id);
    assert.deepEqual(reply, demoSharkReply(s, sh.id, options), 'deterministic');
    for (const e of reply.evaluations) {
      assert.ok(e.verdict.includes(options[e.option - 1].name) || /self-watering herb pot/.test(e.verdict), `${sh.id} verdict names the idea`);
      assert.ok(!/undefined|NaN|\bnull\b/.test(JSON.stringify(e)), `${sh.id} has no holes`);
      if (!sh.contrarian) assert.equal(e.generic_penalty, 0);
    }
    return toEvaluations(sh.id, reply, ids);
  });
  const ranking = rankPanel(evaluations, ids);
  const splits = findSplits(evaluations);
  assert.ok(splits.length >= 2, `${splits.length} splits`);
  assert.ok(splits.some((x) => [x.low.shark_id, x.high.shark_id].sort().join() === 'bucks,sparks'), 'Bucks and Sparks pull apart');
  const last = ranking[ranking.length - 1];
  assert.equal(last.idea_id, control.id, 'the control ranks last');
  assert.ok(last.penalty >= 8, `penalty ${last.penalty}`);
  assert.ok(ranking[0].total - last.total >= 10);
  assert.ok(ranking.filter((r) => r.idea_id !== control.id).every((r) => r.penalty === 0));
  assert.ok(stanceSplits(ranking).length >= 1, 'at least one option splits the panel on in or out');
  const verdicts = evaluations.map((e) => e.verdict);
  assert.ok(new Set(verdicts).size === verdicts.length, 'no two verdicts are the same sentence');
  const rec = RecommendationOutput.parse(demoRecommendation(s, { ranking, evaluations, splits, controlId: control.id }));
  assert.ok(rec.rationale.length > 80 && !rec.rationale.startsWith(options[0].name));
  const flipped = [last, ...ranking.slice(0, -1)];
  assert.match(demoRecommendation(s, { ranking: flipped, evaluations, splits, controlId: control.id }).rationale, /did not beat the obvious answer/);
});

test('the Contrarian\'s penalty rises steeply as the novelty index falls', () => {
  assert.equal(demoPenalty(96), 0);
  assert.equal(demoPenalty(70), 0);
  assert.ok(demoPenalty(45) >= 4 && demoPenalty(45) <= 6);
  assert.ok(demoPenalty(20) >= 8, 'a typical baseline idea');
  assert.equal(demoPenalty(5), 10);
  assert.equal(clusterLabel(fixtureSession('fx').ideas.filter((i) => i.set === 'baseline').map((i) => i.name)).label, 'self-watering herb pot');
});

test('the demo Sharks work without novelty numbers and with a single option', () => {
  const s = fixtureSession('fx');
  s.novelty = null;
  const one = panelOptions(s, false).options.slice(0, 1);
  for (const sh of TANK_SHARKS) assert.equal(checkSharkReply(SharkEvalOutput.parse(demoSharkReply(s, sh.id, one)), 1, sh.contrarian), null);
  const evaluations = TANK_SHARKS.flatMap((sh) => toEvaluations(sh.id, demoSharkReply(s, sh.id, one), [one[0].id]));
  const ranking = rankPanel(evaluations, [one[0].id]);
  assert.match(demoRecommendation(s, { ranking, evaluations, splits: findSplits(evaluations), controlId: null }).rationale, /only idea judged/);
});

test('progress is read from the session events', () => {
  const at = new Date().toISOString();
  const events = [{ at, type: 'panel_started', detail: { run: 'r1', option_ids: ['a', 'b'] } }, { at, type: 'panel_shark_done', detail: { run: 'r1', shark_id: 'parks' } }];
  let p = panelProgress({ events });
  assert.ok(p.running && !p.recommending);
  assert.deepEqual(p.done, ['parks']);
  assert.equal(p.option_count, 2);
  for (const id of ['bucks', 'sparks', CONTRARIAN_ID]) events.push({ at, type: 'panel_shark_done', detail: { run: 'r1', shark_id: id } });
  assert.ok(panelProgress({ events }).recommending);
  assert.equal(panelProgress({ events: [...events, { at, type: 'panel_judged', detail: { run: 'r1' } }] }).running, false);
  assert.equal(panelProgress({ events }, Date.now() + 16 * 60 * 1000).running, false, 'a lost run goes stale');
  assert.equal(panelProgress({ events: [] }).running, false);
});
