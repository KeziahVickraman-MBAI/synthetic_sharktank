/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// The antialgorithm method (vendor/antialgorithm) is used by the engine's ideas only: each idea gets a
// seed, the prompt carries the method, the moves are logged and avoided next time, and neither the
// direct AI chat nor the "what any AI suggests" prompt gets it.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const board = require('../src/lib/tank/ideaBoard.ts');
const { applyAction } = require('../src/lib/tank/actions.ts');
const { EMPTY_ANSWERS, PROVIDER_IDS } = require('../src/lib/tank/types.ts');
const { ANTI_AXIS_NAMES, pickAntiSeeds } = require('../config/tank/antialgorithm.ts');

const blank = () => ({ id: 'tank_anti01', kind: 'tank', version: 1, created_at: '', updated_at: '', mode: 'demo', example: false, answers: { ...EMPTY_ANSWERS }, brief: null, play: { cards: [], personas: [], deals: 0, wildcards: 0 }, runs: [], ideas: [], novelty: null, panel: null, winner: null, events: [], prompt_versions_used: {} });
function ready() {
  const s = blank();
  applyAction(s, { action: 'load_example' });
  applyAction(s, { action: 'confirm_brief' });
  applyAction(s, { action: 'choose_provocation', text: 'What if it only ever reported good news?' });
  return s;
}
const prompt = (id) => {
  const dir = path.join(__dirname, '..', 'prompts');
  const files = fs.readdirSync(dir).filter((f) => f.startsWith(`${id}.v`)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return fs.readFileSync(path.join(dir, files.at(-1)), 'utf8');
};

test('every engine idea on a board gets its own antialgorithm seed, sent to the model', () => {
  const s = ready();
  const picks = board.pickIndustries(s.brief, { example: true });
  const slots = board.planIndustries(s, picks, PROVIDER_IDS, board.seededRng('anti')).flatMap((p) => p.slots);
  for (const x of slots) {
    assert.equal(x.seeds.length, x.domains.length);
    for (const seed of x.seeds) for (const axis of ANTI_AXIS_NAMES) assert.ok(seed[axis], `seed has a ${axis}`);
  }
  const anchors = slots.flatMap((x) => x.seeds.map((seed) => seed.anchor));
  assert.equal(new Set(anchors).size, anchors.length, 'no object twice on one board');
  const job = board.areaIdeasJob(s, picks[0], slots[0]);
  assert.match(job.vars.domains, /Seed: verb: .+; constraint: .+; scale: .+; pressure: .+; setting: .+; anchor: .+/);
  assert.equal(job.vars.moves, '(none yet)');
  assert.equal(job.meta.seeds.length, slots[0].domains.length);
});

test('seed values already used are avoided while the pool allows', () => {
  const first = pickAntiSeeds(3, [], () => 0);
  const used = first.flatMap((x) => Object.values(x));
  const next = pickAntiSeeds(3, used, () => 0);
  for (const seed of next) for (const v of Object.values(seed)) assert.ok(!used.includes(v), `${v} was not used before`);
});

test('the moves the ideas report are logged, and the next prompt lists them as used', () => {
  const s = ready();
  const picks = board.pickIndustries(s.brief, { example: true });
  const plans = board.planIndustries(s, picks, PROVIDER_IDS, board.seededRng('moves'));
  const made = plans.flatMap((plan) => plan.slots.map((slot) => {
    const job = board.areaIdeasJob(s, plan.industry, slot);
    const out = job.schema.parse(job.demo());
    out.ideas.forEach((idea, k) => (idea.move = `move ${plan.industry.id} ${k}`));
    return { industry: plan.industry.id, provider: slot.provider, model: 'demo', demo: true, prompt_version: '1.5', obvious: false, domains: slot.domains.map((d) => d.name), seeds: job.meta.seeds, replies: out.ideas };
  }));
  board.applyIndustries(s, { reason: 'start', industries: picks.map((p) => p.id), result: { made, failed: [] }, newId: (() => { let n = 0; return () => `idea_a${n++}`; })() });
  const logged = s.events.filter((e) => e.type === 'ideas_made');
  assert.ok(logged.some((e) => e.detail.moves.length && e.detail.seeds.length));
  const again = board.planIndustry(s, picks[0], PROVIDER_IDS, { rng: board.seededRng('again') });
  const job = board.areaIdeasJob(s, picks[0], again.slots[0]);
  assert.match(job.vars.moves, /- move /);
  const before = logged.flatMap((e) => e.detail.seeds).join('; ');
  for (const seed of again.slots.flatMap((x) => x.seeds)) assert.ok(!before.includes(`anchor: ${seed.anchor};`) && !before.endsWith(`anchor: ${seed.anchor}`), 'a new board avoids objects already used');
});

test('only the engine prompt carries the method: the direct chat and the obvious answer stay plain', () => {
  const engine = prompt('tank_area_ideas');
  assert.match(engine, /THE ANTIALGORITHM/);
  assert.match(engine, /\{\{moves\}\}/);
  for (const plain of ['tank_ask', 'tank_area_obvious']) {
    const text = prompt(plain);
    assert.doesNotMatch(text, /antialgorithm|Seed:|\{\{moves\}\}/i, `${plain} stays a plain question`);
  }
});
