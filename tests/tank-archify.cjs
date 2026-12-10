/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// The Plan stage draws its diagrams with the vendored Archify renderers. Each type it uses must draw.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, filename);
const stub = path.join(os.tmpdir(), `tank-archify-stub-${process.pid}.cjs`);
fs.writeFileSync(stub, 'module.exports = {};');
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  return resolve.call(this, request === 'server-only' ? stub : request, ...rest);
};
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tank-archify-'));
const { renderArchify, ArchifyError } = require('../src/lib/tank/archify.ts');

const meta = (title) => ({ title, locale: 'en' });
const DIAGRAMS = {
  tree: { schema_version: 1, diagram_type: 'tree', meta: meta('Idea map'), nodes: [
    { id: 'brief', label: 'Your brief' }, { id: 'kitchen', label: 'Kitchen', parent: 'brief' }, { id: 'k1', label: 'Kettle Rhythm', parent: 'kitchen' } ] },
  timeline: { schema_version: 1, diagram_type: 'timeline', meta: { ...meta('Journey log'), evidence: 'observed' }, lanes: [{ id: 'you', label: 'You' }, { id: 'ai', label: 'AI' }], events: [
    { id: 'e1', at: '2026-12-09T10:00:00+08:00', title: 'Brief confirmed', lane: 'you', kind: 'action' },
    { id: 'e2', at: '2026-12-09T10:02:00+08:00', title: 'Twelve ideas made', lane: 'ai', kind: 'change' } ] },
  workflow: { schema_version: 1, diagram_type: 'workflow', meta: meta('Launch plan'), lanes: [{ id: 'owner', label: 'Store owner' }, { id: 'maker', label: 'Maker' }], nodes: [
    { id: 'print', lane: 'maker', col: 0, type: 'backend', label: 'Print housing', sublabel: 'two-part, PETG', explanation: 'Print both halves and fit the sensor board.' },
    { id: 'test', lane: 'owner', col: 1, type: 'frontend', label: 'Home test', sublabel: 'five families' } ], edges: [{ from: 'print', to: 'test' }] },
};

for (const [type, diagram] of Object.entries(DIAGRAMS)) {
  test(`draws a ${type} as one self-contained page`, async () => {
    const html = await renderArchify(diagram);
    assert.match(html, /^<!DOCTYPE html>/i);
    assert.ok(html.includes(diagram.meta.title));
    assert.ok(!/<script[^>]+src=["']https?:/i.test(html), 'no scripts loaded from the internet');
  });
}

test('a second request for the same diagram comes from the cache', async () => {
  await renderArchify(DIAGRAMS.tree);
  const t = Date.now();
  await renderArchify(DIAGRAMS.tree);
  assert.ok(Date.now() - t < 50);
});

test('a broken description gives a plain error, not a crash', async () => {
  await assert.rejects(() => renderArchify({ ...DIAGRAMS.tree, nodes: [{ id: 'a', label: 'A', parent: 'nowhere' }] }), (e) => e instanceof ArchifyError && /could not be drawn/.test(e.message));
});

test('the sample session draws every plan view', async () => {
  // plan.ts imports through "@/"; point that at src/ for this test.
  const resolveAt = Module._resolveFilename;
  Module._resolveFilename = function (request, ...rest) {
    return resolveAt.call(this, request.startsWith('@/') ? path.join(__dirname, '..', 'src', request.slice(2)) : request, ...rest);
  };
  const { fixtureSession } = require('../src/lib/tank/demo/fixture.ts');
  const { planDiagram, PLAN_VIEWS, planWinner } = require('../src/lib/tank/plan.ts');
  const s = fixtureSession('tank_20261209_plantest');
  assert.ok(planWinner(s), 'a winner (or the panel pick) is found');
  for (const v of PLAN_VIEWS) {
    const html = await renderArchify(planDiagram(s, v.id));
    assert.match(html, /^<!DOCTYPE html>/i, v.id);
  }
  const launch = planDiagram(s, 'launch');
  for (const n of launch.nodes) assert.ok(n.label.length <= 13, `launch box label fits: ${n.label}`);
});

test('the launch plan is concrete: four phases with gates, owners, costs, the AI route, parts, the Sharks\' tests and paperwork', () => {
  const { fixtureSession } = require('../src/lib/tank/demo/fixture.ts');
  const { launchPlan, batchOf } = require('../src/lib/tank/launchPlan.ts');
  const { planDiagram, planWinner, planStart } = require('../src/lib/tank/plan.ts');
  assert.deepEqual(batchOf('First batch of 300 units for under SGD 25,000. Retail price SGD 99 to 149.'), { units: 300, budget: 25000 });
  assert.deepEqual(batchOf(''), { units: 300, budget: null });

  const s = fixtureSession('tank_20261209_plancontent');
  const winner = planWinner(s);
  const p = launchPlan(s, winner);
  assert.equal(p.name, winner.name);
  assert.equal(p.phases.length, 4);
  for (const ph of p.phases) assert.match(ph.gate, /\d/, `${ph.label} has a number in its gate`);
  assert.equal(p.tasks.filter((t) => t.gate).length, 4, 'one gate task per phase');
  assert.deepEqual([...new Set(p.tasks.map((t) => t.lane))].sort(), ['ai', 'customers', 'maker', 'owner']);
  for (const t of p.tasks) assert.ok(t.week >= 1 && t.week <= 8 && t.label.length <= 13 && t.detail.length > 40, t.id);
  // The example winner listens, so the AI route is speech to text with the brief's privacy promise.
  assert.ok(p.ai.capability.includes('speech to text'));
  assert.match(p.ai.prototype, /Raspberry Pi|ESP32/);
  assert.ok(p.ai.privacy.some((x) => /never leaves the home as audio/.test(x)));
  assert.ok(!p.ai.privacy.some((x) => /^The AI is the product/.test(x)), 'only real privacy promises');
  // Parts add up, and the price and budget come from the brief.
  assert.equal(p.bom.parts, p.bom.lines.reduce((t, l) => t + l.cost, 0));
  assert.equal(p.bom.landed, p.bom.parts + p.bom.assembly + p.bom.freight);
  assert.deepEqual([p.price.low, p.price.high, p.batch.units, p.batch.budget], [99, 149, 300, 25000]);
  assert.equal(p.launch.preorders, 100);
  assert.ok(p.compliance.some((x) => /IMDA/.test(x)) && p.compliance.some((x) => /PDPA/.test(x)));
  // The four Sharks ask the same sample question in the fixture: one test, all four names.
  assert.equal(p.sharkTests.length, 1);
  assert.match(p.sharkTests[0].shark, /Parks, Bucks, Sparks and Snarks/);

  const launch = planDiagram(s, 'launch');
  assert.equal(launch.schema_version, 2);
  assert.equal(launch.phases.length, 4);
  assert.equal(launch.nodes.filter((n) => n.tag && /^Gate/.test(n.tag)).length, 4);
  const titles = launch.cards.map((c) => c.title).join(' | ');
  for (const t of ['pass/fail gates', 'The AI, made concrete', 'Bill of materials', 'Compliance and shipping', 'Launch numbers']) assert.ok(titles.includes(t), t);
  for (const id of launch.mainPath) assert.ok(launch.nodes.some((n) => n.id === id), id);

  const weeks = planDiagram(s, 'weeks');
  assert.equal(weeks.meta.evidence, 'illustrative');
  assert.equal(weeks.events.length, p.tasks.length);
  assert.equal(planStart(s).getUTCDay(), 1, 'the plan starts on a Monday');
  assert.equal(weeks.events.filter((e) => e.kind === 'alert').length, 4);
});
