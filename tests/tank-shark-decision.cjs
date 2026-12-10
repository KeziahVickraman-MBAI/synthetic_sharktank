/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// The Sharks decision: the recommended idea's main concern (weakest lens, harshest Shark, biggest
// split) and which version of an idea the Sharks judged.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const { fixtureSession } = require('../src/lib/tank/demo/fixture.ts');
const { readPanel } = require('../src/lib/tank/panel.ts');
const D = require('../src/lib/tank/sharkDecision.ts');

function judged() {
  const s = fixtureSession('test');
  const panel = readPanel(s);
  const idea = s.ideas.find((i) => i.id === panel.recommendation.idea_id);
  return { s, panel, idea };
}

test('the main concern is the weakest lens, with the harshest Shark on it', () => {
  const { panel } = judged();
  const id = panel.recommendation.idea_id;
  const c = D.mainConcern(panel, id);
  assert.ok(c);
  const rank = panel.ranking.find((r) => r.idea_id === id);
  const lowest = Math.min(...Object.values(rank.lens));
  assert.equal(c.average, lowest);
  assert.equal(rank.lens[c.lens], lowest);
  assert.match(c.label, /^(Desirability|Viability|Feasibility)$/);
  const evals = panel.evaluations.filter((e) => e.idea_id === id);
  assert.equal(c.harshest.score, Math.min(...evals.map((e) => e.scores[c.lens])));
  assert.equal(c.harshest.why, evals.find((e) => e.shark_id === c.harshest.shark_id).why[c.lens]);
  const split = panel.splits.find((x) => x.idea_id === id) ?? null;
  assert.deepEqual(c.split, split);
});

test('no concern for an idea the Sharks did not judge', () => {
  const { panel } = judged();
  assert.equal(D.mainConcern(panel, 'nope'), null);
});

test('the judged version stays put when the idea is reworked later', () => {
  const { panel, idea } = judged();
  const before = D.judgedVersion(idea, panel);
  assert.deepEqual(before, { judged: 1, current: 1, reworked: false });
  const later = new Date(Date.parse(panel.created_at) + 60000).toISOString();
  const reworked = { ...idea, earlier: [{ ...idea, replaced_at: later }] };
  assert.deepEqual(D.judgedVersion(reworked, panel), { judged: 1, current: 2, reworked: true });
  const earlier = new Date(Date.parse(panel.created_at) - 60000).toISOString();
  const judgedV2 = { ...idea, earlier: [{ ...idea, replaced_at: earlier }] };
  assert.deepEqual(D.judgedVersion(judgedV2, panel), { judged: 2, current: 2, reworked: false });
});
