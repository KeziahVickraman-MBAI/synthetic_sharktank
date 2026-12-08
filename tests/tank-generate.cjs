/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// Module B: generation runs, seeds, forced analogy domains, wild twists and the Idea Tree engine (pure code only).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const { ANALOGY_DOMAINS } = require('../config/tank/analogy-domains.ts');
const { TWISTS } = require('../config/tank/twists.ts');
const { EXAMPLE_ANSWERS } = require('../config/tank/questions.ts');
const { pickSeeds, plantSeeds, pickDomains, pickTwist, usedDomains, usedTwists } = require('../src/lib/tank/seeds.ts');
const G = require('../src/lib/tank/generate.ts');
const T = require('../src/lib/tank/tree.ts');
const { demoBranches, demoMerge } = require('../src/lib/tank/demo/branches.ts');
const { buildBrief } = require('../src/lib/tank/brief.ts');
const { makeIdea } = require('../src/lib/tank/ideas.ts');
const { fixtureSession } = require('../src/lib/tank/demo/fixture.ts');
const { EXAMPLE_CARDS, EXAMPLE_PERSONAS, EXAMPLE_PLATFORM } = require('../src/lib/tank/demo/example.ts');
const { BaselineIdeasOutput, PlatformIdeasOutput, BranchIdeaOutput, EMPTY_ANSWERS, PROVIDER_IDS } = require('../src/lib/tank/types.ts');

const rngFrom = (seed) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const LIVE = PROVIDER_IDS.map((id) => ({ id, label: id, model: `${id}-model`, live: id === 'open', note: `${id} note.` }));
const blank = (over = {}) => ({ id: 't', kind: 'tank', version: 1, created_at: '', updated_at: '', mode: 'demo', example: false, answers: { ...EMPTY_ANSWERS }, brief: null, play: { cards: [], personas: [], deals: 0, wildcards: 0 }, runs: [], ideas: [], novelty: null, panel: null, winner: null, events: [], prompt_versions_used: {}, ...over });
const CUSTOM = { target_user: 'Parents of toddlers who travel by bus every day.', problem: 'Snacks spill and crumbs get everywhere in the bag. Wet wipes run out.', context: 'On a crowded bus, with one hand free, in a hurry.', constraints: 'No small parts\nDishwasher safe\nFits a bag pocket 9 cm wide', budget: 'Retail SGD 15 to 25.' };
function ready(example = false, mode = 'demo') {
  const s = blank({ mode, example });
  s.brief = buildBrief(example ? EXAMPLE_ANSWERS : CUSTOM);
  s.brief.provocation = EXAMPLE_CARDS[2];
  s.brief.persona = EXAMPLE_PERSONAS[2];
  return s;
}
let n = 0;
const ids = (k) => Array.from({ length: k }, () => `i_${++n}`);
/** Run one lane and one set to the end with its demo answer, the way the route does. */
function runLane(s, provider, set, force = false) {
  const domains = set === 'platform' ? G.domainsForRun(s, provider, rngFrom(7)) : [];
  const run = G.beginRun(s, { provider, set, force, model: 'demo', domains: domains.map((d) => d.name) });
  const job = G.generationJob(s, provider, set, domains);
  const data = job.schema.parse(JSON.parse(JSON.stringify(job.demo())));
  assert.equal(job.check(data), null);
  const replies = set === 'platform' ? G.alignToDomains(data.ideas, run.analogy_domains) : data.ideas;
  assert.ok(G.finishRun(s, { run, replies, ids: ids(replies.length), model: 'demo', demo: true, prompt_version: '1.0' }));
  return run;
}
const sensible = (textValue) => assert.ok(!/undefined|null|NaN|\[object|\{\{|  /.test(textValue) && textValue.trim().length > 20, textValue);

// ---------- config ----------

test('there are at least 40 distinct analogy domains and 30 distinct twists', () => {
  assert.ok(ANALOGY_DOMAINS.length >= 40);
  assert.equal(new Set(ANALOGY_DOMAINS.map((d) => d.id)).size, ANALOGY_DOMAINS.length);
  assert.equal(new Set(ANALOGY_DOMAINS.map((d) => d.name.toLowerCase())).size, ANALOGY_DOMAINS.length);
  for (const d of ANALOGY_DOMAINS) assert.ok(d.principle.length > 30 && d.demo.word && d.demo.feature, d.id);
  assert.ok(TWISTS.length >= 30);
  assert.equal(new Set(TWISTS.map((t) => t.id)).size, TWISTS.length);
  assert.equal(new Set(TWISTS.map((t) => t.text)).size, TWISTS.length);
  for (const names of Object.values(G.EXAMPLE_DOMAINS)) for (const name of names) assert.ok(ANALOGY_DOMAINS.some((d) => d.name === name), name);
});

// ---------- picking ----------

test('three different domains are picked, avoiding the ones other runs already used', () => {
  const used = ANALOGY_DOMAINS.slice(0, 10).map((d) => d.name);
  for (let seed = 1; seed <= 25; seed++) {
    const picked = pickDomains(ANALOGY_DOMAINS, used, 3, rngFrom(seed));
    assert.equal(new Set(picked.map((d) => d.id)).size, 3);
    assert.ok(picked.every((d) => !used.includes(d.name)));
  }
  const nearlyAll = ANALOGY_DOMAINS.slice(2).map((d) => d.name);
  const forced = pickDomains(ANALOGY_DOMAINS, nearlyAll, 3, rngFrom(3));
  assert.equal(new Set(forced.map((d) => d.id)).size, 3);
  assert.deepEqual(forced.slice(0, 2).map((d) => d.id).sort(), ANALOGY_DOMAINS.slice(0, 2).map((d) => d.id).sort());
  assert.deepEqual(pickDomains(ANALOGY_DOMAINS, [], 3, rngFrom(5)), pickDomains(ANALOGY_DOMAINS, [], 3, rngFrom(5)));
});

test('a twist not yet used in the session is preferred', () => {
  const used = TWISTS.slice(1).map((t) => t.text);
  for (let seed = 1; seed <= 10; seed++) assert.equal(pickTwist(TWISTS, used, rngFrom(seed)).id, TWISTS[0].id);
  assert.ok(TWISTS.includes(pickTwist(TWISTS, TWISTS.map((t) => t.text), rngFrom(1))));
  assert.equal(pickTwist(TWISTS, [], rngFrom(1), ['float']).id, 'float');
  const s = fixtureSession('fx');
  assert.deepEqual(usedTwists(s), ['It must also make a sound.']);
});

// ---------- seeds ----------

test('seeds: the most novel platform idea of each model lane', () => {
  const s = fixtureSession('fx');
  for (const i of s.ideas) Object.assign(i, { planted: false, seed: false });
  assert.deepEqual(pickSeeds(s).map((i) => i.name), ['Routine Music Box', 'Day Abacus', 'Day Signal Post']);
  assert.ok(pickSeeds(s).every((i) => i.set === 'platform' && i.op === 'generate'));
});

test('seeds: the first idea of each lane while novelty is not measured', () => {
  const s = fixtureSession('fx');
  for (const i of s.ideas) Object.assign(i, { planted: false, seed: false });
  s.novelty = null;
  assert.deepEqual(pickSeeds(s).map((i) => i.name), ['Kettle Keel', 'Pipe Thread Clip', 'Day Signal Post']);
});

test('seeds: one lane gives its top three, two lanes give one each plus the next most novel', () => {
  const s = fixtureSession('fx');
  for (const i of s.ideas) Object.assign(i, { planted: false, seed: false });
  const all = s.ideas;
  s.ideas = all.filter((i) => i.provider === 'claude');
  assert.deepEqual(pickSeeds(s).map((i) => i.name), ['Routine Music Box', 'Kettle Keel', 'Curtain Sundial']);
  s.ideas = all.filter((i) => i.provider !== 'gpt');
  assert.deepEqual(pickSeeds(s).map((i) => i.name), ['Routine Music Box', 'Day Signal Post', 'Kettle Keel']);
  s.ideas = all.filter((i) => i.set === 'baseline');
  assert.deepEqual(pickSeeds(s), []);
});

test('planting the seeds marks them and is idempotent', () => {
  const s = fixtureSession('fx');
  for (const i of s.ideas) Object.assign(i, { planted: false, seed: false });
  const planted = plantSeeds(s);
  assert.equal(planted.length, 3);
  assert.ok(planted.every((i) => i.planted && i.seed));
  assert.equal(s.ideas.filter((i) => i.planted).length, 3);
  assert.deepEqual(plantSeeds(s), []);
  assert.equal(s.ideas.filter((i) => i.seed).length, 3);
});

// ---------- generation: requests and guards ----------

test('a generate request needs a session, a known lane and a known set', () => {
  assert.throws(() => G.parseGenerate({ provider: 'claude', set: 'baseline' }), /session id/);
  assert.throws(() => G.parseGenerate({ id: 't', provider: 'llama', set: 'baseline' }), /model lane/);
  assert.throws(() => G.parseGenerate({ id: 't', provider: 'gpt', set: 'both' }), /baseline or platform/);
  assert.deepEqual(G.parseGenerate({ id: 't', provider: 'gpt', set: 'platform', force: 'yes' }), { id: 't', provider: 'gpt', set: 'platform', force: false });
  assert.equal(G.parseGenerate({ id: 't', provider: 'open', set: 'baseline', force: true }).force, true);
});

test('generation needs a brief and a provocation, and a connected lane in a live session', () => {
  const s = blank();
  assert.throws(() => G.assertCanGenerate(s, 'claude', LIVE), /Confirm your brief first/);
  s.brief = buildBrief(CUSTOM);
  assert.throws(() => G.assertCanGenerate(s, 'claude', LIVE), /what-if card/);
  s.brief.provocation = EXAMPLE_CARDS[0];
  G.assertCanGenerate(s, 'claude', LIVE); // demo: every lane runs on scripted output
  s.mode = 'live';
  assert.throws(() => G.assertCanGenerate(s, 'claude', LIVE), /Claude is not available in this live run\. claude note\./);
  G.assertCanGenerate(s, 'open', LIVE);
});

// ---------- generation: run bookkeeping ----------

test('a run goes pending then ok, with three ideas, the model, the prompt version and an event', () => {
  const s = ready(true);
  const run = G.beginRun(s, { provider: 'gpt', set: 'platform', force: false, model: 'demo', domains: ['Tide pools', 'The abacus', 'Sail trim'] });
  assert.equal(run.status, 'pending');
  assert.deepEqual(run.analogy_domains, ['Tide pools', 'The abacus', 'Sail trim']);
  assert.ok(G.runIsSettled(s, 'gpt', 'platform', false));
  assert.ok(G.runIsSettled(s, 'gpt', 'platform', true), 'a fresh pending run is not restarted, even when forced');
  assert.ok(!G.runIsSettled(s, 'gpt', 'platform', false, Date.now() + G.PENDING_LIMIT_MS + 1000), 'a pending run older than five minutes may be started again');
  assert.ok(!G.runIsSettled(s, 'gpt', 'baseline', false));
  assert.ok(G.finishRun(s, { run, replies: EXAMPLE_PLATFORM.gpt, ids: ['a', 'b', 'c'], model: 'demo', demo: true, prompt_version: '1.0' }));
  const saved = s.runs[0];
  assert.deepEqual([saved.status, saved.model, saved.demo, saved.prompt_version, saved.error], ['ok', 'demo', true, '1.0', null]);
  assert.deepEqual(saved.idea_ids, ['a', 'b', 'c']);
  assert.ok(saved.finished_at);
  assert.deepEqual(s.ideas.map((i) => [i.set, i.op, i.driver, i.provider, i.planted, i.parents.length]), Array(3).fill(['platform', 'generate', 'model', 'gpt', false, 0]));
  assert.ok(s.ideas.every((i) => i.analogy));
  assert.equal(s.prompt_versions_used.tank_platform, '1.0');
  assert.equal(s.events.at(-1).type, 'ideas_generated');
  assert.ok(G.runIsSettled(s, 'gpt', 'platform', false));
  assert.ok(!G.runIsSettled(s, 'gpt', 'platform', true));
});

test('a failed run is saved as an error and can be started again; a late answer never overwrites a newer run', () => {
  const s = ready(true);
  const first = G.beginRun(s, { provider: 'open', set: 'baseline', force: false, model: 'llama', domains: ['x'], now: new Date(Date.now() - 1000) });
  assert.deepEqual(first.analogy_domains, [], 'baseline runs have no forced domains');
  assert.ok(G.failRun(s, { run: first, message: 'Open-weight could not finish.' }));
  assert.deepEqual([s.runs[0].status, s.runs[0].error], ['error', 'Open-weight could not finish.']);
  assert.ok(!G.runIsSettled(s, 'open', 'baseline', false));
  const second = G.beginRun(s, { provider: 'open', set: 'baseline', force: true, model: 'llama', domains: [] });
  assert.equal(s.runs.length, 1);
  assert.ok(!G.finishRun(s, { run: first, replies: [], ids: [], model: 'm', demo: false, prompt_version: '1.0' }), 'the replaced run is ignored');
  assert.ok(!G.failRun(s, { run: first, message: 'late' }));
  assert.equal(s.runs[0].status, 'pending');
  assert.equal(s.runs[0].started_at, second.started_at);
});

test('a forced re-run removes the earlier ideas, except those that are planted, shortlisted, judged or have children', () => {
  const s = ready(true);
  const run = runLane(s, 'claude', 'platform');
  runLane(s, 'claude', 'baseline');
  const [a, b, c] = run.idea_ids.map((id) => s.ideas.find((i) => i.id === id));
  a.planted = true;
  s.ideas.push(makeIdea({ ...EXAMPLE_PLATFORM.gpt[0], change: 'x' }, { id: 'child', set: 'platform', op: 'iterate', driver: 'human', provider: 'gpt', model: 'demo', demo: true, parents: [b.id] }));
  s.novelty = { points: {}, n: s.ideas.length };
  const again = runLane(s, 'claude', 'platform', true);
  assert.ok(s.ideas.includes(a) && s.ideas.includes(b), 'planted idea and parent idea are kept');
  assert.ok(!s.ideas.includes(c), 'the loose idea is removed');
  assert.equal(s.novelty, null, 'novelty is cleared so it is measured again');
  assert.equal(s.runs.filter((r) => r.provider === 'claude' && r.set === 'platform').length, 1);
  assert.equal(again.idea_ids.length, 3);
  assert.equal(s.ideas.filter((i) => i.set === 'baseline').length, 3, 'the other set is untouched');
});

test('the check wants exactly three ideas, different names and dimensions from 5 to 2000 mm', () => {
  const ok = { ideas: EXAMPLE_PLATFORM.claude };
  assert.equal(G.checkIdeas(ok), null);
  assert.match(G.checkIdeas({ ideas: ok.ideas.slice(0, 2) }), /exactly 3 ideas \(you returned 2\)/);
  assert.match(G.checkIdeas({ ideas: [ok.ideas[0], ok.ideas[1], { ...ok.ideas[2], name: ' kettle KEEL ' }] }), /different name/);
  assert.match(G.checkIdeas({ ideas: [ok.ideas[0], ok.ideas[1], { ...ok.ideas[2], height_mm: 2 }] }), /between 5 and 2000/);
  assert.match(G.checkIdeas({ ideas: [ok.ideas[0], ok.ideas[1], { ...ok.ideas[2], length_mm: 2500 }] }), /between 5 and 2000/);
  // A new idea may not reuse a name already in the session (two "GearDryer" ideas appeared in a live run).
  assert.match(G.checkIdeas(ok, ['something else', ` ${ok.ideas[1].name.toUpperCase()} `]), /already used by another idea/);
  assert.equal(G.checkIdeas(ok, ['something else']), null);
  // Platform replies: three different kinds of object, working in three different ways.
  const kinds = (k) => ({ ideas: ok.ideas.map((i, n) => ({ ...i, kind: k[n], works_by: `effect ${n}` })) });
  assert.equal(G.checkIdeas(kinds(['a wall hook', 'a floor mat', 'a sleeve'])), null);
  assert.match(G.checkIdeas(kinds(['a rack', 'a floor mat', ' A Rack '])), /same "kind" \(.*rack.*\).*three different kinds/i);
  assert.match(G.checkIdeas({ ideas: ok.ideas.map((i, n) => ({ ...i, kind: `kind ${n}`, works_by: n ? 'capillary wicking' : 'a spring' })) }), /same "works_by"/);
});

test('a platform reply is put back in the order of the assigned domains', () => {
  const reply = [{ domain: 'origami', name: 'B' }, { domain: 'Bee-keeping (hives)', name: 'C' }, { domain: 'Railway signalling', name: 'A' }];
  assert.deepEqual(G.alignToDomains(reply, ['Railway signalling', 'Origami', 'Beekeeping']).map((i) => i.name), ['A', 'B', 'C']);
  const vague = [{ domain: 'trains', name: 'A' }, { domain: '', name: 'B' }, { name: 'C' }];
  assert.deepEqual(G.alignToDomains(vague, ['Railway signalling', 'Origami', 'Beekeeping']).map((i) => i.name), ['A', 'B', 'C']);
});

// ---------- generation: what each set is given, and the demo answers ----------

test('the baseline set is given the plain brief only; the platform set also gets the provocation, the persona and three domains', () => {
  const s = ready(false);
  const base = G.generationJob(s, 'claude', 'baseline', []);
  assert.deepEqual(Object.keys(base.vars), ['brief']);
  assert.ok(!base.vars.brief.includes(s.brief.provocation.text) && !base.vars.brief.includes(s.brief.persona.name));
  const domains = pickDomains(ANALOGY_DOMAINS, [], 3, rngFrom(2));
  const plat = G.generationJob(s, 'claude', 'platform', domains);
  assert.deepEqual(Object.keys(plat.vars).sort(), ['brief', 'domains', 'persona', 'provocation']);
  assert.equal(plat.vars.brief, base.vars.brief);
  assert.ok(plat.vars.provocation.includes(s.brief.provocation.text) && plat.vars.persona.includes('1920s toymaker'));
  for (const [k, d] of domains.entries()) assert.ok(plat.vars.domains.includes(`Idea ${k + 1}: ${d.name}`));
  s.brief.persona = null;
  assert.match(G.generationJob(s, 'claude', 'platform', domains).vars.persona, /none chosen/);
  for (const id of ['tank_baseline', 'tank_platform']) {
    const file = fs.readFileSync(`${__dirname}/../prompts/${id}.v1.0.md`, 'utf8');
    const wanted = [...file.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();
    assert.deepEqual([...new Set(wanted)], Object.keys((id === 'tank_baseline' ? base : plat).vars).sort(), id);
  }
  assert.ok(!/provocation|persona|analog|creativ|unusual|novel/i.test(fs.readFileSync(`${__dirname}/../prompts/tank_baseline.v1.0.md`, 'utf8').split('=== SYSTEM ===')[1]), 'the baseline prompt stays plain');
});

test('the example session returns the hand-written ideas, with the domains that match them', () => {
  const s = ready(true);
  for (const provider of PROVIDER_IDS) {
    const domains = G.domainsForRun(s, provider);
    assert.deepEqual(domains.map((d) => d.name), G.EXAMPLE_DOMAINS[provider]);
    assert.deepEqual(G.demoIdeas(s, provider, 'platform', domains).ideas.map((i) => i.name), EXAMPLE_PLATFORM[provider].map((i) => i.name));
  }
  assert.equal(G.demoIdeas(s, 'open', 'baseline', []).ideas[0].name, 'Smart Check-In Speaker');
});

test('for any other brief the demo ideas are built from the brief itself and satisfy the schemas', () => {
  const s = ready(false);
  const names = new Set();
  for (const provider of PROVIDER_IDS) {
    const base = runLane(s, provider, 'baseline');
    const plat = runLane(s, provider, 'platform');
    const ideas = (run) => run.idea_ids.map((id) => s.ideas.find((i) => i.id === id));
    assert.equal(BaselineIdeasOutput.parse(G.demoIdeas(s, provider, 'baseline', [])).ideas.length, 3);
    assert.equal(PlatformIdeasOutput.parse(G.demoIdeas(s, provider, 'platform', G.domainsForRun(s, provider, rngFrom(1)))).ideas.length, 3);
    for (const i of [...ideas(base), ...ideas(plat)]) {
      for (const field of [i.pitch, i.description, i.form]) sensible(field);
      assert.ok(i.dimensions.width_mm <= 90, `${i.name} respects the 9 cm limit in the brief`);
      assert.ok(i.materials.length >= 2);
      names.add(i.name);
    }
    for (const i of ideas(base)) assert.ok(i.analogy === null && /snacks spill/.test(i.description) && /toddlers/.test(i.pitch), i.name);
    ideas(plat).forEach((i, k) => {
      const domain = plat.analogy_domains[k];
      assert.ok(i.analogy.toLowerCase().includes(domain.toLowerCase()), `${i.name} borrows from ${domain}`);
      assert.ok(/what-if literally: design it for a polar hut/.test(i.description) && /A 1920s toymaker would recognise it/.test(i.description));
    });
  }
  assert.equal(names.size, 18, 'eighteen different names');
  assert.equal(new Set(usedDomains(s)).size, 9, 'no domain is forced twice in one session');
  assert.equal(s.runs.length, 6);
});

// ---------- the tree ----------

const USABLE = { usable: PROVIDER_IDS, rng: rngFrom(11) };
function grow(s, body, ctx = USABLE) {
  const plan = T.planBranch(s, T.parseTree({ id: s.id, ...body }), ctx);
  const grown = plan.providers.map((provider) => {
    const reply = BranchIdeaOutput.parse(JSON.parse(JSON.stringify(plan.demo(provider))));
    assert.equal(plan.check(reply), null, reply.name);
    return { id: ids(1)[0], provider, reply, model: 'demo', demo: true, prompt_version: '1.0' };
  });
  return { plan, added: T.applyBranches(s, plan, grown) };
}
function exampleRun() {
  const s = ready(true);
  for (const provider of PROVIDER_IDS) for (const set of ['baseline', 'platform']) runLane(s, provider, set);
  plantSeeds(s);
  const by = (name) => s.ideas.find((i) => i.name === name);
  return { s, by };
}

test('tree requests are checked before any model is called', () => {
  const { s, by } = exampleRun();
  const keel = by('Kettle Keel').id;
  assert.throws(() => T.parseTree({ action: 'seed' }), /session id/);
  assert.throws(() => T.parseTree({ id: 't', action: 'graft' }), /Unknown tree action/);
  assert.throws(() => T.parseTree({ id: 't', action: 'iterate', ideaId: keel }), /at least 3 characters/);
  assert.throws(() => T.parseTree({ id: 't', action: 'iterate', ideaId: keel, instruction: ' a ' }), /at least 3 characters/);
  assert.throws(() => T.parseTree({ id: 't', action: 'iterate', ideaId: keel, instruction: 'bigger', providers: ['llama'] }), /Unknown model lane/);
  assert.throws(() => T.parseTree({ id: 't', action: 'merge', ideaId: keel }), /second idea/);
  assert.throws(() => T.parseTree({ id: 't', action: 'merge', ideaId: keel, otherId: keel }), /two different ideas/);
  assert.throws(() => T.planBranch(s, T.parseTree({ id: 't', action: 'mutate', ideaId: 'missing' }), USABLE), /could not be found/);
  assert.throws(() => T.planBranch(s, T.parseTree({ id: 't', action: 'iterate', ideaId: keel, card: { id: 'no-such-card' } }), USABLE), /card could not be found/);
  assert.deepEqual(T.parseTree({ id: 't', action: 'seed', extra: 1 }), { id: 't', action: 'seed' });
});

test('a rule-break card is resolved from the session by id, or accepted in full', () => {
  const s = ready(true);
  s.play.cards = EXAMPLE_CARDS;
  assert.equal(T.resolveCard(s, { id: 'ex-goal' }).title, 'Change the goal');
  assert.equal(T.resolveCard(s, 'ex-borrow').kind, 'borrow');
  s.play.cards = [];
  assert.equal(T.resolveCard(s, { id: 'ex-environment' }).id, 'ex-environment', 'the chosen provocation is also a card');
  const own = T.resolveCard(s, { title: 'Make it edible', text: 'The whole thing can be eaten.', kind: 'weird' });
  assert.deepEqual([own.kind, own.source, own.title], ['custom', 'deck', 'Make it edible']);
  assert.equal(T.resolveCard(s, null), null);
});

test('iterate with a typed change: a human-driven branch, planted under its parent', { skip: 'The Idea Tree is retired from the journey. Its scripted sample branches (src/lib/tank/demo/branches.ts) are still written for the old example ideas.' }, () => {
  const { s, by } = exampleRun();
  const { plan, added } = grow(s, { action: 'iterate', ideaId: by('Kettle Keel').id, instruction: 'Make it work for two herbs side by side.' });
  assert.deepEqual(plan.providers, ['claude'], 'defaults to the lane that wrote the parent');
  const [idea] = added;
  assert.equal(idea.name, 'Twin Keel Planter');
  assert.deepEqual([idea.set, idea.op, idea.driver, idea.provider, idea.planted, idea.seed, idea.card], ['platform', 'iterate', 'human', 'claude', true, false, null]);
  assert.deepEqual(idea.parents, [by('Kettle Keel').id]);
  assert.equal(idea.instruction, 'Make it work for two herbs side by side.');
  assert.ok(idea.change);
  assert.deepEqual([s.events.at(-1).type, s.events.at(-1).detail.driven_by, s.events.at(-1).detail.idea], ['branch_grown', 'Human edit', 'Twin Keel Planter']);
  assert.equal(s.prompt_versions_used.tank_iterate, '1.0');
  for (const key of ['brief', 'parent', 'lineage', 'siblings', 'change']) assert.ok(plan.vars[key]);
  assert.match(plan.vars.change, /The person's instruction: Make it work for two herbs/);
  // The same request again grows something new, and the model is told what already exists.
  const second = grow(s, { action: 'iterate', ideaId: by('Kettle Keel').id, instruction: 'Make it work for two herbs side by side.' });
  assert.notEqual(second.added[0].name, 'Twin Keel Planter');
  assert.match(second.plan.vars.siblings, /Twin Keel Planter/);
  assert.match(second.added[0].pitch + second.added[0].change, /two/);
});

test('iterate with a rule-break card: driven by the card, which is stored on the branch', { skip: 'The Idea Tree is retired from the journey. Its scripted sample branches (src/lib/tank/demo/branches.ts) are still written for the old example ideas.' }, () => {
  const { s, by } = exampleRun();
  const { plan, added } = grow(s, { action: 'iterate', ideaId: by('Kettle Keel').id, card: { id: 'ex-environment' } });
  assert.deepEqual([added[0].name, added[0].driver, added[0].card.id, added[0].instruction], ['Gimbal Herb Cradle', 'rulebreak', 'ex-environment', null]);
  assert.match(plan.vars.change, /Rule-break card "Use it somewhere absurd"/);
  const both = grow(s, { action: 'iterate', ideaId: by('Day Signal Post').id, card: 'ex-environment', instruction: 'and make it smaller' });
  assert.deepEqual([both.added[0].driver, both.added[0].instruction, both.added[0].provider], ['rulebreak', 'and make it smaller', 'open']);
});

test('several lanes give several different children, and a typed change shows up in each', () => {
  const { s, by } = exampleRun();
  const { added } = grow(s, { action: 'iterate', ideaId: by('Routine Music Box').id, instruction: 'Make it from cork and brass.', providers: ['claude', 'gpt', 'open', 'gpt'] });
  assert.deepEqual(added.map((i) => i.provider), ['claude', 'gpt', 'open']);
  assert.equal(new Set(added.map((i) => i.name)).size, 3);
  assert.equal(new Set(added.map((i) => i.description)).size, 3);
  assert.equal(new Set(added.map((i) => `${i.dimensions.length_mm}x${i.dimensions.width_mm}x${i.dimensions.height_mm}`)).size, 3);
  for (const i of added) {
    assert.ok(/make it from cork and brass/.test(i.pitch) && /cork and brass/.test(i.description) && /Routine Music Box/.test(i.description) && /Changed for this branch/.test(i.form), i.name);
    for (const field of [i.pitch, i.description, i.form, i.change]) sensible(field);
    assert.ok(i.name.split(' ').length <= 4);
  }
});

test('mutate: the platform picks a twist, the branch is model-driven and repeated clicks differ', { skip: 'The Idea Tree is retired from the journey. Its scripted sample branches (src/lib/tank/demo/branches.ts) are still written for the old example ideas.' }, () => {
  const { s, by } = exampleRun();
  const pods = by('Pipe Thread Clip');
  const first = grow(s, { action: 'mutate', ideaId: pods.id });
  assert.deepEqual([first.added[0].name, first.added[0].op, first.added[0].driver, first.added[0].instruction], ['Chime Pods', 'mutate', 'model', 'It must also make a sound.']);
  assert.match(first.plan.vars.change, /random wild twist.*It must also make a sound\./);
  const seen = new Set(['It must also make a sound.']);
  for (let k = 0; k < 6; k++) {
    const next = grow(s, { action: 'mutate', ideaId: pods.id }).added[0];
    assert.ok(!seen.has(next.instruction), 'a twist is not repeated while unused ones remain');
    seen.add(next.instruction);
    assert.ok(TWISTS.some((t) => t.text === next.instruction));
    for (const field of [next.pitch, next.description, next.change]) sensible(field);
  }
  assert.equal(new Set(s.ideas.map((i) => i.name)).size, s.ideas.length, 'every idea has its own name');
  // The Kettle Keel has two hand-written mutations; "sound" is already used in this session, so "float" comes first.
  assert.equal(grow(s, { action: 'mutate', ideaId: by('Kettle Keel').id }).added[0].name, 'Harbour Keel Pot');
  assert.equal(grow(s, { action: 'mutate', ideaId: by('Kettle Keel').id }).added[0].name, 'Bell Keel Pot');
});

test('merge: one human-driven hybrid with both parents; a repeat gives a different hybrid', { skip: 'The Idea Tree is retired from the journey. Its scripted sample branches (src/lib/tank/demo/branches.ts) are still written for the old example ideas.' }, () => {
  const { s, by } = exampleRun();
  const [a, b] = [by('Kettle Keel'), by('Day Signal Post')];
  const { plan, added } = grow(s, { action: 'merge', ideaId: a.id, otherId: b.id, note: 'Blend the two warnings into one object.' });
  assert.deepEqual([added[0].name, added[0].op, added[0].driver, added[0].planted, added[0].instruction], ['Signal Keel', 'merge', 'human', true, 'Blend the two warnings into one object.']);
  assert.deepEqual(added[0].parents, [a.id, b.id]);
  assert.deepEqual(Object.keys(plan.vars).sort(), ['brief', 'first', 'note', 'second']);
  const again = grow(s, { action: 'merge', ideaId: b.id, otherId: a.id, provider: 'gpt' }).added[0];
  assert.deepEqual([again.provider, again.instruction], ['gpt', T.DEFAULT_MERGE_NOTE]);
  assert.notEqual(again.name, 'Signal Keel');
  assert.ok(/Kettle Keel/.test(again.description) && /Day Signal Post/.test(again.description));
  const third = grow(s, { action: 'merge', ideaId: b.id, otherId: a.id, provider: 'gpt' }).added[0];
  assert.notEqual(third.name, again.name);
  for (const pair of [['Kettle Keel', 'Pipe Thread Clip'], ['Day Signal Post', 'Pipe Thread Clip']]) {
    const hybrid = demoMerge(by(pair[0]), by(pair[1]), null, 'claude', []);
    assert.ok(['Listing Pods', 'Flag Pods'].includes(hybrid.name));
    BranchIdeaOutput.parse(hybrid);
  }
});

test('any idea can be a parent: an unplanted or pruned one joins the tree and nothing is lost', { skip: 'The Idea Tree is retired from the journey. Its scripted sample branches (src/lib/tank/demo/branches.ts) are still written for the old example ideas.' }, () => {
  const { s, by } = exampleRun();
  const base = by('Smart Check-In Speaker');
  const before = s.ideas.length;
  const { added } = grow(s, { action: 'mutate', ideaId: base.id });
  assert.deepEqual([base.planted, base.seed, added[0].set, added[0].provider], [true, true, 'platform', 'open']);
  by('Day Signal Post').pruned = true;
  const child = grow(s, { action: 'iterate', ideaId: by('Day Signal Post').id, instruction: 'show overwatering too' }).added[0];
  assert.equal(child.name, 'Three-Aspect Pot');
  assert.ok(by('Day Signal Post').pruned, 'the parent stays pruned');
  const grandchild = grow(s, { action: 'iterate', ideaId: child.id, instruction: 'make it hang from a hook' }).added[0];
  assert.deepEqual(grandchild.parents, [child.id]);
  assert.equal(s.ideas.length, before + 3);
  const lineage = T.lineageText(s, child);
  assert.match(lineage, /"Day Signal Post" was generated in the first round, from the brief plus a rule-break/);
  assert.match(lineage, /Then iterated \(human edit: show overwatering too\) into "Three-Aspect Pot"\. Gave the signal a third position/);
  assert.match(T.lineageText(s, base), /from the plain brief\.\nNothing has been changed since\./);
});

test('in a live session a branch uses the parent lane only if it is connected, and a model reply must be a real change', () => {
  const { s, by } = exampleRun();
  s.mode = 'live';
  const keel = by('Kettle Keel');
  const plan = T.planBranch(s, T.parseTree({ id: 't', action: 'iterate', ideaId: keel.id, instruction: 'make it taller' }), { usable: ['open'] });
  assert.deepEqual(plan.providers, [], 'the route then picks a connected lane');
  assert.deepEqual(T.planBranch(s, T.parseTree({ id: 't', action: 'iterate', ideaId: by('Day Signal Post').id, instruction: 'make it taller' }), { usable: ['open'] }).providers, ['open']);
  assert.deepEqual(T.planBranch(s, T.parseTree({ id: 't', action: 'mutate', ideaId: keel.id, providers: ['gpt', 'open'] }), { usable: ['open'] }).providers, ['gpt', 'open']);
  const reply = { ...demoBranches({ op: 'iterate', parent: keel, instruction: 'make it taller', card: null, twist: null, taken: [] }, ['claude']).claude };
  assert.equal(plan.check(reply), null);
  assert.match(plan.check({ ...reply, name: 'kettle keel' }), /not the parent's name/);
  assert.match(plan.check({ ...reply, name: 'Pipe Thread Clip' }), /already taken/);
  assert.match(plan.check({ ...reply, width_mm: 3 }), /between 5 and 2000/);
  assert.match(plan.check({ ...reply, change: '' }), /what changed/);
  for (const id of ['tank_iterate', 'tank_merge']) {
    const file = fs.readFileSync(`${__dirname}/../prompts/${id}.v1.0.md`, 'utf8');
    const wanted = [...new Set([...file.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))].sort();
    const vars = id === 'tank_iterate' ? plan.vars : T.planBranch(s, T.parseTree({ id: 't', action: 'merge', ideaId: keel.id, otherId: by('Day Signal Post').id }), USABLE).vars;
    assert.deepEqual(wanted, Object.keys(vars).sort(), id);
  }
});
