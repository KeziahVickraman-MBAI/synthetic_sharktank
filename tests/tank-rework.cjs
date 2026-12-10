/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// The rework loop: feedback at Prototype (design scores) and at the Sharks (verdicts) becomes an
// idea's next version; the old version keeps its scores, so the trail shows whether it paid off.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const { fixtureSession } = require('../src/lib/tank/demo/fixture.ts');
const R = require('../src/lib/tank/rework.ts');
const DR = require('../src/lib/tank/designReview.ts');
const { applyAugment, sampleAugment } = require('../src/lib/tank/ideaBoard.ts');
const { readPanel } = require('../src/lib/tank/panel.ts');

const report = () => ({ printable: true, watertight: true, components: 1, fits_bed: true, bbox_mm: [86, 54, 9], volume_cm3: 30, footprint_mm2: 4000, overhang_pct: 4, triangles: 1200, est_grams: 40, warnings: [] });

function judged() {
  const s = fixtureSession('test');
  const panel = readPanel(s);
  const idea = s.ideas.find((i) => i.id === panel.ranking.find((r) => r.idea_id !== panel.control_id).idea_id);
  return { s, panel, idea };
}
function rework(s, idea, fb, at) {
  const reply = sampleAugment(idea, fb.step, s.ideas.filter((x) => x.id !== idea.id).map((x) => x.name));
  return applyAugment(s, { ideaId: idea.id, instruction: fb.points.join(' '), reply, provider: idea.provider, model: 'demo', demo: true, prompt_version: '1.1', now: new Date(at), rework: { from: fb.from, scores: fb.scores } });
}

test('the Sharks feedback names the weakest lens and carries the scores', () => {
  const { s, panel, idea } = judged();
  const fb = R.sharkFeedback(s, idea);
  assert.ok(fb);
  const rank = panel.ranking.find((r) => r.idea_id === idea.id);
  assert.equal(fb.scores.total, rank.total);
  assert.match(fb.points[0], /^Weakest lens: (Desirability|Viability|Feasibility)/);
  assert.match(fb.instruction, /Rework the product/);
  assert.ok(fb.instruction.includes(`${rank.total}/30`));
});

test('a Sharks rework makes the next version, keeps it kept, and marks the verdicts out of date', () => {
  const { s, panel, idea } = judged();
  const kept = idea.shortlisted;
  const fb = R.sharkFeedback(s, idea);
  const later = new Date(Date.parse(panel.created_at) + 60000).toISOString();
  rework(s, idea, fb, later);
  assert.equal(idea.earlier.length, 1);
  assert.equal(idea.shortlisted, kept);
  assert.equal(idea.model3d, null);
  assert.equal(idea.earlier[0].reworked_from, 'sharks');
  assert.deepEqual(idea.earlier[0].scores, fb.scores);
  assert.ok(R.reworkedSince(idea, panel.created_at));
  assert.deepEqual(R.staleAfterPanel(s).map((i) => i.id), [idea.id]);
  assert.equal(R.sharkFeedback(s, idea), null, 'no feedback on a version the Sharks did not see');
  const ev = s.events.at(-1);
  assert.equal(ev.type, 'idea_augmented');
  assert.equal(ev.detail.from, 'sharks');
  const trail = R.versionTrail(idea);
  assert.equal(trail.length, 2);
  assert.equal(trail[0].reworked.from, 'sharks');
  assert.ok(trail[1].current);
});

test('the design scores feedback needs a current review and names the two weakest dimensions', () => {
  const { idea } = judged();
  assert.equal(R.designFeedback({ ...idea, model3d: null }), null);
  const m = { program: { params: [], parts: [], notes: '' }, values: {}, source: 'demo', provider: null, model: '', hash: 'h1', report: report(), attempts: 1, error: null, updated_at: '' };
  const reply = DR.estimateReview(idea, { params: [], parts: [{ name: 'shell', op: 'add', shape: 'box', size: ['80', '50', '8'], round: '0', sides: 0, at: ['0', '0', '0'], rot: ['0', '0', '0'], repeat: 1 }], notes: '' }, report());
  m.review = DR.toReview(reply, m, { provider: null, model: 'demo', demo: true, prompt_version: null });
  const fb = R.designFeedback({ ...idea, model3d: m });
  assert.ok(fb);
  assert.equal(fb.from, 'prototype');
  assert.equal(fb.points.length, 3);
  assert.match(fb.points[2], /^Suggested change:/);
  assert.equal(Object.keys(fb.scores).length, 6);
  assert.equal(R.designFeedback({ ...idea, model3d: { ...m, hash: 'h2' } }), null, 'an out-of-date review is not used');
  assert.deepEqual(R.headline('prototype', fb.scores).map((x) => x.label), ['Usability', 'Practicality', 'Aesthetics']);
});

test('notes are trimmed and the source must be known', () => {
  assert.equal(R.cleanNote('  a   b  '), 'a b');
  assert.equal(R.cleanNote('x'.repeat(400)).length, 300);
  assert.equal(R.cleanNote(42), '');
  assert.ok(R.isReworkFrom('sharks') && !R.isReworkFrom('plan'));
});

test('each Shark suggests a change; the ticked ones go into the rework and the unticked are left out', () => {
  const { s, panel, idea } = judged();
  const mine = panel.evaluations.filter((e) => e.idea_id === idea.id);
  const stored = s.panel.evaluations.filter((e) => e.idea_id === idea.id);
  const text = { parks: 'Put the one thing it does on the front of the box', bucks: 'Drop the monthly fee and run the model on the device', sparks: 'Swap the camera for a weight pad so nothing is photographed', snarks: 'Track three named items by weight instead of recognising everything' };
  for (const e of stored) e.suggestion = text[e.shark_id];
  const fb = R.sharkFeedback(s, idea);
  assert.equal(fb.suggestions.length, mine.length);
  for (const x of fb.suggestions) {
    const e = mine.find((m) => m.shark_id === x.sharkId);
    assert.equal(x.score, Math.min(...Object.values(e.scores)), 'each suggestion is for that Shark\'s lowest lens');
    assert.equal(x.used, true);
  }
  assert.ok(fb.instruction.includes(text.bucks) && fb.instruction.includes(text.snarks));
  assert.ok(!fb.points.some((p) => /^Open question/.test(p)), 'the list shows the suggestions instead of the questions');

  const some = R.sharkFeedback(s, idea, ['bucks']);
  assert.equal(some.suggestions.find((x) => x.sharkId === 'bucks').used, false);
  assert.ok(!some.instruction.includes(text.bucks), 'an unticked suggestion is left out');
  assert.ok(some.instruction.includes(text.snarks));
});

test('the sample Sharks suggest a concrete change for their lowest lens, and the reply passes the checks', () => {
  const { demoSharkReply } = require('../src/lib/tank/demo/panel.ts');
  const { checkSharkReply, panelOptions, SUGGESTION_MIN_WORDS } = require('../src/lib/tank/panel.ts');
  const s = fixtureSession('test');
  const { options } = panelOptions(s, true);
  const byIdea = options.map(() => []);
  for (const shark of ['parks', 'bucks', 'sparks', 'snarks']) {
    const reply = demoSharkReply(s, shark, options);
    reply.evaluations.forEach((e, k) => byIdea[k].push(e.suggestion));
    for (const e of reply.evaluations) assert.ok(e.suggestion.split(/\s+/).length >= SUGGESTION_MIN_WORDS, `${shark}: ${e.suggestion}`);
    const novelty = options.map((i) => s.novelty?.points[i.id]?.index ?? null);
    assert.equal(checkSharkReply(reply, options.length, shark === 'snarks', shark === 'snarks' ? novelty : []), null, shark);
  }
  byIdea.forEach((list, k) => assert.equal(new Set(list).size, list.length, `no two Sharks suggest the same change for ${options[k].name}`));
});
