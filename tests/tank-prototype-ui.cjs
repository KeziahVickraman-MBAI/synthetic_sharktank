/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// Prototype: the readiness summary, the status after a rework and the version history. Three
// measures stay apart (novelty, design scores, Shark scores) and no change is shown between two
// versions unless both have the same kind of result.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const { fixtureSession } = require('../src/lib/tank/demo/fixture.ts');
const P = require('../src/lib/tank/prototypeSummary.ts');
const DR = require('../src/lib/tank/designReview.ts');
const { readPanel } = require('../src/lib/tank/panel.ts');

const report = (over = {}) => ({ printable: true, watertight: true, components: 1, fits_bed: true, bbox_mm: [86, 54, 9], volume_cm3: 30, footprint_mm2: 4000, overhang_pct: 4, triangles: 1200, est_grams: 40, warnings: [], ...over });
const program = { params: [], parts: [{ name: 'shell', op: 'add', shape: 'box', size: ['80', '50', '8'], round: '0', sides: 0, at: ['0', '0', '0'], rot: ['0', '0', '0'], repeat: 1 }], notes: '' };

function model(idea, { reviewed = false, rep = report() } = {}) {
  const m = { program, values: {}, source: 'demo', provider: null, model: '', hash: 'h1', report: rep, attempts: 1, error: null, updated_at: '' };
  if (reviewed) m.review = DR.toReview(DR.estimateReview(idea, program, rep), m, { provider: null, model: 'demo', demo: true, prompt_version: null });
  return m;
}
function judged() {
  const s = fixtureSession('test');
  const panel = readPanel(s);
  const idea = s.ideas.find((i) => i.id === panel.ranking.find((r) => r.idea_id !== panel.control_id).idea_id);
  return { s, panel, idea };
}
const after = (iso, ms) => new Date(Date.parse(iso) + ms).toISOString();
const item = (r, key) => r.items.find((x) => x.key === key);

test('readiness labels the three measures apart and marks what is pending', () => {
  const { s, idea } = judged();
  const fresh = { ...idea, earlier: [], model3d: null };
  const r = P.readiness({ idea: fresh, session: s });
  assert.equal(r.version, 1);
  assert.deepEqual(r.items.map((x) => x.key), ['print', 'novelty', 'design', 'sharks']);
  assert.equal(item(r, 'design').value, 'not scored yet');
  assert.match(item(r, 'sharks').value, /^\d+(\.\d)? \/ 30 \(judged v1\)$/);
  assert.match(item(r, 'novelty').tip, /idea/);
  assert.match(item(r, 'design').tip, /prototype/);
  assert.match(item(r, 'sharks').tip, /proposition/);
  assert.equal(P.readiness({ idea: fresh, session: { ...s, panel: null } }).items.find((x) => x.key === 'sharks').value, 'not judged yet');
});

test('readiness shows design scores, a failed print and unsaved changes in words', () => {
  const { s, idea } = judged();
  const scored = { ...idea, earlier: [], model3d: model(idea, { reviewed: true }) };
  const r = P.readiness({ idea: scored, session: s, dirty: true, report: report({ printable: false, warnings: ['Two separate pieces.'] }) });
  assert.match(item(r, 'design').value, /^usability \d+, practicality \d+, aesthetics \d+$/);
  assert.equal(item(r, 'print').tone, 'warn');
  assert.equal(r.warnings.length, 2);
  assert.match(r.warnings[0], /^Needs work to print: Two separate pieces\.$/);
  assert.match(r.warnings[1], /^Unsaved dimension changes/);
  const changed = { ...scored, model3d: { ...scored.model3d, hash: 'h2' } };
  assert.match(item(P.readiness({ idea: changed, session: s }), 'design').value, /out of date/);
  assert.equal(item(P.readiness({ idea: { ...scored, model3d: null }, session: s, scoring: true }), 'design').value, 'scoring');
});

test('a reworked idea says which version the Sharks judged', () => {
  const { s, panel, idea } = judged();
  const v2 = { ...idea, earlier: [{ ...idea, replaced_at: after(panel.created_at, 60000), reworked_from: 'prototype', scores: { usability: 5, practicality: 6, functionality: 6, form: 6, aesthetics: 7, feel: 6 } }], model3d: null };
  const r = P.readiness({ idea: v2, session: s });
  assert.equal(r.version, 2);
  assert.equal(item(r, 'sharks').value, 'judged v1 (out of date)');
  assert.equal(P.sharksStatus(s, v2).state, 'stale');
});

test('after a rework the status follows the real state of the model', () => {
  const { idea } = judged();
  assert.equal(P.reworkStage({ ...idea, model3d: null }, { building: true }), 'rebuilding');
  assert.equal(P.reworkStage({ ...idea, model3d: null }), 'unbuilt');
  assert.equal(P.reworkStage({ ...idea, model3d: model(idea) }), 'unscored');
  assert.equal(P.reworkStage({ ...idea, model3d: model(idea) }, { scoring: true }), 'scoring');
  assert.equal(P.reworkStage({ ...idea, model3d: model(idea, { reviewed: true }) }), 'ready');
  assert.equal(P.REWORK_STAGE_WORDS.rebuilding(3), 'Rebuilding the 3D model for version 3…');
});

test('the history compares only versions with the same kind of result', () => {
  const { s, panel, idea } = judged();
  const snap = { usability: 5, practicality: 6, functionality: 6, form: 6, aesthetics: 7, feel: 6 };
  const v2 = { ...idea, earlier: [{ ...idea, name: 'First', replaced_at: after(panel.created_at, 60000), reworked_from: 'prototype', scores: snap }], model3d: null };

  // The new version is not scored yet: no change is claimed.
  let rows = P.trailRows(v2, { design: P.designScores(v2), sharks: P.sharksStatus(s, v2) });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].design.state, 'scored');
  assert.ok(rows[0].design.values.every((v) => v.delta === null));
  assert.equal(rows[1].design.state, 'pending');
  assert.equal(P.measureWords('design', rows[1].design), 'Design scores: pending');
  // The Sharks judged version 1; the current version only carries that as a pointer.
  assert.equal(rows[0].sharks.state, 'scored');
  assert.deepEqual(rows[1].sharks, { state: 'from', version: 1 });
  assert.equal(P.measureWords('sharks', rows[1].sharks), 'Sharks: verdict from version 1');

  // Once scored, the change against version 1 appears.
  const scored = { ...v2, model3d: model(v2, { reviewed: true }) };
  const now = P.designScores(scored);
  rows = P.trailRows(scored, { design: now, sharks: P.sharksStatus(s, scored) });
  const u = rows[1].design.values.find((v) => v.label === 'Usability');
  assert.equal(u.delta, now.usability - 5);
  assert.ok(rows[1].sharks.state === 'from', 'no Sharks change without a verdict on version 2');
});

test('a version reworked from the Ideas board records no design scores', () => {
  const { idea } = judged();
  const v2 = { ...idea, earlier: [{ ...idea, replaced_at: new Date(0).toISOString() }], model3d: null };
  const rows = P.trailRows(v2, { design: null, sharks: { state: 'none' } });
  assert.equal(rows[0].reworkedFrom, 'ideas');
  assert.equal(P.measureWords('design', rows[0].design), 'Design scores: not recorded');
  assert.equal(P.measureWords('sharks', rows[1].sharks), 'Sharks: not judged yet');
});
