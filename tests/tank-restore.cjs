/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// A session the server has lost can be put back from the browser's copy (hosts without shared storage).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Module = require('node:module');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText, filename);
const stub = path.join(os.tmpdir(), `tank-restore-stub-${process.pid}.cjs`);
fs.writeFileSync(stub, 'module.exports = {};');
const resolve = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  if (request === 'server-only') return stub;
  if (request.startsWith('@/')) request = path.join(__dirname, '..', 'src', request.slice(2));
  return resolve.call(this, request, ...rest);
};
process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'tank-restore-'));
const { blankTank, saveTank, getTank, restoreTank, mutateTank } = require('../src/lib/tank/store.ts');

test('a lost session is restored from a copy, and can be changed again', async () => {
  const s = blankTank('demo');
  await saveTank(s);
  const copy = JSON.parse(JSON.stringify(await getTank(s.id)));
  fs.rmSync(process.env.DATA_DIR, { recursive: true, force: true }); // the server loses everything
  await assert.rejects(() => getTank(s.id), /was not found/);
  const back = await restoreTank(copy);
  assert.equal(back.id, s.id);
  assert.equal((await getTank(s.id)).updated_at, copy.updated_at);
  const changed = await mutateTank(s.id, (t) => { t.example = true; });
  assert.equal(changed.example, true);
});

test('an older copy never replaces newer work on the server', async () => {
  const s = blankTank('demo');
  await saveTank(s);
  const old = JSON.parse(JSON.stringify(await getTank(s.id)));
  old.updated_at = '2000-01-01T00:00:00.000Z';
  old.example = true;
  const kept = await restoreTank(old);
  assert.equal(kept.example, false);
});

test('something that is not a session is refused', async () => {
  for (const bad of [null, {}, { kind: 'tank', version: 1, id: '../../etc', updated_at: 'x', ideas: [], events: [] }, { kind: 'tank', version: 99, id: 'tank_20261208_abcdef', updated_at: 'x', ideas: [], events: [] }])
    await assert.rejects(() => restoreTank(bad), /cannot restore|can restore/);
});
