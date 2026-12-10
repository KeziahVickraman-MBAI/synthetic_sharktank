/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// "Your choices" on the Ideas screen: the steps read back from the session log, ideas that left the
// board kept so they can be restored, and an augmented idea taken back to the version before.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const board = require('../src/lib/tank/ideaBoard.ts');
const { choiceSteps, restorableIds } = require('../src/lib/tank/choiceLog.ts');
const { applyAction } = require('../src/lib/tank/actions.ts');
const { INDUSTRIES_MAX, industryById } = require('../config/tank/industries.ts');
const { EMPTY_ANSWERS, PROVIDER_IDS, industryIdeas, obviousIdea } = require('../src/lib/tank/types.ts');

const blank = () => ({ id: 'tank_choices1', kind: 'tank', version: 1, created_at: '', updated_at: '', mode: 'demo', example: false, answers: { ...EMPTY_ANSWERS }, brief: null, play: { cards: [], personas: [], deals: 0, wildcards: 0 }, runs: [], ideas: [], novelty: null, panel: null, winner: null, events: [], prompt_versions_used: {} });
let n = 0;
const newId = () => `i_${++n}`;

function runPlans(s, plans) {
  const made = [];
  for (const plan of plans) {
    for (const slot of plan.slots) {
      const job = board.areaIdeasJob(s, plan.industry, slot);
      made.push({ industry: plan.industry.id, provider: slot.provider, model: 'demo', demo: true, prompt_version: '1.0', obvious: false, domains: slot.domains.map((d) => d.name), replies: job.schema.parse(job.demo()).ideas });
    }
    if (plan.obvious) {
      const job = board.areaObviousJob(s, plan.industry);
      made.push({ industry: plan.industry.id, provider: plan.obvious, model: 'demo', demo: true, prompt_version: '1.0', obvious: true, domains: [], replies: job.schema.parse(job.demo()).ideas });
    }
  }
  return { made, failed: [] };
}
function started() {
  const s = blank();
  applyAction(s, { action: 'load_example' });
  applyAction(s, { action: 'confirm_brief' });
  applyAction(s, { action: 'choose_provocation', text: 'What if it only ever reported good news?' });
  const picks = board.pickIndustries(s.brief, { current: s.industries, seen: s.industries_seen, example: true });
  board.applyIndustries(s, { reason: 'start', industries: picks.map((p) => p.id), result: runPlans(s, board.planIndustries(s, picks, PROVIDER_IDS, board.seededRng('a'))), newId });
  return s;
}
function shuffleIdeas(s, industry, seed = 'c') {
  const plan = board.planIndustry(s, industryById(industry), PROVIDER_IDS, { count: board.shuffleCount(s, industry), turn: 1, rng: board.seededRng(seed) });
  board.applyShuffleIdeas(s, { industry, result: runPlans(s, [plan]), newId });
}
const step = (s, type) => choiceSteps(s).filter((x) => x.type === type).at(-1);

test('the steps name every choice along the way, oldest first, and say what can be undone', () => {
  const s = started();
  const idea = industryIdeas(s, 'voice-memory')[0];
  applyAction(s, { action: 'shortlist', ideaId: idea.id, on: true });
  applyAction(s, { action: 'shortlist', ideaId: idea.id, on: false });
  const steps = choiceSteps(s);
  assert.deepEqual(steps.map((x) => x.where).slice(0, 3), ['Brief', 'Explore', 'Ideas']);
  assert.equal(steps[0].title, 'Confirmed the brief');
  assert.match(steps[1].title, /Picked the what-if/);
  assert.equal(steps[1].said, 'What if it only ever reported good news?'); // the owner wrote it
  assert.equal(steps[2].title, 'Showed the first industries');
  assert.equal(steps.at(-2).title, `Kept ${idea.name}`);
  const out = steps.at(-1);
  assert.equal(out.title, `Took ${idea.name} out of Kept`);
  assert.deepEqual(out.idea, { id: idea.id, name: idea.name, onBoard: true, kept: false });
});

test('a shuffle saves the ideas it takes away, and Restore puts one back in place of an idea not kept', () => {
  const s = started();
  const [a, b, c] = industryIdeas(s, 'voice-memory');
  a.model3d = { hash: 'x', stl_b64: 'big' };
  applyAction(s, { action: 'shortlist', ideaId: b.id, on: true });
  shuffleIdeas(s, 'voice-memory');
  assert.deepEqual(s.ideas_archive.map((x) => [x.idea.id, x.why]), [[a.id, 'shuffle_ideas'], [c.id, 'shuffle_ideas']]);
  assert.equal(s.ideas_archive[0].idea.model3d, null, 'the large 3D model is not saved');

  const shuffled = step(s, 'ideas_shuffled');
  assert.deepEqual(shuffled.restore[0].ideas.map((x) => [x.name, x.state]), [[a.name, 'saved'], [c.name, 'saved']]);
  assert.equal(shuffled.restore[0].offBoard, false);

  const fresh = industryIdeas(s, 'voice-memory').filter((x) => x !== b);
  s.novelty = { points: { [fresh[0].id]: { index: 90 }, [fresh[1].id]: { index: 40 } } };
  const r = board.applyRestoreIdeas(s, { ids: [a.id] });
  const now = industryIdeas(s, 'voice-memory');
  assert.equal(now.length, 3);
  assert.ok(now.some((x) => x.id === a.id) && now.includes(b));
  assert.deepEqual(r.madeRoom.map((x) => x.id), [fresh[1].id], 'the idea with the lowest novelty makes room');
  assert.ok(s.ideas_archive.some((x) => x.idea.id === fresh[1].id && x.why === 'made_room'), 'and is saved in turn');
  assert.ok(!s.ideas_archive.some((x) => x.idea.id === a.id));

  assert.equal(step(s, 'ideas_shuffled').restore[0].ideas[0].state, 'back');
  const restored = step(s, 'ideas_restored');
  assert.equal(restored.title, `Restored ${a.name}`);
  assert.deepEqual(restorableIds(restored.restore[0]), [fresh[1].id]);
});

test('Bring back: an industry that was shuffled away comes back with its ideas and obvious answer', () => {
  const s = started();
  const gone = s.industries[0];
  const ideas = industryIdeas(s, gone).map((x) => x.id);
  const obvious = obviousIdea(s, gone);
  const picks = board.pickIndustries(s.brief, { current: s.industries, seen: s.industries_seen });
  board.applyIndustries(s, { reason: 'shuffle', industries: picks.map((p) => p.id), result: runPlans(s, board.planIndustries(s, picks, PROVIDER_IDS, board.seededRng('b'))), newId });
  assert.ok(!s.industries.includes(gone));

  const g = step(s, 'industries_shown').restore.find((x) => x.industry.id === gone);
  assert.equal(g.offBoard, true);
  assert.deepEqual(restorableIds(g), ideas);
  board.applyRestoreIdeas(s, { ids: restorableIds(g) });
  assert.ok(s.industries.includes(gone));
  assert.deepEqual(industryIdeas(s, gone).map((x) => x.id), ideas);
  assert.equal(obviousIdea(s, gone), obvious);
  assert.deepEqual(s.events.at(-1).detail.industries_back.map((x) => x.id), [gone]);
});

test('Restore refuses rather than overfill: a full board, or an industry whose places are all kept', () => {
  const s = started();
  const removed = s.industries[0];
  board.applyRemoveIndustry(s, { industry: removed });
  const ids = restorableIds(step(s, 'industries_shown').restore[0]);
  assert.equal(ids.length, 3);
  // Fill the board up to the limit with industries that are not on it.
  const spare = require('../config/tank/industries.ts').INDUSTRIES.map((x) => x.id).filter((id) => id !== removed && !s.industries.includes(id));
  while (s.industries.length < INDUSTRIES_MAX) s.industries.push(spare.shift());
  assert.throws(() => board.applyRestoreIdeas(s, { ids }), /holds up to/);

  const t = started();
  const ind = t.industries[1];
  const [a] = industryIdeas(t, ind);
  shuffleIdeas(t, ind);
  for (const x of industryIdeas(t, ind)) x.shortlisted = true;
  assert.throws(() => board.applyRestoreIdeas(t, { ids: [a.id] }), /Every place in .* is kept/);
  assert.throws(() => board.applyRestoreIdeas(t, { ids: ['nope'] }), /no longer saved/);
});

test('Go back: an augmented idea returns to the version before, and going back can be undone', () => {
  const s = started();
  const idea = industryIdeas(s, 'voice-memory')[0];
  const first = idea.name;
  const job = board.augmentJob(s, idea, 'Make it smaller.');
  board.applyAugment(s, { ideaId: idea.id, instruction: 'Make it smaller.', reply: job.schema.parse(job.demo()), provider: 'claude', model: 'demo', demo: true, prompt_version: '1.0', now: new Date('2026-12-10T10:00:00Z') });
  const second = idea.name;
  assert.notEqual(first, second);

  const aug = step(s, 'idea_augmented');
  assert.equal(aug.said, 'Make it smaller.');
  assert.deepEqual(aug.goBack, { ideaId: idea.id, replacedAt: '2026-12-10T10:00:00.000Z', name: first });

  idea.model3d = { hash: 'x' };
  s.novelty = { points: { [idea.id]: { index: 60 } } };
  board.applyRevertIdea(s, { ideaId: idea.id, replacedAt: aug.goBack.replacedAt, now: new Date('2026-12-10T10:05:00Z') });
  assert.equal(idea.name, first);
  assert.equal(idea.model3d, null);
  assert.equal(s.novelty.points[idea.id], undefined, 'novelty is measured again');
  assert.deepEqual(idea.earlier.map((v) => v.name), [second], 'the newer version is saved, the old one is not doubled');
  assert.equal(step(s, 'idea_augmented').goBack, null, 'that version is on the board now');

  const back = step(s, 'idea_reverted');
  assert.equal(back.title, `Went back to ${first}`);
  board.applyRevertIdea(s, { ideaId: idea.id, replacedAt: back.goBack.replacedAt, now: new Date('2026-12-10T10:06:00Z') });
  assert.equal(idea.name, second);
  assert.throws(() => board.applyRevertIdea(s, { ideaId: idea.id, replacedAt: 'nope' }), /no longer saved/);
});

test('the saved ideas are capped, oldest first', () => {
  const s = started();
  for (let k = 0; k < 30; k++) shuffleIdeas(s, 'voice-memory', `s${k}`);
  assert.equal(s.ideas_archive.length, board.ARCHIVE_MAX);
  const steps = choiceSteps(s).filter((x) => x.type === 'ideas_shuffled');
  assert.ok(steps[0].restore[0].ideas.every((x) => x.state === 'lost'), 'the oldest can no longer come back');
  assert.ok(steps.at(-1).restore[0].ideas.every((x) => x.state === 'saved'));
});
