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

test('the sample session draws all three plan views', async () => {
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
