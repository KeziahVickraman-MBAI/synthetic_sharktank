/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// Stage 3 (Ideas): industry picks, the shuffles, Augment with AI, the log of everything and the stage locks.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const board = require('../src/lib/tank/ideaBoard.ts');
const { sessionTimeline } = require('../src/lib/tank/timeline.ts');
const { applyAction, MAX_SHORTLIST } = require('../src/lib/tank/actions.ts');
const { STAGES, STAGE_IDS, lockReason, stageStates, stageAfter, nextStage } = require('../src/lib/tank/flow.ts');
const { INDUSTRIES, EXAMPLE_INDUSTRY_IDS, industryById } = require('../config/tank/industries.ts');
const { EXAMPLE_BY_INDUSTRY, EXAMPLE_AUGMENTS } = require('../src/lib/tank/demo/example.ts');
const { EMPTY_ANSWERS, PROVIDER_IDS, industryIdeas, obviousIdea, shortlist } = require('../src/lib/tank/types.ts');

const blank = (over = {}) => ({ id: 'tank_test01', kind: 'tank', version: 1, created_at: '', updated_at: '', mode: 'demo', example: false, answers: { ...EMPTY_ANSWERS }, brief: null, play: { cards: [], personas: [], deals: 0, wildcards: 0 }, runs: [], ideas: [], novelty: null, panel: null, winner: null, events: [], prompt_versions_used: {}, ...over });

/** A session with a confirmed example brief and a chosen what-if card. */
function ready(over = {}) {
  const s = blank(over);
  applyAction(s, { action: 'load_example' });
  applyAction(s, { action: 'confirm_brief' });
  applyAction(s, { action: 'choose_provocation', text: 'What if it only ever reported good news?' });
  return s;
}

let n = 0;
const newId = () => `i_${++n}`;

/** What the route does, without the model: plan, take every lane's scripted answer, write it in. */
function runPlans(s, plans) {
  const made = [];
  for (const plan of plans) {
    for (const slot of plan.slots) {
      const job = board.areaIdeasJob(s, plan.industry, slot);
      const out = job.schema.parse(job.demo()); // the sample answer has the shape a model's reply must have
      assert.equal(job.check(out), null);
      made.push({ industry: plan.industry.id, provider: slot.provider, model: 'demo', demo: true, prompt_version: '1.0', obvious: false, domains: slot.domains.map((d) => d.name), replies: out.ideas });
    }
    if (plan.obvious) {
      const job = board.areaObviousJob(s, plan.industry);
      made.push({ industry: plan.industry.id, provider: plan.obvious, model: 'demo', demo: true, prompt_version: '1.0', obvious: true, domains: [], replies: job.schema.parse(job.demo()).ideas });
    }
  }
  return { made, failed: [] };
}
function start(s) {
  const picks = board.pickIndustries(s.brief, { current: s.industries, seen: s.industries_seen, example: s.example });
  board.applyIndustries(s, { reason: 'start', industries: picks.map((p) => p.id), result: runPlans(s, board.planIndustries(s, picks, PROVIDER_IDS, board.seededRng('a'))), newId });
  return s;
}
function shuffleIndustries(s) {
  const picks = board.pickIndustries(s.brief, { current: s.industries, seen: s.industries_seen, example: s.example });
  board.applyIndustries(s, { reason: 'shuffle', industries: picks.map((p) => p.id), result: runPlans(s, board.planIndustries(s, picks, PROVIDER_IDS, board.seededRng('b'))), newId });
  return picks;
}

test('the deck: about 16 industries, each complete, none about plants', () => {
  assert.ok(INDUSTRIES.length >= 14 && INDUSTRIES.length <= 18);
  assert.equal(new Set(INDUSTRIES.map((x) => x.id)).size, INDUSTRIES.length);
  for (const x of INDUSTRIES) {
    assert.ok(x.name && x.description && x.icon && x.keywords.length && x.sample.obvious && x.sample.things.length === 3, x.id);
    assert.doesNotMatch(JSON.stringify(x), /plant|garden|herb/i);
  }
});

test('industry picks: four, repeatable, fitted to the brief, never the ones on screen, new ones before old', () => {
  const s = ready();
  assert.deepEqual(board.pickIndustries(s.brief, { example: true }).map((x) => x.id), EXAMPLE_INDUSTRY_IDS);

  const baby = { ...s.brief, target_user: 'Parents of a toddler', problem: 'The baby wakes at night and nobody can sleep', context_of_use: 'A shared bedroom', constraints: [] };
  const first = board.pickIndustries(baby).map((x) => x.id);
  assert.equal(first.length, 4);
  assert.deepEqual(board.pickIndustries(baby).map((x) => x.id), first); // no rng: the same every time
  assert.ok(first.includes('sleep') && first.includes('kids-learning'));

  const second = board.pickIndustries(baby, { current: first, seen: first }).map((x) => x.id);
  assert.equal(second.filter((id) => first.includes(id)).length, 0);
  // With the whole deck seen, the least recently seen come back first, but never the four on screen.
  const all = INDUSTRIES.map((x) => x.id);
  const again = board.pickIndustries(baby, { current: all.slice(-4), seen: all }).map((x) => x.id);
  assert.deepEqual(again, all.slice(0, 4));
});

test('ideas are spread across the lanes that are connected', () => {
  const s = ready();
  const kitchen = industryById('kitchen');
  assert.deepEqual(board.planIndustry(s, kitchen, ['claude', 'glm', 'kimi']).slots.map((x) => [x.provider, x.domains.length]), [['claude', 1], ['glm', 1], ['kimi', 1]]);
  assert.deepEqual(board.planIndustry(s, kitchen, ['claude', 'glm']).slots.map((x) => [x.provider, x.domains.length]), [['claude', 2], ['glm', 1]]);
  assert.deepEqual(board.planIndustry(s, kitchen, ['glm']).slots.map((x) => [x.provider, x.domains.length]), [['glm', 3]]);
  assert.equal(board.planIndustry(s, kitchen, ['glm']).obvious, 'glm');
  assert.throws(() => board.boardLanes({ ...s, mode: 'live' }, [{ id: 'claude', live: false }]), /No model is connected/);
  assert.deepEqual(board.boardLanes({ ...s, mode: 'live' }, [{ id: 'glm', live: true }]), ['glm']);
});

test('sample mode: the example brief gets four industries, three hand-written ideas and one obvious answer in each', () => {
  const s = start(ready());
  assert.deepEqual(s.industries, EXAMPLE_INDUSTRY_IDS);
  for (const id of EXAMPLE_INDUSTRY_IDS) {
    assert.deepEqual(industryIdeas(s, id).map((x) => x.name), EXAMPLE_BY_INDUSTRY[id].ideas.map((x) => x.name));
    assert.equal(obviousIdea(s, id).name, EXAMPLE_BY_INDUSTRY[id].obvious.name);
    assert.equal(new Set(industryIdeas(s, id).map((x) => x.provider)).size, 3); // one idea from each lane
  }
  assert.equal(s.ideas.length, 16);
  assert.equal(new Set(s.ideas.map((x) => x.name)).size, 16);
  assert.doesNotMatch(JSON.stringify(s.ideas), /herb|planter|windowsill/i);
  // a second "start" changes nothing
  assert.equal(board.applyIndustries(s, { reason: 'start', industries: ['sleep'], result: { made: [], failed: [] }, newId }), false);
  assert.deepEqual(s.industries, EXAMPLE_INDUSTRY_IDS);
});

test('sample mode works for a brief that is not the example', () => {
  const s = blank();
  applyAction(s, { action: 'set_answers', answers: { target_user: 'Dog owners in flats', problem: 'The dog barks all day when left alone', context: 'A living room', constraints: 'No camera', budget: 'SGD 5,000' } });
  applyAction(s, { action: 'confirm_brief' });
  applyAction(s, { action: 'choose_provocation', text: 'What if the dog was the customer?' });
  start(s);
  assert.equal(s.industries.length, 4);
  assert.ok(s.industries.includes('pets'));
  assert.equal(s.ideas.filter((x) => x.set === 'platform').length, 12);
  assert.equal(s.ideas.filter((x) => x.set === 'baseline').length, 4);
  assert.equal(new Set(s.ideas.map((x) => x.name)).size, 16);
  assert.match(s.ideas.find((x) => x.set === 'platform').description, /dog was the customer/);
  // the three ideas of an industry attach to three different things
  assert.equal(new Set(industryIdeas(s, 'pets').map((x) => x.name.split(' ').slice(1).join(' '))).size, 3);
});

test('shuffle industries: four different industries, kept ideas stay, obvious answers stay as the yardstick', () => {
  const s = start(ready());
  const keep = industryIdeas(s, 'voice-memory')[0];
  applyAction(s, { action: 'shortlist', ideaId: keep.id });
  const before = s.ideas.filter((x) => x.set === 'platform' && !x.shortlisted).map((x) => x.name);
  s.novelty = { points: Object.fromEntries(s.ideas.map((x) => [x.id, { index: 50 }])) };

  const picks = shuffleIndustries(s);
  assert.equal(picks.length, 4);
  assert.equal(picks.filter((p) => EXAMPLE_INDUSTRY_IDS.includes(p.id)).length, 0);
  assert.deepEqual(s.industries, picks.map((p) => p.id));
  assert.deepEqual(s.industries_seen, [...EXAMPLE_INDUSTRY_IDS, ...s.industries]);
  assert.ok(s.ideas.includes(keep) && keep.shortlisted && keep.industry === 'voice-memory');
  assert.equal(s.ideas.filter((x) => before.includes(x.name)).length, 0);
  assert.equal(s.ideas.filter((x) => x.set === 'baseline').length, 8); // the old four and the new four
  for (const p of picks) assert.equal(industryIdeas(s, p.id).length, 3);
  assert.equal(Object.keys(s.novelty.points).length, 16 - 11); // the points of the 11 ideas that went are gone

  const shown = s.events.filter((e) => e.type === 'industries_shown').at(-1).detail;
  assert.equal(shown.reason, 'shuffle');
  assert.equal(shown.removed.length, 11);
  assert.deepEqual(shown.kept, [{ id: keep.id, name: keep.name }]);
  assert.deepEqual(shown.replaced.map((x) => x.id), EXAMPLE_INDUSTRY_IDS);
});

test('shuffle ideas: only the ideas that are not kept are replaced, and the obvious answer stays', () => {
  const s = start(ready());
  const [a, b, c] = industryIdeas(s, 'kids-learning');
  const obvious = obviousIdea(s, 'kids-learning');
  applyAction(s, { action: 'shortlist', ideaId: b.id });
  assert.equal(board.shuffleCount(s, 'kids-learning'), 2);
  const plan = board.planIndustry(s, industryById('kids-learning'), PROVIDER_IDS, { count: 2, turn: 1, rng: board.seededRng('c') });
  assert.equal(plan.obvious, null);
  assert.equal(plan.slots.reduce((sum, x) => sum + x.domains.length, 0), 2);
  board.applyShuffleIdeas(s, { industry: 'kids-learning', result: runPlans(s, [plan]), newId });

  const now = industryIdeas(s, 'kids-learning');
  assert.equal(now.length, 3);
  assert.ok(now.includes(b));
  assert.ok(!now.includes(a) && !now.includes(c));
  assert.equal(obviousIdea(s, 'kids-learning'), obvious);
  assert.equal(industryIdeas(s, 'voice-memory').length, 3); // other industries are untouched
  const e = s.events.at(-1);
  assert.equal(e.type, 'ideas_shuffled');
  assert.deepEqual(e.detail.removed.map((x) => x.name), [a.name, c.name]);
  assert.deepEqual(e.detail.kept.map((x) => x.name), [b.name]);
  assert.equal(e.detail.ideas.length, 2);

  // every idea kept: nothing to shuffle; no answer: nothing changes
  for (const x of industryIdeas(s, 'kids-learning')) x.shortlisted = true;
  assert.equal(board.shuffleCount(s, 'kids-learning'), 0);
  const names = s.ideas.map((x) => x.name);
  board.applyShuffleIdeas(s, { industry: 'voice-memory', result: { made: [], failed: [{ industry: 'voice-memory', provider: 'glm', error: 'offline' }] }, newId });
  assert.deepEqual(s.ideas.map((x) => x.name), names);
  assert.equal(s.events.at(-1).type, 'ideas_failed');
});

test('augment: the improved version takes the idea\'s place and the earlier version is remembered', () => {
  const s = start(ready());
  const idea = industryIdeas(s, 'voice-memory').find((x) => x.name === 'Doc Slip');
  applyAction(s, { action: 'shortlist', ideaId: idea.id });
  idea.model3d = { hash: 'x' };
  s.novelty = { points: { [idea.id]: { index: 70 } } };
  const at = s.ideas.indexOf(idea);

  const job = board.augmentJob(s, idea, null);
  const reply = job.schema.parse(job.demo());
  assert.equal(job.check(reply), null);
  assert.equal(reply.name, EXAMPLE_AUGMENTS['Doc Slip'].name);
  board.applyAugment(s, { ideaId: idea.id, instruction: null, reply, provider: 'claude', model: 'demo', demo: true, prompt_version: '1.0' });

  assert.equal(s.ideas.indexOf(idea), at); // same place, same id
  assert.equal(idea.name, 'Doc Slip Pair');
  assert.equal(idea.earlier.length, 1);
  assert.equal(idea.earlier[0].name, 'Doc Slip');
  assert.match(idea.earlier[0].pitch, /card-thin clip/);
  assert.equal(idea.shortlisted, true);
  assert.equal(idea.industry, 'voice-memory');
  assert.equal(idea.model3d, null); // the 3D model was of the earlier version
  assert.equal(s.novelty.points[idea.id], undefined); // and so was the novelty number
  assert.equal(shortlist(s).length, 1);

  // a second round, with an instruction
  const again = board.augmentJob(s, idea, 'Make it work for coffee drinkers too.').demo();
  board.applyAugment(s, { ideaId: idea.id, instruction: 'Make it work for coffee drinkers too.', reply: again, provider: 'glm', model: 'demo', demo: true, prompt_version: '1.0' });
  assert.deepEqual(idea.earlier.map((v) => v.name), ['Doc Slip', 'Doc Slip Pair']);
  assert.match(idea.description, /coffee drinkers/);
  assert.equal(idea.driver, 'human');
  assert.equal(idea.instruction, 'Make it work for coffee drinkers too.');
  const e = s.events.at(-1);
  assert.equal(e.type, 'idea_augmented');
  assert.equal(e.detail.before, 'Doc Slip Pair');
  assert.equal(e.detail.after, idea.name);
  assert.equal(e.detail.version, 3);
  assert.equal(board.applyAugment(s, { ideaId: 'gone', instruction: null, reply, provider: 'claude', model: 'demo', demo: true, prompt_version: '1.0' }), null);
});

test('keep: at most four, and the log records each one', () => {
  const s = start(ready());
  const ideas = s.ideas.filter((x) => x.set === 'platform');
  for (const x of ideas.slice(0, MAX_SHORTLIST)) applyAction(s, { action: 'shortlist', ideaId: x.id });
  assert.throws(() => applyAction(s, { action: 'shortlist', ideaId: ideas[MAX_SHORTLIST].id }), /You can keep 4 ideas/);
  applyAction(s, { action: 'shortlist', ideaId: ideas[0].id, on: false });
  assert.equal(shortlist(s).length, 3);
  assert.deepEqual(s.events.at(-1), { at: s.events.at(-1).at, type: 'idea_unshortlisted', detail: { id: ideas[0].id, idea: ideas[0].name, industry: ideas[0].industry } });
});

test('the timeline tells the whole story in order, in plain English', () => {
  const s = start(ready());
  const idea = industryIdeas(s, 'voice-memory')[0];
  applyAction(s, { action: 'shortlist', ideaId: idea.id });
  board.applyAugment(s, { ideaId: idea.id, instruction: 'Add a second card.', reply: board.augmentJob(s, idea, 'Add a second card.').demo(), provider: 'claude', model: 'demo', demo: true, prompt_version: '1.0' });
  board.applyShuffleIdeas(s, { industry: 'language', result: runPlans(s, [board.planIndustry(s, industryById('language'), PROVIDER_IDS, { rng: board.seededRng('d') })]), newId });
  shuffleIndustries(s);
  s.events.forEach((e, k) => (e.at = new Date(Date.UTC(2026, 11, 9, 10, 0, k)).toISOString()));

  const steps = sessionTimeline(s);
  assert.deepEqual(steps.map((x) => x.at), [...steps.map((x) => x.at)].sort());
  for (const x of steps) {
    assert.deepEqual(Object.keys(x).sort(), ['at', 'detail', 'ideaIds', 'kind', 'title']);
    assert.ok(x.title && typeof x.detail === 'string' && Array.isArray(x.ideaIds));
    assert.doesNotMatch(`${x.title} ${x.detail}`, /rule-break|provocation|undefined|\[object/i);
  }
  const kinds = steps.map((x) => x.kind);
  assert.deepEqual(kinds.slice(0, 4), ['brief', 'brief', 'explore', 'industries']);
  assert.deepEqual(kinds.slice(4, 8), ['ideas', 'ideas', 'ideas', 'ideas']);
  assert.deepEqual(kinds.slice(8, 12), ['keep', 'augment', 'shuffle', 'shuffle']);

  const by = (title) => steps.find((x) => x.title.startsWith(title));
  assert.match(by('3 ideas for AI voice notes and memory').detail, /“Doc Slip”.*Obvious answer: “AI Voice Note Recorder”.*Forced analogies: Letterpress printing/);
  assert.equal(by('3 ideas for AI voice notes and memory').ideaIds.length, 4);
  assert.equal(by('Kept “Doc Slip”').ideaIds[0], idea.id);
  assert.match(by('Augmented “Doc Slip” with AI').detail, /Instruction: “Add a second card.”.*“Doc Slip” became “Doc Slip Pair”/);
  assert.match(by('Shuffled ideas in AI translation and languages').detail, /New: “.*Shuffled away: “Talkspan”, “Stepline”, “Scenedial”/);
  assert.match(by('Shuffled industries').detail, /Now showing: .*In place of: AI voice notes and memory.*Shuffled away: .*Kept: “Doc Slip Pair”/);
  assert.equal(sessionTimeline({ events: [{ at: '2026', type: 'session_created' }, { at: '2026', type: 'something_new' }] }).length, 1);
});

test('the journey has six stages and each lock says what to do', () => {
  assert.deepEqual(STAGES.map((x) => `${x.n} ${x.title}`), ['1 Brief', '2 Explore', '3 Ideas', '4 Prototype', '5 Sharks', '6 Plan']);
  assert.deepEqual(STAGE_IDS, ['brief', 'play', 'generate', 'studio', 'sharks', 'report']);
  assert.equal(stageAfter('generate'), 'studio');
  assert.equal(stageAfter('report'), null);
  assert.doesNotMatch(JSON.stringify(STAGES), /break|Play\b|Generate|Report/);

  const s = blank();
  assert.equal(lockReason('play', s), 'Confirm your brief first.');
  applyAction(s, { action: 'load_example' });
  applyAction(s, { action: 'confirm_brief' });
  assert.equal(lockReason('generate', s), 'Pick one what-if card in Explore first.');
  assert.equal(nextStage(s), 'play');
  applyAction(s, { action: 'choose_provocation', text: 'What if it only ever reported good news?' });
  assert.equal(s.brief.provocation.title, 'Your own what-if');
  assert.equal(lockReason('generate', s), null);
  start(s);
  assert.equal(lockReason('studio', s), 'Keep at least one idea first.');
  assert.equal(lockReason('sharks', s), 'Keep at least one idea first.');
  assert.equal(stageStates(s).generate, 'open');
  applyAction(s, { action: 'shortlist', ideaId: s.ideas.find((x) => x.set === 'platform').id });
  assert.equal(lockReason('studio', s), null);
  assert.equal(lockReason('sharks', s), null);
  assert.equal(stageStates(s).generate, 'done');
  assert.equal(lockReason('report', s), 'Let the Sharks judge your kept ideas first.');
  assert.equal(nextStage(s), 'studio');
});

test('the summary line compares distance from the average answer', () => {
  assert.equal(board.spreadLine(blank()), null);
  const measured = (mean_dist) => blank({ novelty: { baseline_radius: 0.2, sets: { platform: { mean_dist } } } });
  assert.equal(board.spreadLine(measured(0.44)), 'Your ideas sit 2.2× as far from the average answer as the obvious answers do.');
  assert.match(board.spreadLine(measured(0.2)), /about as close/);
});

test('your own industries: they take places on the board, the catalogue fills the rest, and every screen can name them', () => {
  const { makeCustomIndustry, industryIn } = require('../config/tank/industries.ts');
  const own = [makeCustomIndustry({ name: '  Balcony   gardening ', description: '' }), makeCustomIndustry({ name: 'Elderly care', description: 'Help for grandparents living alone.' })];
  assert.equal(makeCustomIndustry({ name: '   ' }), null);
  assert.equal(own[0].name, 'Balcony gardening');
  assert.equal(own[0].id, 'custom-balcony-gardening');
  assert.equal(makeCustomIndustry({ name: 'BALCONY gardening' }).id, own[0].id, 'the same name finds the same industry');
  assert.ok(own[0].description.length > 10);

  // first time: nothing on screen yet
  const s = ready();
  const picks = board.pickIndustries(s.brief, { fixed: own, current: s.industries, seen: s.industries_seen, example: true });
  assert.equal(picks.length, 4);
  assert.deepEqual(picks.slice(0, 2).map((p) => p.id), own.map((o) => o.id));
  assert.equal(new Set(picks.map((p) => p.id)).size, 4);
  assert.equal(board.pickIndustries(s.brief, { fixed: [...own, ...own, ...own].slice(0, 6) }).length, 4, 'never more than four');

  const result = runPlans(s, board.planIndustries(s, picks, PROVIDER_IDS));
  assert.ok(board.applyIndustries(s, { reason: 'start', industries: picks.map((p) => p.id), custom: own, result, newId }));
  assert.deepEqual(s.custom_industries.map((x) => x.id), own.map((x) => x.id));
  assert.equal(board.shownIndustries(s).length, 4);
  assert.equal(board.shownIndustries(s)[0].name, 'Balcony gardening');
  assert.equal(industryIn(s.custom_industries, 'custom-elderly-care').name, 'Elderly care');
  assert.equal(industryIdeas(s, 'custom-balcony-gardening').length, 3);
  assert.ok(obviousIdea(s, 'custom-balcony-gardening'));
  const ev = s.events.find((e) => e.type === 'industries_shown');
  assert.deepEqual(ev.detail.industries.slice(0, 2).map((x) => x.name), ['Balcony gardening', 'Elderly care']);

  // later: swapping in one more of your own replaces places on screen; the earlier ones stay named
  const more = makeCustomIndustry({ name: 'Home cinema' });
  const again = board.pickIndustries(s.brief, { fixed: [more], current: s.industries, seen: s.industries_seen });
  assert.equal(again[0].id, 'custom-home-cinema');
  assert.equal(again.filter((p) => s.industries.includes(p.id)).length, 0, 'none of the four on screen come back');
  board.applyIndustries(s, { reason: 'shuffle', industries: again.map((p) => p.id), custom: [more], result: runPlans(s, board.planIndustries(s, again, PROVIDER_IDS)), newId });
  assert.ok(s.custom_industries.some((x) => x.id === 'custom-home-cinema') && s.custom_industries.some((x) => x.id === 'custom-elderly-care'));
  assert.equal(board.industryOf(s, 'custom-elderly-care').name, 'Elderly care');
});

test('add and remove an industry: the plus adds one with its ideas, the minus keeps kept ideas and the obvious answer, one always stays', () => {
  const { makeCustomIndustry, industryById, INDUSTRIES_MAX } = require('../config/tank/industries.ts');
  const s = start(ready());
  assert.equal(s.industries.length, 4);

  // plus: a typed industry, then one from the list
  const own = makeCustomIndustry({ name: 'Elderly care' });
  assert.ok(board.applyAddIndustry(s, { industry: own, custom: true, result: runPlans(s, board.planIndustries(s, [own], PROVIDER_IDS)), newId }));
  assert.equal(s.industries.length, 5);
  assert.equal(s.industries.at(-1), 'custom-elderly-care');
  assert.equal(industryIdeas(s, 'custom-elderly-care').length, 3);
  assert.ok(obviousIdea(s, 'custom-elderly-care'));
  const kitchen = industryById('kitchen');
  assert.ok(board.applyAddIndustry(s, { industry: kitchen, custom: false, result: runPlans(s, board.planIndustries(s, [kitchen], PROVIDER_IDS)), newId }));
  assert.equal(s.industries.length, 6);
  assert.equal(INDUSTRIES_MAX, 6);
  assert.equal(board.applyAddIndustry(s, { industry: kitchen, custom: false, result: { made: [], failed: [] }, newId }), false, 'the same industry cannot be added twice');
  assert.deepEqual(board.shownIndustries(s).map((x) => x.id), s.industries);

  // minus: what the dialog will say, then the removal
  const keep = industryIdeas(s, 'custom-elderly-care')[0];
  applyAction(s, { action: 'shortlist', ideaId: keep.id });
  assert.deepEqual(board.removalEffect(s, 'custom-elderly-care'), { goes: 2, stays: 1 });
  const obvious = obviousIdea(s, 'custom-elderly-care');
  const gone = board.applyRemoveIndustry(s, { industry: 'custom-elderly-care' });
  assert.equal(gone.length, 2);
  assert.equal(s.industries.length, 5);
  assert.ok(!s.industries.includes('custom-elderly-care'));
  assert.ok(s.ideas.includes(keep) && keep.shortlisted, 'a kept idea stays');
  assert.ok(s.ideas.includes(obvious), 'the obvious answer stays as the yardstick');
  assert.equal(industryIdeas(s, 'custom-elderly-care').length, 1);
  assert.equal(board.industryOf(s, 'custom-elderly-care').name, 'Elderly care', 'its name is still known for the kept idea');
  const ev = s.events.filter((e) => e.type === 'industries_shown').at(-1);
  assert.equal(ev.detail.reason, 'remove');
  assert.equal(ev.detail.removedIndustry.name, 'Elderly care');

  // removing something not on screen does nothing; the last industry cannot be removed
  assert.equal(board.applyRemoveIndustry(s, { industry: 'pets' }), null);
  for (const id of s.industries.slice(1)) board.applyRemoveIndustry(s, { industry: id });
  assert.equal(s.industries.length, 1);
  assert.equal(board.applyRemoveIndustry(s, { industry: s.industries[0] }), null);
});

test('GLM and Kimi are lanes of their own: Hugging Face ids, temperatures by stage, and ideas spread across all three lanes', () => {
  const OM = require('../config/tank/openModels.ts');
  assert.deepEqual(PROVIDER_IDS, ['claude', 'glm', 'kimi']);
  assert.deepEqual(OM.OPEN_MODELS.map((m) => [m.id, m.envVar, m.fallback]), [['glm', 'HF_MODEL_GLM', 'zai-org/GLM-5.3'], ['kimi', 'HF_MODEL_KIMI', 'moonshotai/Kimi-K3']]);
  assert.equal(OM.HF_ROUTER, 'https://router.huggingface.co/v1');
  for (const st of ['ideas:area', 'ideas:obvious', 'ideas:augment', 'generate:platform', 'tree:iterate', 'compare:area']) assert.equal(OM.temperatureFor(st), 1.0, st);
  for (const st of ['panel:bucks', 'panel:recommend']) assert.equal(OM.temperatureFor(st), 0.3, st);
  assert.equal(OM.temperatureFor('play:deal'), null);

  // the retired per-session picker: an older page may still send it; it is accepted and changes nothing
  const s = ready();
  const events = s.events.length;
  applyAction(s, { action: 'set_open_model', model: 'kimi' });
  assert.equal(s.open_model, undefined);
  assert.equal(s.events.length, events);

  // a board spreads its ideas across Claude, GLM and Kimi, and nothing new carries open_model
  const picks = board.pickIndustries(s.brief, { example: true });
  board.applyIndustries(s, { reason: 'start', industries: picks.map((p) => p.id), result: runPlans(s, board.planIndustries(s, picks, PROVIDER_IDS)), newId });
  assert.deepEqual([...new Set(s.ideas.filter((x) => x.set === 'platform').map((x) => x.provider))].sort(), ['claude', 'glm', 'kimi']);
  assert.ok(s.ideas.every((x) => !('open_model' in x)));
  const logged = s.events.filter((e) => e.type === 'ideas_made').flatMap((e) => e.detail.ideas);
  assert.ok(logged.length > 0 && logged.every((x) => !('open_model' in x) && x.model));
});

test('old sessions: the shared "open" lane becomes GLM or Kimi everywhere, and "gpt" stays readable', () => {
  const T = require('../src/lib/tank/types.ts');
  const s = start(ready());
  const [a, b, c, d] = s.ideas.filter((x) => x.set === 'platform');
  // as an earlier version saved them
  s.open_model = 'kimi';
  Object.assign(a, { provider: 'open', open_model: 'glm', model3d: { provider: 'open', model: 'm' }, earlier: [{ provider: 'open', model: 'm' }] });
  Object.assign(b, { provider: 'open', open_model: null }); // no own record: the session's choice
  Object.assign(c, { provider: 'gpt', model: 'gpt-6.2-astra' });
  s.ideas_archive = [{ idea: { ...d, provider: 'open', open_model: 'kimi' }, removed_at: 'x', why: 'shuffle_ideas' }];
  s.runs = [{ provider: 'open', set: 'platform' }, { provider: 'gpt', set: 'baseline' }];
  s.panel = { provider: 'open' };
  s.novelty = { points: {}, models: [{ provider: 'claude' }, { provider: 'gpt' }, { provider: 'open' }], disagreement: [{ a: 'claude', b: 'open' }, { a: 'gpt', b: 'open' }] };

  const out = T.normalizeLegacySession(JSON.parse(JSON.stringify(s)));
  const by = (id) => out.ideas.find((x) => x.id === id);
  assert.deepEqual([by(a.id).provider, by(a.id).model3d.provider, by(a.id).earlier[0].provider], ['glm', 'glm', 'glm']);
  assert.equal(by(b.id).provider, 'kimi');
  assert.equal(by(c.id).provider, 'gpt', 'gpt is kept, not guessed');
  assert.equal(out.ideas_archive[0].idea.provider, 'kimi');
  assert.deepEqual(out.runs.map((r) => r.provider), ['kimi', 'gpt']);
  assert.equal(out.panel.provider, 'kimi');
  assert.deepEqual(out.novelty.models.map((m) => m.provider), ['claude', 'gpt', 'kimi']);
  assert.deepEqual(out.novelty.disagreement.map((x) => `${x.a}-${x.b}`), ['claude-kimi', 'gpt-kimi']);
  assert.ok(!JSON.stringify(out).includes('"provider":"open"'));
  // running it again changes nothing
  assert.deepEqual(T.normalizeLegacySession(JSON.parse(JSON.stringify(out))), out);

  // a session with no choice recorded: the open lane was GLM
  const plain = T.normalizeLegacySession({ ideas: [{ provider: 'open' }], runs: [], panel: null, novelty: null });
  assert.equal(plain.ideas[0].provider, 'glm');

  // the export and timeline code read the gpt idea without throwing
  const exportsLib = require('../src/lib/tank/exports.ts');
  assert.equal(exportsLib.providerLabel('gpt'), 'GPT (earlier run)');
});

test('providerInfo: the three lanes by letter and shape, and a safe stand-in for any other id', () => {
  const T = require('../src/lib/tank/types.ts');
  assert.deepEqual(T.PROVIDERS.map((p) => [p.id, p.label, p.letter, p.shape]), [['claude', 'Claude', 'C', 'circle'], ['glm', 'GLM', 'Z', 'square'], ['kimi', 'Kimi', 'K', 'triangle']]);
  assert.deepEqual([T.providerInfo('gpt').label, T.providerInfo('gpt').letter, T.providerInfo('gpt').shape], ['GPT (earlier run)', 'G', 'square']);
  for (const odd of ['llama', '', null, undefined, 'open']) {
    const p = T.providerInfo(odd);
    assert.ok(p && typeof p.label === 'string' && p.label.length > 0 && typeof p.letter === 'string' && ['circle', 'square', 'triangle'].includes(p.shape), String(odd));
  }
  assert.equal(T.isProviderId('gpt'), false);
  assert.equal(T.isProviderId('kimi'), true);
});

test('compare GLM and Kimi: identical jobs for both lanes, diversity measured per model, nothing added to the board', () => {
  const C = require('../src/lib/tank/openCompare.ts');
  const s = start(ready());
  const before = s.ideas.length;
  const jobs = C.compareJobs(s, 'seed');
  assert.equal(jobs.length, s.industries.length);
  assert.ok(jobs.every((j) => j.job.stage === 'compare:area' && j.job.meta.compare === true));
  assert.deepEqual(C.compareJobs(s, 'seed').map((j) => j.job.vars), jobs.map((j) => j.job.vars), 'the same seed gives the same prompts, so both models get the identical jobs');

  // a tight cluster scores lower diversity than a spread-out one; distance is from the obvious answers' centre
  const baseline = [[1, 0, 0], [0.95, 0.05, 0], [0.9, 0.1, 0]];
  const tight = { vectors: [[0, 1, 0], [0, 0.98, 0.02], [0, 0.97, 0.03]] };
  const spread = { vectors: [[0, 1, 0], [0, 0, 1], [0.7, 0, 0.7]] };
  const [a, b] = C.compareStats([tight, spread], baseline);
  assert.equal(a.n, 3);
  assert.ok(b.diversity > a.diversity, `${b.diversity} > ${a.diversity}`);
  assert.ok(a.mean_dist > 0.5 && a.mean_index >= 0 && a.mean_index <= 100);
  const [noBase] = C.compareStats([spread], []);
  assert.equal(noBase.mean_dist, null);
  assert.ok(noBase.diversity > 0);

  const run = (model, diversity) => ({ model, model_id: model === 'glm' ? 'zai-org/GLM-5.3' : 'moonshotai/Kimi-K3', ideas: [], n: 3, diversity, mean_dist: 0.6, mean_index: 50, failed: 0, error: null });
  const result = { at: '2026-12-09T00:00:00.000Z', engine: 'lexical (fallback)', demo: false, temperature: 1, industries: [], jobs: 4, baseline_n: 4, runs: [run('glm', 0.41), run('kimi', 0.52)] };
  assert.match(C.compareVerdict(result), /^Kimi's ideas were more varied than GLM's/);
  assert.match(C.compareVerdict({ ...result, runs: [run('glm', 0.5), run('kimi', 0.505)] }), /about equally varied/);
  assert.match(C.compareVerdict({ ...result, demo: true }), /Sample run/);
  C.applyOpenCompare(s, result);
  assert.equal(s.ideas.length, before, 'the comparison does not touch the board');
  assert.equal(s.open_compare.runs.length, 2);
  const ev = s.events.at(-1);
  assert.equal(ev.type, 'open_compared');
  assert.deepEqual(ev.detail.models.map((m) => m.model_id), ['zai-org/GLM-5.3', 'moonshotai/Kimi-K3']);
});

test('every idea on a board gets its own form and main signal, picked by the server and sent to the model', () => {
  const s = ready();
  const picks = board.pickIndustries(s.brief, { example: true });
  const plans = board.planIndustries(s, picks, PROVIDER_IDS, board.seededRng('axes'));
  const slots = plans.flatMap((p) => p.slots);
  const forms = slots.flatMap((x) => x.forms.map((f) => f.name));
  const signals = slots.flatMap((x) => x.signals.map((f) => f.name));
  assert.equal(forms.length, slots.flatMap((x) => x.domains).length);
  assert.equal(new Set(forms).size, forms.length, 'no form twice on one board');
  assert.equal(new Set(signals).size, signals.length, 'no signal twice on one board');
  const job = board.areaIdeasJob(s, plans[0].industry, slots[0]);
  assert.match(job.vars.domains, new RegExp(`Form \\(kind\\): ${slots[0].forms[0].name.replace(/[()]/g, '\\$&')}`));
  const reply = job.schema.parse(job.demo());
  assert.equal(reply.ideas[0].kind, slots[0].forms[0].name);
  assert.equal(reply.ideas[0].works_by, slots[0].signals[0].name);
  // The log remembers them, so the next board starts with fresh ones.
  s.events.push({ at: '', type: 'ideas_made', detail: { domains: [], forms, signals } });
  const next = board.planIndustries(s, picks, PROVIDER_IDS, board.seededRng('axes2')).flatMap((p) => p.slots.flatMap((x) => x.forms.map((f) => f.name)));
  assert.ok(next.every((f) => !forms.includes(f)), 'the next board uses forms not used yet');
});

test('the plain chat answers become off-limits for the idea prompt, for the brief they were asked about', () => {
  const s = ready();
  assert.equal(board.plainChatFresh(s), false);
  const job = board.plainChatJob(s);
  assert.equal(job.promptId, 'tank_ask');
  board.applyPlainChat(s, { provider: 'claude', model: 'demo', demo: true, ideas: job.schema.parse(job.demo()).ideas });
  assert.equal(board.plainChatFresh(s), true);
  const first = s.plain_chat.ideas[0].name;
  assert.ok(board.offLimits(s).some((x) => x.name === first));
  const plan = board.planIndustry(s, industryById('kitchen'), ['claude']);
  assert.match(board.areaIdeasJob(s, plan.industry, plan.slots[0]).vars.avoid, new RegExp(first));
  // A changed brief makes the stored answer stale: it is no longer off-limits.
  s.brief = { ...s.brief, problem: 'Something else entirely.' };
  assert.equal(board.plainChatFresh(s), false);
  assert.ok(!board.offLimits(s).some((x) => x.name === first));
});

test('the plain chat answer joins the yardstick key and the chat answers, one per name', () => {
  const ask = require('../src/lib/tank/ask.ts');
  const s = ready();
  const before = ask.baselineKey(s);
  assert.equal(ask.chatAnswers(s).length, 0);
  board.applyPlainChat(s, { provider: 'claude', model: 'm', demo: false, ideas: [{ name: 'Fridge Ear', pitch: 'p', form: 'f', description: 'd' }] });
  assert.notEqual(ask.baselineKey(s), before, 'a new plain chat answer changes the yardstick');
  s.ask = [{ id: 'r1', ideas: [{ name: 'fridge ear', pitch: 'p', description: 'd', form: 'f', x: null, y: null, nearest: null }, { name: 'Pin Clip', pitch: 'p', description: 'd', form: 'f', x: null, y: null, nearest: null }] }];
  assert.deepEqual(ask.chatAnswers(s).map((x) => x.key), ['plain:0', 'ask:r1:1']);
});
