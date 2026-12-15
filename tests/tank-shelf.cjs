/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// Novelty against real products: the shelf maths, the evidence rule, the shelf data and the sample copy.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const { SHELF, SHELF_INDUSTRIES, hasShelf } = require('../config/tank/shelf.ts');
const { claimKind, computeShelf, fieldMatch, nearTies, shelfIndex, shelfReference, shelfTexts, NO_SHELF_LABEL } = require('../src/lib/tank/shelf.ts');
const { SHELF_FIELDS } = require('../src/lib/tank/types.ts');
const { sampleShelfFields } = require('../src/lib/tank/demo/shelfFields.ts');
const { SAMPLE_SHELF_POINTS } = require('../src/lib/tank/demo/shelfMeasured.ts');
const { EXAMPLE_BY_INDUSTRY } = require('../src/lib/tank/demo/example.ts');

// A tiny fake embedding: one dimension per distinct word, so texts sharing words are close.
function fakeVec(texts) {
  const words = [...new Set(texts.flatMap((t) => t.toLowerCase().split(/\W+/).filter(Boolean)))];
  const table = new Map(texts.map((t) => [t, words.map((w) => (t.toLowerCase().split(/\W+/).includes(w) ? 1 : 0))]));
  return (t) => table.get(t.replace(/\s+/g, ' ').trim());
}

test('every shelf product is complete: maker, price, what it does, six fields, a source link and a checked-on date', () => {
  assert.ok(SHELF.length >= 20);
  const ids = new Set();
  for (const p of SHELF) {
    assert.ok(!ids.has(p.id), `duplicate id ${p.id}`);
    ids.add(p.id);
    for (const k of ['name', 'maker', 'price', 'what_it_does']) assert.ok(p[k] && p[k].trim(), `${p.id} has no ${k}`);
    for (const f of SHELF_FIELDS) assert.ok(p.fields[f] && p.fields[f].trim(), `${p.id} has no ${f}`);
    assert.ok(p.sources.length > 0 && p.sources.every((s) => /^https:\/\//.test(s.url)), `${p.id} needs an https source`);
    assert.match(p.checked_on, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(SHELF_INDUSTRIES.includes(p.industry), `${p.id} is in an industry without a shelf`);
    if (p.status !== 'on_sale') assert.ok(p.exit_note, `${p.id} is ${p.status} and needs a note`);
  }
  for (const ind of SHELF_INDUSTRIES) assert.ok(SHELF.some((p) => p.industry === ind), `no products for ${ind}`);
});

test('evidence rule: only a shelf product with a source link is Evidence; anything else is an Assumption', () => {
  assert.equal(claimKind('plaud-note-pro', SHELF), 'evidence');
  assert.equal(claimKind('some-gadget-from-memory', SHELF), 'assumption');
  assert.equal(claimKind(null, SHELF), 'assumption');
  const unsourced = [{ ...SHELF[0], sources: [] }];
  assert.equal(claimKind(SHELF[0].id, unsourced), 'assumption');
  const badLink = [{ ...SHELF[0], sources: [{ label: 'x', url: 'see the box' }] }];
  assert.equal(claimKind(SHELF[0].id, badLink), 'assumption');
});

test('shelf index uses the novelty curve: as close as two rivals scores 20, three times as far scores 100', () => {
  assert.equal(shelfIndex(0.1, 0.1), 20);
  assert.equal(shelfIndex(0.3, 0.1), 100);
  assert.equal(shelfIndex(0.01, 0.1), 0);
  assert.equal(shelfIndex(0.5, 0), 0);
  assert.equal(fieldMatch(0.1, 0.1), 'same');
  assert.equal(fieldMatch(0.15, 0.1), 'close');
  assert.equal(fieldMatch(0.151, 0.1), 'different');
});

test('the yardstick ignores a maker\'s own variants', () => {
  const mk = (id, maker, word) => ({ id, maker, industry: 'voice-memory', fields: Object.fromEntries(SHELF_FIELDS.map((f) => [f, `${word} ${f}`])) });
  const products = [mk('a1', 'A', 'alpha'), mk('a2', 'A', 'alpha'), mk('b1', 'B', 'beta')];
  const vec = fakeVec(shelfTexts(products, []));
  const ref = shelfReference(products, vec);
  // a1's twin a2 would be distance 0; it must be skipped, so every pair crosses makers.
  assert.ok(ref.pairs.every((p) => products.find((x) => x.id === p.a).maker !== products.find((x) => x.id === p.b).maker));
  assert.ok(ref.reference > 0);
});

test('an idea in an industry with no shelf gets no number, and the label says so', () => {
  const products = SHELF.slice(0, 4);
  const fields = SHELF[0].fields;
  const ideas = [
    { id: 'x', industry: 'pet-care', fields },
    { id: 'y', industry: 'voice-memory', fields },
  ];
  const vec = fakeVec(shelfTexts(products, ideas.filter((i) => i.fields)));
  const out = computeShelf(ideas, products, new Set(SHELF_INDUSTRIES), vec, 'fake');
  assert.deepEqual(out.points.x, { covered: false, nearest: null, dist: null, index: null, fields: null });
  assert.equal(out.points.y.covered, true);
  assert.equal(out.points.y.nearest, SHELF[0].id, 'an idea described exactly like a product lands on it');
  assert.equal(out.points.y.dist, 0);
  assert.equal(out.points.y.runners_up.length, 2);
  assert.match(NO_SHELF_LABEL, /No shelf for this industry/);
  assert.equal(hasShelf('pet-care'), false);
  assert.equal(hasShelf('language'), true);
});

test('near-ties are reported, not hidden behind one name', () => {
  assert.deepEqual(nearTies({ nearest: 'a', dist: 0.35, runners_up: [{ id: 'b', dist: 0.355 }, { id: 'c', dist: 0.4 }] }), ['a', 'b']);
  assert.deepEqual(nearTies({ nearest: 'a', dist: 0.35, runners_up: [{ id: 'b', dist: 0.37 }] }), ['a']);
  assert.deepEqual(nearTies({ nearest: null, dist: null }), []);
});

test('sample run: every scripted idea has fields, and the dated copy covers every one with a shelf product that exists', () => {
  for (const [industry, { ideas, obvious }] of Object.entries(EXAMPLE_BY_INDUSTRY)) {
    assert.ok(hasShelf(industry), `${industry} should have a shelf`);
    for (const idea of [obvious, ...ideas]) {
      assert.ok(sampleShelfFields(idea.name), `no sample fields for ${idea.name}`);
      const p = SAMPLE_SHELF_POINTS[idea.name];
      assert.ok(p, `no measured copy for ${idea.name}`);
      assert.ok(SHELF.some((x) => x.id === p.nearest), `${idea.name}: unknown product ${p.nearest}`);
      assert.ok(p.index >= 0 && p.index <= 100);
      for (const r of p.runners_up) assert.ok(SHELF.some((x) => x.id === r.id));
    }
  }
  assert.equal(sampleShelfFields('NoteMate AI Voice Recorder'), sampleShelfFields('AI Voice Note Recorder'));
  assert.equal(sampleShelfFields('Doc Slip Pair'), null, 'a reworked idea is not silently given its old fields');
});

test('measured sample positions: the voice recorder lands on the shelf, every one of our ideas lands 45 or further', () => {
  assert.ok(SAMPLE_SHELF_POINTS['AI Voice Note Recorder'].index <= 20);
  const ours = Object.values(EXAMPLE_BY_INDUSTRY).flatMap((x) => x.ideas.map((i) => SAMPLE_SHELF_POINTS[i.name].index));
  assert.ok(Math.min(...ours) >= 45, `lowest idea ${Math.min(...ours)}`);
});
