/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// The design-methods knowledge graph (101 Design Methods, Kumar 2012) and the Ten Types push it adds.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const g = require('../config/tank/design-methods.ts');
const board = require('../src/lib/tank/ideaBoard.ts');
const { applyAction } = require('../src/lib/tank/actions.ts');
const { EMPTY_ANSWERS, PROVIDER_IDS } = require('../src/lib/tank/types.ts');

const ready = () => {
  const s = { id: 'tank_dm01', kind: 'tank', version: 1, created_at: '', updated_at: '', mode: 'demo', example: false, answers: { ...EMPTY_ANSWERS }, brief: null, play: { cards: [], personas: [], deals: 0, wildcards: 0 }, runs: [], ideas: [], novelty: null, panel: null, winner: null, events: [], prompt_versions_used: {} };
  applyAction(s, { action: 'load_example' });
  applyAction(s, { action: 'confirm_brief' });
  applyAction(s, { action: 'choose_provocation', text: 'What if it only ever reported good news?' });
  return s;
};
const latest = (id) => {
  const dir = path.join(__dirname, '..', 'prompts');
  const f = fs.readdirSync(dir).filter((x) => x.startsWith(`${id}.v`)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).at(-1);
  return fs.readFileSync(path.join(dir, f), 'utf8');
};

test('the graph holds all 101 methods in the 7 modes of the book', () => {
  assert.equal(g.DESIGN_METHODS.length, 101);
  assert.equal(new Set(g.DESIGN_METHODS.map((m) => m.id)).size, 101);
  assert.deepEqual(g.DESIGN_MODES.map((mode) => g.DESIGN_METHODS.filter((m) => m.id.startsWith(`${mode.n}.`)).length), [14, 13, 15, 20, 17, 13, 9]);
  for (const l of g.METHOD_LINKS) assert.ok(g.DESIGN_METHODS.some((m) => m.id === l.method), `${l.method} is a method`);
  assert.equal(new Set(g.METHOD_LINKS.map((l) => l.method)).size, g.METHOD_LINKS.length, 'one link per method');
  for (const id of g.OBSERVATION_CHAIN) assert.equal(g.METHOD_LINKS.find((l) => l.method === id).status, 'needs_input');
});

test('the ideas of one area get different innovation types, sent to the model', () => {
  const s = ready();
  const picks = board.pickIndustries(s.brief, { example: true });
  const plans = board.planIndustries(s, picks, PROVIDER_IDS, board.seededRng('types'));
  for (const plan of plans) {
    const names = plan.slots.flatMap((x) => x.innovation.map((t) => t.name));
    assert.equal(names.length, plan.slots.reduce((n, x) => n + x.domains.length, 0));
    assert.equal(new Set(names).size, names.length, `${plan.industry.id}: no type twice in one area`);
  }
  const all = plans.flatMap((p) => p.slots.flatMap((x) => x.innovation.map((t) => t.name)));
  assert.ok(new Set(all).size >= 6, 'a board spreads across the types');
  const slot = plans[0].slots[0];
  const job = board.areaIdeasJob(s, plans[0].industry, slot);
  assert.match(job.vars.domains, /Innovation type \(Ten Types\): [A-Z]/);
  assert.deepEqual(job.meta.innovation, slot.innovation.map((t) => t.name));
  assert.equal(job.schema.parse(job.demo()).ideas[0].innovation, slot.innovation[0].name);
  assert.deepEqual(board.variantSlot(s, slot).innovation, slot.innovation, 'both candidates of an idea keep its type');
});

test('the least used types come first, so a session rotates through them', () => {
  const used = g.INNOVATION_TYPES.slice(0, 5).map((t) => t.name);
  const next = g.pickInnovationTypes(3, used, () => 0.5).map((t) => t.name);
  assert.deepEqual(new Set(next), new Set(g.INNOVATION_TYPES.slice(5).map((t) => t.name)));
});

test('only the engine prompt gets the innovation type', () => {
  assert.match(latest('tank_area_ideas'), /WHERE THE NEW PART LIES \(Ten Types of Innovation\)/);
  for (const plain of ['tank_ask', 'tank_area_obvious']) assert.doesNotMatch(latest(plain), /Ten Types|innovation type/i);
});

test('each board idea keeps the frameworks behind it, so the idea panel can show them', () => {
  const s = ready();
  const picks = board.pickIndustries(s.brief, { example: true });
  const plans = board.planIndustries(s, picks, PROVIDER_IDS, board.seededRng('shown'));
  const made = plans.flatMap((plan) => plan.slots.map((slot) => {
    const job = board.areaIdeasJob(s, plan.industry, slot);
    const out = job.schema.parse(job.demo());
    return { industry: plan.industry.id, provider: slot.provider, model: 'demo', demo: true, prompt_version: '1.7', obvious: false, domains: slot.domains.map((d) => d.name), seeds: job.meta.seeds, triz: job.meta.triz, innovation: job.meta.innovation, replies: out.ideas };
  }));
  board.applyIndustries(s, { reason: 'start', industries: picks.map((p) => p.id), result: { made, failed: [] }, newId: (() => { let n = 0; return () => `idea_m${n++}`; })() });
  const ideas = s.ideas.filter((x) => x.set === 'platform');
  assert.ok(ideas.length > 0);
  for (const idea of ideas) {
    const m = idea.methods;
    assert.ok(m, `${idea.name} has its methods`);
    for (const key of ['analogy', 'seed', 'move', 'triz', 'contradiction', 'triz_use', 'innovation']) assert.ok(m[key], `${idea.name}: ${key}`);
    assert.match(m.triz, /^\d+\. /);
  }
  const obvious = board.methodsOf({ obvious: true, domains: [] }, { name: 'x' }, 0);
  assert.equal(obvious, null, 'obvious answers carry no methods');
});
