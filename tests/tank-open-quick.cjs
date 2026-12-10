/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// The GLM and Kimi lanes on quick jobs (the Sharks): both are asked to answer without a
// thinking pass first; a provider that refuses those fields gets the next try, and the call still
// succeeds. Every other job sends none of them. A fake router stands in for Hugging Face: no key,
// no network.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, filename);
const stub = path.join(os.tmpdir(), `tank-open-quick-stub-${process.pid}.cjs`);
fs.writeFileSync(stub, 'module.exports = {};');
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request === 'server-only') return stub;
  if (request.startsWith('@/')) request = path.join(__dirname, '..', 'src', request.slice(2));
  return resolve.call(this, request, ...rest);
};
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tank-open-quick-'));
process.env.HF_TOKEN = 'test-token-not-real';
process.env.HF_BASE_URL = 'https://router.example.test/v1';
process.env.HF_MODEL_GLM = 'zai-org/GLM-test';
process.env.HF_MODEL_KIMI = 'moonshotai/Kimi-test';
for (const k of ['ANTHROPIC_API_KEY', 'CLAUDE_LANE', 'MOCK_AI']) delete process.env[k];

const { NO_THINKING_TRIES, openTries } = require('../config/tank/openModels.ts');
const { callModel } = require('../src/lib/tank/llm.ts');
const { RecommendationOutput } = require('../src/lib/tank/types.ts');

const VARS = Object.fromEntries(['brief', 'callouts', 'disagreements', 'honesty', 'ranking', 'top_name', 'verdicts'].map((k) => [k, 'x']));
const PARAGRAPH = 'Stepline leads on viability and desirability, and three of the four Sharks are in. Test it first with five households.';

/** A fake router. `refuse(body)` returns an error message to send a 400, or null to answer. */
function fakeRouter({ refuse = () => null, content = JSON.stringify({ rationale: PARAGRAPH }) } = {}) {
  const bodies = [];
  global.fetch = async (url, init) => {
    if (String(url).endsWith('/models')) return new Response(JSON.stringify({ data: [{ id: 'zai-org/GLM-test' }, { id: 'moonshotai/Kimi-test' }] }), { status: 200 });
    const body = JSON.parse(init.body);
    bodies.push(body);
    const problem = refuse(body);
    if (problem) return new Response(JSON.stringify({ error: problem }), { status: 400 });
    return new Response(JSON.stringify({ model: body.model, choices: [{ finish_reason: 'stop', message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 40, completion_tokens_details: { reasoning_tokens: 0 } } }), { status: 200 });
  };
  return bodies;
}

const ask = (effort, sessionId = `s-${effort}-${Math.random()}`, provider = 'glm') =>
  callModel({ sessionId, mode: 'live', provider, stage: 'panel:recommend', promptId: 'tank_recommend', vars: VARS, schema: RecommendationOutput, demo: () => ({ rationale: 'sample' }), effort });

const thinkingFields = (b) => ['thinking', 'chat_template_kwargs', 'reasoning_effort'].filter((k) => k in b);

test('only quick jobs carry the no-thinking switches, and the last try carries none', () => {
  assert.deepEqual(openTries(false), [{}]);
  assert.equal(openTries(true), NO_THINKING_TRIES);
  assert.deepEqual(NO_THINKING_TRIES[0].thinking, { type: 'disabled' });
  assert.equal(NO_THINKING_TRIES[0].chat_template_kwargs.enable_thinking, false);
  assert.deepEqual(NO_THINKING_TRIES.at(-1), {});
});

test('a Shark call (effort low) asks GLM not to think; other calls do not', async () => {
  const bodies = fakeRouter();
  const quick = await ask('low');
  assert.equal(quick.data.rationale, PARAGRAPH);
  assert.deepEqual(bodies[0].thinking, { type: 'disabled' });
  assert.deepEqual(bodies[0].chat_template_kwargs, { enable_thinking: false, thinking: false });
  assert.equal(bodies[0].response_format.type, 'json_schema');
  const before = bodies.length;
  await ask('medium');
  assert.deepEqual(thinkingFields(bodies[before]), []);
});

test('a provider that refuses the switch gets the next try, and later calls start from the one it took', async () => {
  // Accepts only OpenAI's name for it.
  const bodies = fakeRouter({ refuse: (b) => ('thinking' in b || 'chat_template_kwargs' in b ? 'Unknown field' : null) });
  const first = await ask('low');
  assert.equal(first.data.rationale, PARAGRAPH);
  const taken = bodies.at(-1);
  assert.deepEqual(thinkingFields(taken), ['reasoning_effort']);
  assert.equal(taken.response_format.type, 'json_schema');
  const before = bodies.length;
  await ask('low');
  assert.equal(bodies.length, before + 1, 'no refused requests the second time');
  assert.deepEqual(thinkingFields(bodies.at(-1)), ['reasoning_effort']);
});

test('the run log records which switch the provider took', async () => {
  fakeRouter();
  const sessionId = `s-log-${Date.now()}`;
  await ask('low', sessionId);
  const { readRunLog } = require('../src/lib/store.ts');
  const entry = (await readRunLog(sessionId)).at(-1);
  assert.ok(entry.no_thinking, 'no_thinking is logged');
  assert.equal(entry.usage.reasoning_tokens, 0);
  assert.equal(JSON.stringify(entry).includes('test-token-not-real'), false, 'the token never reaches the log');
});

test('thinking written into the reply itself is skipped when reading the JSON', async () => {
  fakeRouter({ content: `<think>Maybe {"rationale": "a draft"} first…</think>\n${JSON.stringify({ rationale: PARAGRAPH })}` });
  const res = await ask('low');
  assert.equal(res.data.rationale, PARAGRAPH);
});

test('the Kimi lane is its own lane on the same router: its own model id, the Sharks temperature, no thinking, and the log says so', async () => {
  const bodies = fakeRouter();
  const sessionId = `s-kimi-${Date.now()}`;
  const res = await ask('low', sessionId, 'kimi');
  assert.equal(res.data.rationale, PARAGRAPH);
  assert.equal(bodies[0].model, 'moonshotai/Kimi-test');
  assert.equal(bodies[0].temperature, 0.3);
  assert.deepEqual(bodies[0].thinking, { type: 'disabled' });
  assert.equal(bodies[0].messages.filter((m) => m.role === 'system').length, 1);
  const { readRunLog } = require('../src/lib/store.ts');
  const entry = (await readRunLog(sessionId)).at(-1);
  assert.deepEqual([entry.provider, entry.hf_model_id, entry.temperature], ['kimi', 'moonshotai/Kimi-test', 0.3]);
  assert.equal('open_model' in entry, false, 'the old per-session open_model is no longer logged');
});

test('a retired lane is refused in a live run with a plain message, not a crash', async () => {
  fakeRouter();
  await assert.rejects(() => ask('low', `s-gpt-${Date.now()}`, 'gpt'), /not a model lane in this version/);
});
