/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// Stage 7: the report, the skill and the data exports (src/lib/tank/exports.ts). Pure builders only.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const X = require('../src/lib/tank/exports.ts');
const { fixtureSession } = require('../src/lib/tank/demo/fixture.ts');
const { applyAction } = require('../src/lib/tank/actions.ts');
const { STAGES } = require('../src/lib/tank/flow.ts');
const { TANK_SHARKS } = require('../config/tank/sharks.ts');
const { frameworksText } = require('../config/tank/frameworks.ts');
const { personaText } = require('../src/lib/tank/sharks.ts');

const NOW = '2026-12-08T04:00:00.000Z';

/** The real tank_* prompt files, read the way exportsServer.ts reads them. */
function promptFiles() {
  const dir = path.join(__dirname, '..', 'prompts');
  return fs.readdirSync(dir).filter((f) => /^tank_\w+\.v\d+\.\d+\.md$/.test(f)).sort().map((f) => {
    const [, id, version] = f.match(/^(tank_\w+)\.v(\d+\.\d+)\.md$/);
    const body = fs.readFileSync(path.join(dir, f), 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '');
    const [system, user = ''] = body.split('=== USER ===');
    return { id, version, system: system.replace('=== SYSTEM ===', '').trim(), user: user.trim() };
  });
}
const skillInputs = (prompts = promptFiles()) => ({ prompts, frameworks: frameworksText(), personas: TANK_SHARKS.map((sh) => ({ id: sh.id, name: sh.name, role: sh.role, text: personaText(sh.id) })), now: NOW });

function crowned() {
  const s = fixtureSession('test');
  applyAction(s, { action: 'crown', ideaId: s.panel.recommendation.idea_id });
  return s;
}

// Anything that looks like a key, a token, a secret setting or a path outside the project.
const LEAKS = [/\bsk-[A-Za-z0-9_*-]{3,}/, /ghp_/, /github_pat_/, /\bBearer\b/, /API_KEY\s*=/, /\/Users\//, /\.env\.local\b.*=/];
const assertNoLeak = (name, text) => { for (const re of LEAKS) assert.ok(!re.test(text), `${name} contains ${re}: ${(text.match(re) || [''])[0]}`); };

test('the three exports of a sample session contain no key, token, secret setting or outside path', () => {
  const s = crowned();
  // As built, and again after the redaction pass the server applies to every download.
  const built = { report: X.reportMarkdown(s, NOW), session: JSON.stringify(X.sessionExport(s, NOW)), skill: X.skillMarkdown(s, skillInputs()) };
  for (const [name, text] of Object.entries(built)) {
    assertNoLeak(name, text);
    assertNoLeak(`${name} (redacted)`, X.redact(text));
    assert.equal(X.redact(text), text, `${name}: redaction should have nothing to remove`);
  }
  assert.ok(promptFiles().length >= 1, 'the real prompt files were scanned');
});

test('the scan itself catches a leak, and redact removes one from text and from JSON values', () => {
  const dirty = 'key sk-ant-abc123DEF456 and ghp_abcdefABCDEF0123456789 and github_pat_11AAAA_bbbb and Authorization: Bearer abc.def-123456 and OPENAI_API_KEY=abc123 and API_KEY= x and /Users/someone/project/.env.local and exactsecretvalue99';
  assert.throws(() => assertNoLeak('dirty', dirty));
  const cleaned = X.redact(dirty, ['exactsecretvalue99']);
  assertNoLeak('cleaned', cleaned);
  assert.ok(!cleaned.includes('exactsecretvalue99') && !cleaned.includes('abc123'));
  assert.equal(X.redact('A task-based, risk-free desk-sized idea for 3 tokens.'), 'A task-based, risk-free desk-sized idea for 3 tokens.');
  const deep = X.redactDeep({ a: ['fine', 'sk-proj-0123456789abcdef'], b: { c: 'TOKEN=zzz', n: 3, t: true, z: null } });
  assert.deepEqual(deep, { a: ['fine', '[redacted key]'], b: { c: '[redacted setting]', n: 3, t: true, z: null } });
});

test('the Markdown report has the winner, its scores out of 30, the splits, the novelty evidence and the matched pair', () => {
  const s = crowned();
  const m = X.reportModel(s);
  const md = X.reportMarkdown(s, NOW);
  assert.equal(m.idea.name, 'Read-Back Puck');
  assert.ok(m.crowned && m.decision.state === 'accepted');
  assert.ok(md.startsWith('# Read-Back Puck'));
  assert.ok(md.includes(`**${m.rank.total.toFixed(1)} / 30**`));
  for (const lens of ['Desirability', 'Viability', 'Feasibility']) assert.ok(md.includes(`| ${lens} |`), lens);
  assert.ok(!md.includes('| Market need |') && !md.includes('| Novelty |') && !/Drucker|Boden/.test(md), 'the removed lenses are gone');
  for (const label of ['Most novel', 'Most practical', 'Most integrated']) assert.ok(md.includes(`- ${label}: `), label);
  assert.ok(md.includes('Not affiliated with or endorsed by the people named'));
  for (const sh of TANK_SHARKS) assert.ok(md.includes(`**${sh.name}, ${sh.role}:`), sh.name);
  assert.ok(md.includes('Baseline control, for comparison: AI Assistant Speaker'));
  assert.ok(md.includes('3.49×') && md.includes('0.118') && md.includes('0.412'));
  assert.ok(md.includes("synthetic numbers, not measurements"));
  assert.ok(md.includes('### The platform design: Read-Back Puck') && md.includes('### The baseline design to print beside it: AI Assistant Speaker'));
  assert.ok(md.includes('No 3D model built yet'));
  assert.equal(m.splits.length, s.panel.splits.filter((x) => x.idea_id === m.idea.id).length);
  if (m.splits.length) assert.ok(md.includes('### Where the Sharks disagree'));
  // lineage: the seed, then the what-if iteration
  assert.deepEqual(m.lineage.map((x) => x.idea.name), ['Echo Card', 'Read-Back Puck']);
  assert.ok(md.includes('What-if card: Use it somewhere absurd'));
  assert.ok(md.includes('The Sharks are simulated'));
});

test('session text cannot inject markup into the Markdown report', () => {
  const s = crowned();
  X.reportModel(s).idea.name = '<script>alert(1)</script> | *pot*';
  const md = X.reportMarkdown(s, NOW);
  assert.ok(!md.includes('<script>'));
  assert.ok(md.includes('\\<script\\>alert(1)\\</script\\> \\| \\*pot\\*'));
});

test('before a winner is crowned the report describes the panel pick, and with no panel there is no report', () => {
  const s = fixtureSession('test');
  const m = X.reportModel(s);
  assert.ok(!m.crowned && m.decision.state === 'pending');
  assert.ok(X.reportMarkdown(s, NOW).includes('No winner has been confirmed yet'));
  s.panel = null;
  assert.equal(X.reportModel(s), null);
  assert.throws(() => X.reportMarkdown(s, NOW), /Let the Sharks judge/);
});

test('an overruled panel and a low uplift are both stated plainly', () => {
  const s = fixtureSession('test');
  applyAction(s, { action: 'crown', ideaId: s.panel.ranking[1].idea_id, reason: 'Cheaper to tool' });
  s.novelty.uplift = 1.05;
  const md = X.reportMarkdown(s, NOW);
  assert.ok(md.includes('You overruled the panel. Cheaper to tool'));
  assert.ok(md.includes("The panel's own pick was Read-Back Puck"));
  assert.ok(md.includes('did not diverge much'));
  s.novelty.engine = 'lexical (fallback)';
  assert.ok(X.reportMarkdown(s, NOW).includes('lexical fallback'));
});

test('a merged idea lists both parents, and the tree export gives it two incoming edges', () => {
  const s = crowned();
  const merge = s.ideas.find((i) => i.op === 'merge');
  const steps = X.lineage(s, merge.id);
  assert.equal(steps[steps.length - 1].parents.length, 2);
  assert.ok(steps[steps.length - 1].facts.some((f) => f.label === 'Merged from' && f.text === 'Promise Knot and Kitchen Relay'));
  const tree = X.treeExport(s, NOW);
  assert.equal(tree.nodes.length, s.ideas.filter((i) => i.planted).length);
  assert.equal(tree.edges.filter((e) => e.to === merge.id).length, 2);
  assert.ok(tree.edges.every((e) => tree.nodes.some((n) => n.id === e.from) && e.driver));
  assert.equal(tree.nodes.filter((n) => n.winner).length, 1);
  assert.ok(tree.brief.provocation && tree.nodes[0].novelty);
});

test('the skill has the procedure, every prompt, each framework, the Shark profiles, the novelty formula and the worked example', () => {
  const s = crowned();
  const prompts = [...promptFiles(), { id: 'tank_extra', version: '2.3', system: 'SYSTEM TEXT with ``` a fence inside', user: 'USER TEXT {{brief}} and {{twist}}' }];
  const skill = X.skillMarkdown(s, skillInputs(prompts));
  assert.match(skill, /^---\nname: synthetic-shark-tank\ndescription: ".+"\n---\n/);
  for (const st of STAGES) assert.ok(skill.includes(`### Stage ${st.n}. ${st.title}:`) && skill.includes(st.principle), st.id);
  for (const p of prompts) {
    assert.ok(skill.includes(`### \`${p.id}\` v${p.version}`), p.id);
    assert.ok(skill.includes(p.system) && skill.includes(p.user), `${p.id} text`);
  }
  assert.ok(skill.includes('Variables: `{{brief}}`, `{{twist}}`'));
  assert.ok(skill.includes('````text\nSYSTEM TEXT with ``` a fence inside\n````'));
  for (const name of ["March's Technology of Foolishness", "Boden's transformational creativity", 'Desirability, feasibility and viability', 'The three call-outs', 'The Contrarian rule', 'What if the goal were different?', 'What if a usual limit did not apply?', 'What if it were used somewhere absurd?', 'What if it borrowed from another field?'])
    assert.ok(skill.includes(name), name);
  assert.ok(skill.includes('clamp(round(100 × (dist / baseline_radius − 0.5) / 2.5), 0, 100)'));
  assert.ok(skill.includes('uplift` = platform diversity ÷ baseline diversity'));
  assert.ok(skill.includes(frameworksText().trim()));
  for (const sh of TANK_SHARKS) assert.ok(skill.includes(personaText(sh.id).trim()), sh.name);
  assert.ok(skill.includes('The Sharks are simulated cartoon judges') && skill.includes('Not affiliated with or endorsed by the people named; nothing here is a real statement by them.') && skill.includes('Judging style modelled on the public investing record of Mark Cuban.'));
  assert.ok(!skill.includes("### Market need: Drucker's seven sources of innovation") && !skill.includes("### Novelty: Boden's levels of creativity"), 'the removed lens sections are gone');
  assert.ok(skill.includes('`generic_penalty` (integer)') && skill.includes('`analogy` (string)') && skill.includes('watertight'));
  assert.ok(skill.includes('## Worked example: this session') && skill.includes('### The winner: Read-Back Puck') && skill.includes('Uplift: 3.49×') && skill.includes('Use it somewhere absurd') && skill.includes('A 1920s toymaker'));
  // The thresholds quoted in the skill are the ones the interface uses.
  const ui = fs.readFileSync(path.join(__dirname, '..', 'src/components/ui/novelty.tsx'), 'utf8');
  assert.ok(/GLOW_FROM = 60\b/.test(ui) && /FADE_TO = 35\b/.test(ui) && skill.includes('60 or more') && skill.includes('35 or less'));
});

test('the skill still builds with no prompts, no profiles and a blank session', () => {
  const blank = { id: 't', kind: 'tank', version: 1, created_at: '', updated_at: '', mode: 'demo', example: false, answers: {}, brief: null, play: { cards: [], personas: [], deals: 0, wildcards: 0 }, runs: [], ideas: [], novelty: null, panel: null, winner: null, events: [], prompt_versions_used: {} };
  const skill = X.skillMarkdown(blank, { prompts: [], frameworks: '', personas: [], now: NOW });
  assert.ok(skill.includes('No prompt files were available') && skill.includes('there is no winner yet'));
  assert.deepEqual(X.treeExport(blank, NOW).nodes, []);
});

test('file names come from the winner, or else from the challenge', () => {
  const s = fixtureSession('test');
  assert.equal(X.exportFile(s, 'session').filename, 'busy-working-parents-in-city-flats-who-session.json');
  applyAction(s, { action: 'crown', ideaId: s.panel.recommendation.idea_id });
  assert.deepEqual(X.exportFile(s, 'report'), { filename: 'read-back-puck-report.md', contentType: 'text/markdown; charset=utf-8' });
  assert.equal(X.exportFile(s, 'skill').filename, 'SKILL.md');
  assert.equal(X.exportFile(s, 'tree').filename, 'read-back-puck-tree.json');
  assert.ok(X.isExportKind('calls') && !X.isExportKind('nonsense') && !X.isExportKind(null));
});

test('the calls export is oldest first with a summary of stages, lanes, attempts, time and tokens', () => {
  const call = (id, timestamp, stage, provider, extra = {}) => ({ id, timestamp, session_id: 't', stage, provider, prompt_id: 'tank_baseline', prompt_version: '1.0', model: 'm', attempt: 1, ok: true, latency_ms: 1000, usage: { input_tokens: 100, output_tokens: 50 }, ...extra });
  const out = X.callsExport('t', [
    call('c3', '2026-12-08T04:00:03Z', 'generate:baseline', 'open', { attempt: 2 }),
    call('c2', '2026-12-08T04:00:02Z', 'generate:baseline', 'open', { ok: false, error: 'bad JSON' }),
    call('c1', '2026-12-08T04:00:01Z', 'generate:baseline', 'claude'),
    call('c4', '2026-12-08T04:00:04Z', 'play:deal', 'claude', { mock: true, usage: undefined, latency_ms: 500 }),
  ], NOW);
  assert.deepEqual(out.calls.map((c) => c.id), ['c1', 'c2', 'c3', 'c4']);
  assert.deepEqual(out.summary, { calls: 4, live: 3, demo: 1, failed: 1, second_attempts: 1, latency_ms: 3500, tokens_in: 300, tokens_out: 150, by_stage: { 'generate:baseline': { claude: 1, open: 2 }, 'play:deal': { claude: 1 } } });
  assert.equal(out.session_id, 't');
});

test('the Business Model Canvas fills all nine boxes from the session, escapes text, and leaks nothing', () => {
  const { bmcModel, bmcHtml, bmcMarkdown, BMC_BLOCKS } = require('../src/lib/tank/bmc.ts');
  const s = crowned();
  const m = bmcModel(s);
  assert.ok(m, 'a crowned session has a canvas');
  for (const id of BMC_BLOCKS) assert.ok(m.blocks[id].items.length > 0, `${id} has content`);
  const html = bmcHtml(m, NOW);
  assert.match(html, /^<!doctype html>/);
  assert.ok(!/<script/i.test(html), 'no script in the page');
  assertNoLeak('bmc html', html);
  assertNoLeak('bmc markdown', bmcMarkdown(m, NOW));
  const evil = { ...m, name: '<img src=x onerror=alert(1)>' };
  assert.ok(!bmcHtml(evil, NOW).includes('<img src=x'), 'untrusted text is escaped');
  assert.deepEqual(X.exportFile(s, 'bmc').contentType, 'text/html; charset=utf-8');
  assert.ok(X.isExportKind('bmc'));
});
