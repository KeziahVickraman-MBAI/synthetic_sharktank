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

// ---------- judging again: each Shark starts from its own last scores ----------

const { lastRounds, lastRoundText } = require('../src/lib/tank/lastRound.ts');
const { toEvaluations, rankPanel, panelOptions: optionsOf } = require('../src/lib/tank/panel.ts');
const { demoSharkReply: sampleReply, sampleGain } = require('../src/lib/tank/demo/panel.ts');
const SHARKS = ['parks', 'bucks', 'sparks', 'snarks'];

/** What "Judge again" does with the sample Sharks, written into the session as the new panel. */
function judgeAgain(s, at) {
  const { options } = optionsOf(s, true);
  const ids = options.map((i) => i.id);
  const evaluations = SHARKS.flatMap((sh) => toEvaluations(sh, sampleReply(s, sh, options), ids));
  s.panel = { ...s.panel, created_at: new Date(at).toISOString(), option_ids: ids, evaluations, ranking: rankPanel(evaluations, ids), lens_count: 3, callouts: [], splits: [] };
  return s.panel;
}
/** What "Improve" does: every suggestion ticked except the Sharks in `skip`. */
function improve(s, idea, at, skip = []) {
  const fb = R.sharkFeedback(s, idea, skip);
  const reply = sampleAugment(idea, fb.step, []);
  return applyAugment(s, { ideaId: idea.id, instruction: fb.points.join(' '), reply, provider: idea.provider, model: 'demo', demo: true, prompt_version: '1.1', now: new Date(at), rework: { from: 'sharks', scores: fb.scores, applied: fb.suggestions.filter((x) => x.used).map((x) => x.sharkId) } });
}
const total = (s, id) => readPanel(s).ranking.find((r) => r.idea_id === id).total;

test('Improve then Judge again climbs round after round, and the ideas left alone keep their scores', () => {
  const { s, idea } = judged();
  let t = Date.parse('2026-12-10T12:00:00Z');
  judgeAgain(s, t);
  const others = readPanel(s).option_ids.filter((id) => id !== idea.id);
  const before = Object.fromEntries(others.map((id) => [id, total(s, id)]));
  const totals = [total(s, idea.id)];
  for (let round = 0; round < 4; round++) {
    improve(s, idea, (t += 60000));
    judgeAgain(s, (t += 60000));
    totals.push(total(s, idea.id));
  }
  for (let k = 1; k < totals.length; k++) assert.ok(totals[k] > totals[k - 1], `round ${k}: ${totals.join(' -> ')}`);
  for (const id of others) assert.equal(total(s, id), before[id], 'an idea that did not change keeps its scores');
  assert.ok(totals.at(-1) <= 30);
});

test('a Shark whose suggestion was left out gives no lift, and each round asks for a different change', () => {
  const { s, idea } = judged();
  let t = Date.parse('2026-12-10T12:00:00Z');
  judgeAgain(s, t);
  const mine = (sh) => readPanel(s).evaluations.find((e) => e.idea_id === idea.id && e.shark_id === sh);
  const was = { bucks: mine('bucks'), parks: mine('parks') };
  improve(s, idea, (t += 60000), ['bucks']);

  const rounds = lastRounds(s, 'bucks', optionsOf(s, true).options);
  const r = rounds[optionsOf(s, true).options.findIndex((i) => i.id === idea.id)];
  assert.equal(r.changed, true);
  assert.equal(r.applied, false);
  judgeAgain(s, (t += 60000));
  assert.deepEqual(mine('bucks').scores, was.bucks.scores, 'left out: no lift');
  const target = Object.keys(was.parks.scores).sort((a, b) => was.parks.scores[a] - was.parks.scores[b])[0];
  assert.equal(mine('parks').scores[target], was.parks.scores[target] + sampleGain(was.parks.scores[target]), 'applied: the lens it was about goes up');
  assert.notEqual(mine('parks').suggestion, was.parks.suggestion, 'the next suggestion is a different change');
  assert.match(mine('parks').verdict, /answers my point on/);
});

test('the live prompt is told the last round: same scores for an unchanged option, and whether the suggestion was applied', () => {
  const { s, idea } = judged();
  const { options } = optionsOf(s, true);
  assert.equal(lastRoundText(blankish(), 'parks', options), '', 'nothing judged before: no section');
  for (const e of s.panel.evaluations) e.suggestion = `Make ${e.shark_id} happy with one concrete change to the product`;
  const t0 = Date.parse(s.panel.created_at);
  improve(s, idea, t0 + 60000, ['snarks']);
  const text = lastRoundText(s, 'parks', optionsOf(s, true).options);
  assert.match(text, /^YOUR LAST ROUND/);
  assert.match(text, /is unchanged since you scored it: .*Give it the same scores\./);
  assert.match(text, /is a new version of .* The seller says this version applies your suggestion\./);
  assert.match(lastRoundText(s, 'snarks', optionsOf(s, true).options), /did not take up your suggestion/);
  assert.match(lastRoundText(s, 'snarks', optionsOf(s, true).options), /penalty \d+/, 'the Contrarian sees its penalty');
});
function blankish() {
  const s = fixtureSession('blank');
  s.panel = null;
  return s;
}

test('the results say how far the score moved since the version before', () => {
  const { s, idea } = judged();
  let t = Date.parse('2026-12-10T12:00:00Z');
  judgeAgain(s, t);
  assert.equal(R.sinceLastRound(idea, readPanel(s)), null, 'first version: nothing to compare');
  const first = total(s, idea.id);
  improve(s, idea, (t += 60000));
  judgeAgain(s, (t += 60000));
  const since = R.sinceLastRound(idea, readPanel(s));
  assert.equal(since.version, 1);
  assert.equal(since.was, first);
  assert.equal(since.now, total(s, idea.id));
  assert.ok(since.delta > 0);
});

test('the round result: nothing before a rework, nothing while the new version waits, then the score against the version before', () => {
  const { s, idea } = judged();
  let t = Date.parse('2026-12-10T12:00:00Z');
  judgeAgain(s, t);
  assert.equal(R.latestRound(s), null, 'no rework yet');
  improve(s, idea, (t += 60000));
  assert.equal(R.latestRound(s), null, 'reworked but not judged: the banner asks to judge it instead');
  judgeAgain(s, (t += 60000));
  const r = R.latestRound(s);
  assert.equal(r.idea.id, idea.id);
  assert.equal(r.version, 2);
  assert.equal(r.from, 1);
  assert.equal(r.now, total(s, idea.id));
  assert.ok(r.delta > 0);
});
