/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// "Ask an AI yourself" on the Ideas chart: the question, the across-axis maths, the sample answers and which runs plot.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const { AskOutput, SAMPLE_ANSWERS, SAMPLE_POINTS, baselineKey, defaultQuestion, noveltyAgainst, plottedRuns } = require('../src/lib/tank/ask.ts');
const { EXAMPLE_ANSWERS } = require('../config/tank/questions.ts');
const { ASK_MODELS, isAskModel, isProviderId, SHELF_FIELDS } = require('../src/lib/tank/types.ts');
const { SHELF } = require('../config/tank/shelf.ts');

test('GPT can be asked, but is not an idea lane', () => {
  assert.deepEqual([...ASK_MODELS], ['claude', 'gpt', 'glm', 'kimi']);
  assert.ok(isAskModel('gpt'));
  assert.ok(!isProviderId('gpt'));
  assert.ok(!isAskModel('gemini'));
});

test('the prefilled question reads like something typed into a chat window', () => {
  const q = defaultQuestion({ target_user: EXAMPLE_ANSWERS.target_user, problem: EXAMPLE_ANSWERS.problem });
  assert.match(q, /^I want to sell an AI gadget to [a-z]/);
  assert.match(q, /\. Their problem: [A-Z][^…]*\. What product should I make\?$/);
  assert.ok(q.length < 400, q);
  assert.equal(defaultQuestion(null), 'Suggest some AI gadget ideas I could sell in Singapore.');
});

test('across: a typical baseline idea scores 20, the centre of the baseline scores 0', () => {
  const baseline = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const centre = [1, 1, 1];
  assert.equal(noveltyAgainst(centre, baseline), 0);
  assert.equal(noveltyAgainst([1, 0, 0], baseline), 20);
  assert.equal(noveltyAgainst([1, 0, 0], []), null);
});

test('a reply must hold at least one idea with every field', () => {
  assert.ok(!AskOutput.safeParse({ ideas: [] }).success);
  assert.ok(!AskOutput.safeParse({ ideas: [{ name: 'x', pitch: 'y', description: 'z' }] }).success);
  assert.ok(AskOutput.safeParse({ ideas: [{ name: 'x', pitch: 'y', description: 'z', form: 'w' }] }).success);
});

test('sample answers: six shelf fields each, a dated position each, nearest product on the shelf, and mostly on the obvious side', () => {
  const ids = new Set(SHELF.map((p) => p.id));
  for (const a of SAMPLE_ANSWERS) {
    for (const f of SHELF_FIELDS) assert.ok(a.fields[f], `${a.name} has no ${f}`);
    const p = SAMPLE_POINTS[a.name];
    assert.ok(p, `${a.name} has no sample position`);
    assert.ok(ids.has(p.nearest), `${a.name}: ${p.nearest} is not on the shelf`);
  }
  const meanX = SAMPLE_ANSWERS.reduce((t, a) => t + SAMPLE_POINTS[a.name].x, 0) / SAMPLE_ANSWERS.length;
  assert.ok(meanX < 50, `plain answers should sit on the obvious side on average (got ${meanX})`);
});

test('a run plots only while it was measured, and against the baseline ideas the board has now', () => {
  const idea = (id, name, set) => ({ id, name, set, pitch: 'p', description: 'd', form: 'f' });
  const s = { ideas: [idea('b1', 'One', 'baseline'), idea('b2', 'Two', 'baseline'), idea('p1', 'Ours', 'platform')], ask: [] };
  const key = baselineKey(s);
  s.ask = [
    { id: 'r1', engine: 'bge', baseline_key: key, ideas: [] },
    { id: 'r2', engine: null, baseline_key: key, ideas: [] },
    { id: 'r3', engine: 'bge', baseline_key: 'older', ideas: [] },
  ];
  assert.deepEqual(plottedRuns(s).map((r) => r.id), ['r1']);
  s.ideas[1].name = 'Two, rewritten';
  assert.deepEqual(plottedRuns(s).map((r) => r.id), []);
});
