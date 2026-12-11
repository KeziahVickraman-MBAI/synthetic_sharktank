/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// Core of the Deep Tank journey: the brief builder, the stage gates, the quick session actions.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const { buildBrief, splitConstraints, briefText, composeChallenge } = require('../src/lib/tank/brief.ts');
const { stageStates, nextStage, lockReason, STAGE_IDS } = require('../src/lib/tank/flow.ts');
const { applyAction, typicalBaseline, MAX_SHORTLIST } = require('../src/lib/tank/actions.ts');
const { fixtureSession } = require('../src/lib/tank/demo/fixture.ts');
const { EXAMPLE_ANSWERS } = require('../config/tank/questions.ts');
const { EXAMPLE_BASELINE, EXAMPLE_PLATFORM, EXAMPLE_CARDS } = require('../src/lib/tank/demo/example.ts');
const { BaselineIdeasOutput, PlatformIdeasOutput, EMPTY_ANSWERS, LENS_IDS } = require('../src/lib/tank/types.ts');

const blank = () => ({ id: 't', kind: 'tank', version: 1, created_at: '', updated_at: '', mode: 'demo', example: false, answers: { ...EMPTY_ANSWERS }, brief: null, play: { cards: [], personas: [], deals: 0, wildcards: 0 }, runs: [], ideas: [], novelty: null, panel: null, winner: null, events: [], prompt_versions_used: {} });

test('constraints become a list whether written as lines, semicolons or sentences', () => {
  assert.deepEqual(splitConstraints('No batteries\n- Fits a 12 cm sill\n3) Food safe.'), ['No batteries', 'Fits a 12 cm sill', 'Food safe']);
  assert.deepEqual(splitConstraints('No batteries; fits a sill; food safe'), ['No batteries', 'fits a sill', 'food safe']);
  assert.deepEqual(splitConstraints('No batteries. Fits a sill.'), ['No batteries', 'Fits a sill']);
  assert.deepEqual(splitConstraints('   '), []);
});

test('the brief is structured from the five answers and keeps Stage 2 choices when rebuilt', () => {
  const b = buildBrief(EXAMPLE_ANSWERS);
  assert.equal(b.constraints.length, 6);
  assert.match(b.challenge, /^How might we design a new physical product for busy working parents in city flats/);
  assert.equal(b.provocation, null);
  const again = buildBrief({ ...EXAMPLE_ANSWERS, budget: 'SGD 10' }, { ...b, provocation: EXAMPLE_CARDS[0] });
  assert.equal(again.budget, 'SGD 10');
  assert.equal(again.provocation.id, EXAMPLE_CARDS[0].id);
  assert.ok(briefText(b).includes('Constraints:\n- The AI is the product'));
  assert.ok(composeChallenge({ target_user: '', problem: '' }).includes('[who it is for]'));
});

test('the optional product profile reaches the brief text only when filled in', () => {
  const { EXAMPLE_PROFILE } = require('../config/tank/questions.ts');
  assert.ok(!briefText(buildBrief(EXAMPLE_ANSWERS)).includes('Product profile'));
  const b = buildBrief(EXAMPLE_ANSWERS, null, { ...EXAMPLE_PROFILE, ai_cost: '  ' });
  assert.equal(b.profile.ai_cost, undefined);
  assert.equal(Object.keys(b.profile).length, 9);
  assert.match(briefText(b), /Product profile[^\n]*\n- Which AI electronics trend/);
  const s = blank();
  applyAction(s, { action: 'set_profile', profile: { price_model: 'SGD 129' } });
  assert.equal(s.profile.price_model, 'SGD 129');
  assert.equal(s.profile.trend_gap, '');
});

test('stages unlock in order and each lock has a plain reason', () => {
  const s = blank();
  let st = stageStates(s);
  assert.equal(st.brief, 'open');
  for (const id of STAGE_IDS.filter((x) => x !== 'brief')) assert.equal(st[id], 'locked', id);
  assert.equal(nextStage(s), 'brief');
  assert.equal(lockReason('generate', s), 'Confirm your brief first.');

  s.answers = { ...EXAMPLE_ANSWERS };
  applyAction(s, { action: 'confirm_brief' });
  st = stageStates(s);
  assert.equal(st.brief, 'done');
  assert.equal(st.play, 'open');
  assert.equal(st.generate, 'locked');
  assert.match(lockReason('generate', s), /what-if card in Explore/);

  applyAction(s, { action: 'choose_provocation', text: 'The pot must survive a fall from a bicycle.' });
  assert.equal(stageStates(s).play, 'done');
  assert.equal(nextStage(s), 'generate');
  assert.equal(s.brief.provocation.kind, 'custom');
});

test('a full sample session reports every stage up to the Sharks as done, and the report as open until a winner is crowned', () => {
  const s = fixtureSession('fx');
  const st = stageStates(s);
  for (const id of ['brief', 'play', 'generate', 'sharks']) assert.equal(st[id], 'done', id);
  assert.deepEqual(STAGE_IDS, ['brief', 'play', 'generate', 'studio', 'sharks', 'report']); // the Idea Tree and Divergence screens are no longer in the journey
  assert.equal(st.report, 'open');
  applyAction(s, { action: 'crown', ideaId: s.panel.recommendation.idea_id });
  assert.equal(stageStates(s).report, 'done');
  assert.equal(s.winner.decision, 'accepted');
  assert.equal(s.winner.baseline_id, s.panel.control_id);
});

test('the brief, provocation and persona lock once ideas exist', () => {
  const s = fixtureSession('fx');
  for (const body of [{ action: 'set_answers', answers: { budget: 'x' } }, { action: 'load_example' }, { action: 'confirm_brief' }, { action: 'update_brief', brief: { budget: 'x' } }, { action: 'choose_provocation', text: 'A new rule to break here' }, { action: 'choose_persona', persona: null }])
    assert.throws(() => applyAction(s, body), /locked once ideas exist/, body.action);
});

test('the brief needs all five answers, and an unknown action is refused', () => {
  const s = blank();
  s.answers.target_user = 'People who cook';
  assert.throws(() => applyAction(s, { action: 'confirm_brief' }), /answer every question \(4 left\)/);
  assert.throws(() => applyAction(s, { action: 'nonsense' }), /Unknown action/);
  assert.throws(() => applyAction(s, { action: 'choose_provocation', text: 'short' }), /Confirm your brief first/);
});

test('the shortlist holds at most four ideas and pruning never deletes', () => {
  const s = fixtureSession('fx');
  const count = () => s.ideas.filter((i) => i.shortlisted).length;
  assert.equal(count(), 3);
  const others = s.ideas.filter((i) => !i.shortlisted);
  applyAction(s, { action: 'shortlist', ideaId: others[0].id, on: true });
  assert.equal(count(), MAX_SHORTLIST);
  assert.throws(() => applyAction(s, { action: 'shortlist', ideaId: others[1].id, on: true }), /You can keep 4 ideas/);
  applyAction(s, { action: 'shortlist', ideaId: others[0].id, on: false });
  assert.equal(count(), 3);
  const before = s.ideas.length;
  applyAction(s, { action: 'prune', ideaId: s.ideas.find((i) => i.planted).id });
  assert.equal(s.ideas.length, before);
  assert.equal(s.ideas.filter((i) => i.pruned).length, 1);
  assert.throws(() => applyAction(s, { action: 'prune', ideaId: 'missing' }), /could not be found/);
});

test('planting an idea whose parents are not in the tree makes it a seed', () => {
  const s = fixtureSession('fx');
  const loose = s.ideas.find((i) => !i.planted && i.set === 'platform');
  applyAction(s, { action: 'plant', ideaId: loose.id });
  assert.ok(loose.planted && loose.seed);
});

test('overruling the panel needs a reason, and the comparison design must be a baseline idea', () => {
  const s = fixtureSession('fx');
  const second = s.panel.ranking[1].idea_id;
  assert.throws(() => applyAction(s, { action: 'crown', ideaId: second }), /Say why/);
  assert.throws(() => applyAction(s, { action: 'crown', ideaId: second, reason: 'Cheaper to tool', baselineId: s.panel.ranking[0].idea_id }), /must be one of the baseline ideas/);
  applyAction(s, { action: 'crown', ideaId: second, reason: 'Cheaper to tool' });
  assert.equal(s.winner.decision, 'override');
  assert.throws(() => applyAction(s, { action: 'crown', ideaId: s.ideas.find((i) => !s.panel.option_ids.includes(i.id)).id, reason: 'x y z' }), /the Sharks judged/);
  applyAction(s, { action: 'uncrown' });
  assert.equal(s.winner, null);
});

test('the most typical baseline idea is the one nearest the baseline centre', () => {
  const s = fixtureSession('fx');
  assert.equal(typicalBaseline(s).name, 'AI Assistant Speaker');
  s.novelty = null;
  assert.equal(typicalBaseline(s).set, 'baseline');
});

test('the scripted example ideas satisfy the model-output schemas, three per lane per set', () => {
  for (const lane of ['claude', 'glm', 'kimi']) {
    assert.equal(BaselineIdeasOutput.parse({ ideas: EXAMPLE_BASELINE[lane] }).ideas.length, 3);
    assert.equal(PlatformIdeasOutput.parse({ ideas: EXAMPLE_PLATFORM[lane] }).ideas.length, 3);
  }
  const names = [...Object.values(EXAMPLE_BASELINE), ...Object.values(EXAMPLE_PLATFORM)].flat().map((i) => i.name);
  assert.equal(new Set(names).size, 18);
});

test('the sample session is internally consistent', () => {
  const s = fixtureSession('fx');
  const ids = new Set(s.ideas.map((i) => i.id));
  assert.equal(ids.size, s.ideas.length);
  for (const i of s.ideas) for (const p of i.parents) assert.ok(ids.has(p), `${i.name} has a missing parent`);
  assert.equal(s.novelty.n, s.ideas.length);
  for (const i of s.ideas) assert.ok(s.novelty.points[i.id], `${i.name} has no novelty point`);
  assert.equal(s.panel.evaluations.length, s.panel.option_ids.length * 4);
  for (const e of s.panel.evaluations) for (const l of LENS_IDS) assert.ok(e.scores[l] >= 1 && e.scores[l] <= 10);
  assert.equal(s.panel.ranking[0].idea_id, s.panel.recommendation.idea_id);
  assert.ok(s.panel.evaluations.filter((e) => e.shark_id !== 'snarks').every((e) => e.generic_penalty === 0));
});

test('trying another what-if carries the brief but isolates all generated work', () => {
  const { branchExploration } = require('../src/lib/tank/exploration.ts');
  const original = fixtureSession('tank_original');
  original.profile = { ...require('../config/tank/questions.ts').EXAMPLE_PROFILE };
  const snapshot = structuredClone(original);
  const fresh = { ...blank(), id: 'tank_branch' };
  const branch = branchExploration(original, fresh);
  assert.equal(branch.id, 'tank_branch');
  assert.equal(branch.exploration_parent, original.id);
  assert.equal(branch.brief.challenge, original.brief.challenge);
  assert.equal(branch.brief.provocation, null);
  assert.equal(branch.brief.persona, null);
  assert.deepEqual(branch.answers, original.answers);
  assert.deepEqual(branch.profile, original.profile);
  assert.deepEqual(branch.ideas, []);
  assert.deepEqual(branch.runs, []);
  assert.equal(branch.panel, null);
  assert.equal(branch.winner, null);
  assert.equal(branch.novelty, null);
  assert.equal(lockReason('play', branch), null);
  assert.ok(lockReason('generate', branch));
  assert.ok(lockReason('sharks', branch));
  branch.answers.problem = 'A new direction';
  branch.brief.constraints.push('New constraint');
  branch.profile[Object.keys(branch.profile)[0]] = 'Changed';
  assert.deepEqual(original, snapshot);
  assert.throws(() => branchExploration(blank(), fresh), /Confirm your brief/);
});
