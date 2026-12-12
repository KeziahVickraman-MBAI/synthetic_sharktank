/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// Stage 4, divergence and novelty: the maths in src/lib/tank/novelty.ts (documentation/BUILD.md section 5.6).
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const N = require('../src/lib/tank/novelty.ts');
const { cosineDistance, centroid, meanPairwiseDistance, noveltyIndex, ratioForIndex, jacobiEigen, powerEigen, mapPositions, computeNovelty, lexicalEmbed, lexicalTokens, textHash, LEXICAL_ENGINE, LEXICAL_DIM, PCA_EXACT_UP_TO } = N;
const { fixtureSession } = require('../src/lib/tank/demo/fixture.ts');
const { ideaText } = require('../src/lib/tank/types.ts');

const near = (actual, expected, tol = 1e-9, label = '') => assert.ok(Math.abs(actual - expected) <= tol, `${label} expected ${expected}, got ${actual}`);
const deg = (d) => [Math.cos((d * Math.PI) / 180), Math.sin((d * Math.PI) / 180)];
const r4 = (v) => Math.round(v * 1e4) / 1e4;
let seq = 0;
const idea = (set, provider, op = 'generate') => ({ id: `i${++seq}`, set, provider, op });
/** Every number anywhere in the value must be finite: no NaN, no Infinity. */
function assertFinite(value, path = 'result') {
  if (typeof value === 'number') assert.ok(Number.isFinite(value), `${path} is ${value}`);
  else if (Array.isArray(value)) value.forEach((v, i) => assertFinite(v, `${path}[${i}]`));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) assertFinite(v, `${path}.${k}`);
}
/** Ideas plus their vectors, in the shape computeNovelty takes. */
function world(rows) {
  const ideas = rows.map(([set, provider, , op]) => idea(set, provider, op));
  const vectors = Object.fromEntries(rows.map(([, , v], i) => [ideas[i].id, v]));
  return { ideas, vectors };
}
/** A small repeatable random number generator, so the random-looking test data never changes. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296 - 0.5;
  };
}

// ---------- distance ----------

test('cosine distance: hand-computed values, and it ignores length', () => {
  assert.equal(cosineDistance([1, 0], [1, 0]), 0);
  near(cosineDistance([1, 0], [0, 1]), 1);
  near(cosineDistance([1, 0], [-1, 0]), 2);
  near(cosineDistance([1, 0], [1, 1]), 1 - 1 / Math.SQRT2); // 45 degrees apart = 0.2929
  near(cosineDistance([3, 4], [4, 3]), 1 - 24 / 25); // 0.04
  assert.equal(cosineDistance([2, 0], [7, 0]), 0);
  near(cosineDistance([1, 2, 3], [-2, 1, 0]), 1);
});

test('cosine distance never returns NaN for vectors of zeros', () => {
  assert.equal(cosineDistance([0, 0], [0, 0]), 0); // nothing tells them apart
  assert.equal(cosineDistance([0, 0], [1, 0]), 1); // nothing in common
  assert.equal(cosineDistance([1, 0], [0, 0]), 1);
  assert.equal(cosineDistance([], []), 0);
});

test('centroid is the mean vector; an empty list has none', () => {
  assert.deepEqual(centroid([[1, 0], [0, 1]]), [0.5, 0.5]);
  assert.deepEqual(centroid([[2, 4, 6]]), [2, 4, 6]);
  assert.equal(centroid([]), null);
});

test('diversity is the mean distance over every pair', () => {
  near(meanPairwiseDistance([[1, 0], [0, 1], [-1, 0]]), (1 + 2 + 1) / 3);
  assert.equal(meanPairwiseDistance([[1, 0]]), 0);
  assert.equal(meanPairwiseDistance([]), 0);
});

// ---------- the index ----------

test('the index formula: a typical baseline idea scores 20, twice as far 60, three times as far 100', () => {
  assert.equal(noveltyIndex(0.1, 0.1), 20);
  assert.equal(noveltyIndex(0.2, 0.1), 60);
  assert.equal(noveltyIndex(0.3, 0.1), 100);
  assert.equal(noveltyIndex(0.15, 0.1), 40);
  assert.equal(noveltyIndex(0.25, 0.1), 80);
  assert.equal(noveltyIndex(0.1375, 0.1), 35);
  assert.equal(noveltyIndex(0.05, 0.1), 0); // half the typical distance is the floor
  assert.equal(noveltyIndex(0, 0.1), 0); // would be -20: clamped
  assert.equal(noveltyIndex(0.9, 0.1), 100); // would be 340: clamped
  assert.equal(noveltyIndex(0.094 * 1.6, 0.094), 44);
  assert.equal(ratioForIndex(20), 1);
  assert.equal(ratioForIndex(60), 2);
  assert.equal(ratioForIndex(100), 3);
  near(ratioForIndex(35), 1.375);
});

test('with a baseline radius of zero the index is 0 at the centre and 100 anywhere else', () => {
  assert.equal(noveltyIndex(0, 0), 0);
  assert.equal(noveltyIndex(0.2, 0), 100);
  assert.equal(noveltyIndex(1e-15, 0), 0);
});

test('distance from the baseline centre and the index, worked by hand on four ideas', () => {
  // Baseline: [1,0] and [0,1]. Their centre is [0.5,0.5], 45 degrees from each: dist = 1 - cos 45 = 0.2929.
  const radius = 1 - Math.SQRT1_2;
  const at = (ratio) => deg(45 + (Math.acos(1 - ratio * radius) * 180) / Math.PI); // a unit vector `ratio` typical distances out
  const { ideas, vectors } = world([
    ['baseline', 'claude', [1, 0]],
    ['baseline', 'glm', [0, 1]],
    ['platform', 'claude', [3, 3]], // straight at the centre (length is ignored)
    ['platform', 'glm', at(2)],
    ['platform', 'kimi', at(2.5)],
    ['platform', 'kimi', [-1, -1]], // the opposite direction: dist 2
  ]);
  const out = computeNovelty(ideas, vectors, 'test');
  const p = ideas.map((i) => out.points[i.id]);
  assert.equal(out.baseline_radius, r4(radius)); // 0.2929
  assert.deepEqual([p[0].dist, p[1].dist], [0.2929, 0.2929]);
  assert.deepEqual([p[0].index, p[1].index], [20, 20]);
  assert.deepEqual([p[2].dist, p[2].index], [0, 0]);
  assert.deepEqual([p[3].dist, p[3].index], [r4(2 * radius), 60]);
  assert.deepEqual([p[4].dist, p[4].index], [r4(2.5 * radius), 80]);
  assert.deepEqual([p[5].dist, p[5].index], [2, 100]);
  assert.equal(out.sets.baseline.mean_dist, 0.2929);
  assert.equal(out.sets.baseline.mean_index, 20);
  assert.equal(out.sets.platform.mean_index, 60); // (0 + 60 + 80 + 100) / 4
  assert.equal(out.engine, 'test');
  assert.equal(out.n, 6);
  assertFinite(out);
});

// ---------- diversity, uplift, sets ----------

test('diversity and uplift: a tight baseline cluster against a spread-out platform set', () => {
  const { ideas, vectors } = world([
    ['baseline', 'claude', [1, 0.1, 0]],
    ['baseline', 'glm', [1, 0, 0.1]],
    ['baseline', 'kimi', [1, -0.1, 0]],
    ['platform', 'claude', [1, 0, 0]],
    ['platform', 'glm', [0, 1, 0]],
    ['platform', 'kimi', [0, 0, 1]],
  ]);
  const out = computeNovelty(ideas, vectors, 'test');
  // Baseline pairs: 1 - 1/1.01, 1 - 0.99/1.01, 1 - 1/1.01. Mean = 0.013201.
  assert.equal(out.sets.baseline.diversity, 0.0132);
  assert.equal(out.sets.platform.diversity, 1); // three vectors at right angles
  assert.equal(out.uplift, 75.75); // 1 / 0.0132013
  assert.equal(out.sets.baseline.n, 3);
  assert.equal(out.sets.platform.n, 3);
  assert.equal(out.sets.tree, null);
  assert.ok(out.sets.platform.mean_dist > out.sets.baseline.mean_dist);
});

test('uplift is not reported when a ratio would mean nothing', () => {
  const one = world([['baseline', 'claude', [1, 0]], ['platform', 'claude', [0, 1]], ['platform', 'glm', [1, 1]]]);
  assert.equal(computeNovelty(one.ideas, one.vectors, 't').uplift, null); // one baseline idea has no spread
  const same = world([['baseline', 'claude', [1, 0]], ['baseline', 'glm', [2, 0]], ['platform', 'claude', [0, 1]], ['platform', 'glm', [1, 1]]]);
  assert.equal(computeNovelty(same.ideas, same.vectors, 't').uplift, null); // identical baseline ideas: division by zero
  const lone = world([['baseline', 'claude', [1, 0]], ['baseline', 'glm', [1, 1]], ['platform', 'claude', [0, 1]]]);
  assert.equal(computeNovelty(lone.ideas, lone.vectors, 't').uplift, null); // one platform idea has no spread
  const none = world([['baseline', 'claude', [1, 0]], ['baseline', 'glm', [1, 1]]]);
  const out = computeNovelty(none.ideas, none.vectors, 't');
  assert.equal(out.uplift, null);
  assert.equal(out.sets.platform, null);
});

test('the three sets: baseline, platform as generated, and ideas grown in the tree', () => {
  const { ideas, vectors } = world([
    ['baseline', 'claude', deg(0)],
    ['baseline', 'glm', deg(10)],
    ['platform', 'claude', deg(60)],
    ['platform', 'glm', deg(90)],
    ['platform', 'claude', deg(120), 'iterate'],
    ['platform', 'glm', deg(150), 'mutate'],
    ['platform', 'kimi', deg(180), 'merge'],
  ]);
  const out = computeNovelty(ideas, vectors, 't');
  assert.equal(out.sets.baseline.n, 2);
  assert.equal(out.sets.platform.n, 2); // grown ideas are not counted as "platform as generated"
  assert.equal(out.sets.tree.n, 3);
  near(out.sets.platform.diversity, r4(1 - Math.cos(Math.PI / 6)), 1e-9); // 60 and 90 degrees
  near(out.sets.tree.diversity, r4((2 * (1 - Math.cos(Math.PI / 6)) + (1 - Math.cos(Math.PI / 3))) / 3), 1e-9);
  assert.equal(Object.keys(out.points).length, 7);
});

test('per-model stats and the distance between the models\' centres, per set', () => {
  const { ideas, vectors } = world([
    ['baseline', 'claude', [1, 0, 0]],
    ['baseline', 'claude', [1, 0.2, 0]],
    ['baseline', 'glm', [1, 0.1, 0]], // exactly where Claude's centre points
    ['platform', 'claude', [0, 1, 0]],
    ['platform', 'glm', [0, 0, 1]],
  ]);
  const out = computeNovelty(ideas, vectors, 't');
  const model = Object.fromEntries(out.models.map((m) => [m.provider, m]));
  assert.deepEqual(out.models.map((m) => m.provider), ['claude', 'glm', 'kimi']);
  assert.equal(model.claude.baseline.n, 2);
  assert.equal(model.glm.baseline.n, 1);
  assert.equal(model.glm.baseline.diversity, 0); // one idea has no pairs
  assert.equal(model.kimi.baseline, null);
  assert.equal(model.kimi.platform, null);
  assert.equal(model.claude.platform.n, 1);
  const gap = Object.fromEntries(out.disagreement.map((d) => [`${d.a}-${d.b}`, d]));
  assert.deepEqual(Object.keys(gap), ['claude-glm', 'claude-kimi', 'glm-kimi']);
  near(gap['claude-glm'].baseline, 0, 2e-4); // asked plainly, the two models point the same way
  assert.equal(gap['claude-glm'].platform, 1); // on the platform they went at right angles
  assert.equal(gap['claude-kimi'].baseline, null); // Kimi wrote nothing
  assert.equal(gap['glm-kimi'].platform, null);
});

// ---------- rarity and neighbours ----------

test('rarity is the mean distance to the three nearest neighbours; rank 1 is the rarest', () => {
  const angles = [0, 2, 4, 60, 150];
  const { ideas, vectors } = world([
    ['baseline', 'claude', deg(0)],
    ['baseline', 'glm', deg(2)],
    ['baseline', 'kimi', deg(4)],
    ['platform', 'claude', deg(60)],
    ['platform', 'glm', deg(150)],
  ]);
  const out = computeNovelty(ideas, vectors, 't');
  const d = (a, b) => 1 - Math.cos(((a - b) * Math.PI) / 180);
  const expected = angles.map((a) => {
    const others = angles.filter((b) => b !== a).map((b) => d(a, b)).sort((x, y) => x - y);
    return (others[0] + others[1] + others[2]) / 3;
  });
  ideas.forEach((i, k) => near(out.points[i.id].rarity, expected[k], 6e-5, `rarity of ${angles[k]} degrees`));
  near(out.points[ideas[4].id].rarity, (1 + d(150, 4) + d(150, 2)) / 3, 6e-5); // 1.559: by hand
  assert.deepEqual(ideas.map((i) => out.points[i.id].rank), [3, 4, 5, 2, 1]);
});

test('rarity uses fewer neighbours when there are fewer ideas', () => {
  const two = world([['baseline', 'claude', deg(0)], ['platform', 'glm', deg(90)]]);
  const out2 = computeNovelty(two.ideas, two.vectors, 't');
  assert.deepEqual(two.ideas.map((i) => out2.points[i.id].rarity), [1, 1]);
  const three = world([['baseline', 'claude', deg(0)], ['baseline', 'glm', deg(60)], ['platform', 'glm', deg(180)]]);
  const out3 = computeNovelty(three.ideas, three.vectors, 't');
  near(out3.points[three.ideas[0].id].rarity, (0.5 + 2) / 2, 1e-4); // both of the others
  assert.equal(out3.points[three.ideas[2].id].rank, 1);
});

test('nearest_other_model is the distance to the closest idea written by a different model', () => {
  const { ideas, vectors } = world([
    ['baseline', 'claude', deg(0)],
    ['baseline', 'glm', deg(2)],
    ['baseline', 'kimi', deg(4)],
    ['platform', 'claude', deg(60)],
    ['platform', 'glm', deg(150)],
  ]);
  const out = computeNovelty(ideas, vectors, 't');
  const d = (a, b) => r4(1 - Math.cos(((a - b) * Math.PI) / 180));
  const p = ideas.map((i) => out.points[i.id]);
  assert.equal(p[0].nearest_other_model, d(0, 2)); // Claude's idea: GLM's at 2 degrees
  assert.equal(p[3].nearest_other_model, d(60, 4)); // Claude's at 60: Kimi's idea at 4, not Claude's own at 0
  assert.equal(p[4].nearest_other_model, d(150, 60)); // GLM's at 150: Claude's at 60, 1.0 away
  // The extras the screen uses to name names.
  assert.equal(out.nearest_other[ideas[0].id], ideas[1].id);
  assert.equal(out.nearest_other[ideas[3].id], ideas[2].id);
  assert.equal(out.nearest_other[ideas[4].id], ideas[3].id);
  assert.deepEqual(out.closest_pairs[0], { a: ideas[0].id, b: ideas[1].id, dist: d(0, 2) });
  assert.ok(out.closest_pairs.every((pair, k, list) => k === 0 || pair.dist >= list[k - 1].dist));
  assert.ok(out.closest_pairs.every((pair) => ideas.find((i) => i.id === pair.a).provider !== ideas.find((i) => i.id === pair.b).provider));
  assert.deepEqual(out.closest_trio, { ids: [ideas[0].id, ideas[1].id, ideas[2].id], spread: d(0, 4) }); // one idea from each model
});

test('with a single model there is no other model to compare with', () => {
  const { ideas, vectors } = world([['baseline', 'claude', deg(0)], ['baseline', 'claude', deg(20)], ['platform', 'claude', deg(90)]]);
  const out = computeNovelty(ideas, vectors, 't');
  for (const i of ideas) {
    assert.equal(out.points[i.id].nearest_other_model, null);
    assert.equal(out.nearest_other[i.id], null);
  }
  assert.deepEqual(out.closest_pairs, []);
  assert.equal(out.closest_trio, null);
  assert.ok(out.disagreement.every((d) => d.baseline === null && d.platform === null));
});

// ---------- the 2D map ----------

test('the Jacobi solver finds eigenvalues and eigenvectors of a symmetric matrix', () => {
  const small = jacobiEigen([[2, 1], [1, 2]]);
  near(small.values[0], 3);
  near(small.values[1], 1);
  near(Math.abs(small.vectors[0][0]), Math.SQRT1_2);
  near(small.vectors[0][0], small.vectors[0][1]); // (1,1)/sqrt 2
  near(small.vectors[1][0], -small.vectors[1][1]); // (1,-1)/sqrt 2
  const next = rng(7);
  const n = 7;
  const m = Array.from({ length: n }, () => Array.from({ length: n }, () => 0));
  for (let i = 0; i < n; i++) for (let j = i; j < n; j++) m[i][j] = m[j][i] = next();
  const { values, vectors } = jacobiEigen(m);
  for (let k = 0; k < n; k++) {
    if (k) assert.ok(values[k] <= values[k - 1]); // largest first
    near(vectors[k].reduce((t, x) => t + x * x, 0), 1, 1e-10, 'unit length');
    for (let i = 0; i < n; i++) near(m[i].reduce((t, x, j) => t + x * vectors[k][j], 0), values[k] * vectors[k][i], 1e-9, `A v = lambda v, row ${i}`);
  }
});

test('power iteration agrees with the exact solver on the top two components', () => {
  const next = rng(11);
  const rows = Array.from({ length: 30 }, () => [4 * next(), 2 * next(), 0.6 * next(), 0.3 * next(), 0.1 * next()]);
  const gram = rows.map((a) => rows.map((b) => a.reduce((t, x, i) => t + x * b[i], 0)));
  const exact = jacobiEigen(gram);
  const fast = powerEigen(gram, 2);
  for (const k of [0, 1]) {
    near(fast.values[k], exact.values[k], 1e-6 * exact.values[0]);
    const along = Math.abs(fast.vectors[k].reduce((t, x, i) => t + x * exact.vectors[k][i], 0));
    near(along, 1, 1e-6, 'same direction, either sign');
  }
});

test('the map keeps the aspect ratio, fits inside -1..1 and puts the baseline on the left', () => {
  // A cross: 2 wide and 1 tall. The first row is the baseline idea.
  const pos = mapPositions([[2, 0], [-2, 0], [0, 1], [0, -1]], [true, false, false, false]);
  assert.deepEqual(pos, [{ x: -1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0.5 }, { x: 0, y: -0.5 }]);
});

test('the map separates two clusters, with the baseline cluster on the left', () => {
  const next = rng(3);
  const jitter = (base) => base.map((x) => x + 0.08 * next());
  const rows = [];
  for (let k = 0; k < 6; k++) rows.push(['baseline', ['claude', 'glm', 'kimi'][k % 3], jitter([1, 0, 0, 0, 0])]);
  for (let k = 0; k < 6; k++) rows.push(['platform', ['claude', 'glm', 'kimi'][k % 3], jitter([0, 1, 0, 0, 0])]);
  const { ideas, vectors } = world(rows);
  const out = computeNovelty(ideas, vectors, 't');
  const xs = ideas.map((i) => out.points[i.id].x);
  const base = xs.slice(0, 6);
  const plat = xs.slice(6);
  assert.ok(Math.max(...base) < Math.min(...plat), 'every baseline idea is left of every platform idea');
  assert.ok(Math.min(...plat) - Math.max(...base) > 5 * (Math.max(...base) - Math.min(...base)), 'the gap is much wider than a cluster');
  const size = Math.max(...ideas.flatMap((i) => [Math.abs(out.points[i.id].x), Math.abs(out.points[i.id].y)]));
  assert.equal(size, 1); // scaled to fit
  assertFinite(out);
});

test('the map is deterministic: same picture on every run, in any order, from either solver', () => {
  const next = rng(5);
  const rows = [];
  for (let k = 0; k < 9; k++) rows.push(['baseline', ['claude', 'glm', 'kimi'][k % 3], [1 + 0.2 * next(), 0.2 * next(), 0.2 * next(), 0.2 * next()]]);
  for (let k = 0; k < 9; k++) rows.push(['platform', ['claude', 'glm', 'kimi'][k % 3], [0.4 + next(), 1.5 * next() + 0.3, next(), 0.4 * next()]]);
  const { ideas, vectors } = world(rows);
  const first = computeNovelty(ideas, vectors, 't', 'now');
  const again = computeNovelty(ideas, vectors, 't', 'now');
  assert.deepEqual(again, first);

  // Shuffle the ideas: every idea keeps its place on the map.
  const shuffled = [...ideas].sort((a, b) => textHash(a.id).localeCompare(textHash(b.id)));
  assert.notDeepEqual(shuffled.map((i) => i.id), ideas.map((i) => i.id));
  const other = computeNovelty(shuffled, vectors, 't', 'now');
  for (const i of ideas) {
    near(other.points[i.id].x, first.points[i.id].x, 2e-4, 'x after shuffling');
    near(other.points[i.id].y, first.points[i.id].y, 2e-4, 'y after shuffling');
    assert.equal(other.points[i.id].index, first.points[i.id].index);
    assert.equal(other.points[i.id].rank, first.points[i.id].rank);
  }

  // The two solvers pick eigenvector signs differently; the orientation rule makes them agree.
  const unit = ideas.map((i) => { const v = vectors[i.id]; const len = Math.hypot(...v); return v.map((x) => x / len); });
  const isBase = ideas.map((i) => i.set === 'baseline');
  const exact = mapPositions(unit, isBase, 'jacobi');
  const fast = mapPositions(unit, isBase, 'power');
  exact.forEach((p, k) => {
    near(fast[k].x, p.x, 1e-3, 'x from power iteration');
    near(fast[k].y, p.y, 1e-3, 'y from power iteration');
    near(first.points[ideas[k].id].x, p.x, 1e-9);
  });
  const baseX = exact.filter((_, k) => isBase[k]).reduce((t, p) => t + p.x, 0) / 9;
  const platX = exact.filter((_, k) => !isBase[k]).reduce((t, p) => t + p.x, 0) / 9;
  const baseY = exact.filter((_, k) => isBase[k]).reduce((t, p) => t + p.y, 0) / 9;
  const platY = exact.filter((_, k) => !isBase[k]).reduce((t, p) => t + p.y, 0) / 9;
  assert.ok(baseX < platX, 'baseline centre is left of the platform centre');
  assert.ok(baseY < platY, 'and below it');
});

test('a few hundred ideas use power iteration and still finish quickly', () => {
  const next = rng(9);
  const count = 300;
  assert.ok(count > PCA_EXACT_UP_TO);
  const rows = [];
  for (let k = 0; k < count; k++) {
    const base = k < 100;
    const v = Array.from({ length: 48 }, (_, d) => 0.25 * next() + (d === 0 && base ? 1 : 0) + (d === 1 && !base ? 1 : 0) + (d === 2 && k % 2 ? 0.5 : 0));
    rows.push([base ? 'baseline' : 'platform', ['claude', 'glm', 'kimi'][k % 3], v, k >= 250 ? 'iterate' : 'generate']);
  }
  const { ideas, vectors } = world(rows);
  const started = Date.now();
  const out = computeNovelty(ideas, vectors, 't');
  const took = Date.now() - started;
  assert.ok(took < 4000, `took ${took} ms`);
  assert.equal(out.n, count);
  assertFinite(out);
  const meanX = (from, to) => ideas.slice(from, to).reduce((t, i) => t + out.points[i.id].x, 0) / (to - from);
  assert.ok(meanX(0, 100) < meanX(100, 300) - 0.5, 'the two groups are apart, baseline on the left');
  assert.deepEqual([...new Set(ideas.map((i) => out.points[i.id].rank))].length, count); // every rank used once
});

// ---------- degenerate cases ----------

test('no baseline ideas: novelty cannot be measured', () => {
  const { ideas, vectors } = world([['platform', 'claude', [1, 0]], ['platform', 'glm', [0, 1]]]);
  assert.equal(computeNovelty(ideas, vectors, 't'), null);
  assert.equal(computeNovelty([], {}, 't'), null);
  // A baseline idea without a vector does not count either.
  const partial = world([['baseline', 'claude', [1, 0]], ['platform', 'glm', [0, 1]]]);
  delete partial.vectors[partial.ideas[0].id];
  assert.equal(computeNovelty(partial.ideas, partial.vectors, 't'), null);
});

test('one idea', () => {
  const { ideas, vectors } = world([['baseline', 'claude', [0.6, 0.8]]]);
  const out = computeNovelty(ideas, vectors, 't');
  assert.deepEqual(out.points[ideas[0].id], { x: 0, y: 0, dist: 0, index: 0, rarity: 0, rank: 1, nearest_other_model: null });
  assert.equal(out.baseline_radius, 0);
  assert.equal(out.uplift, null);
  assert.deepEqual(out.sets.baseline, { n: 1, diversity: 0, mean_dist: 0, mean_index: 0 });
  assertFinite(out);
});

test('two ideas', () => {
  const { ideas, vectors } = world([['baseline', 'claude', [1, 0]], ['platform', 'glm', [0, 1]]]);
  const out = computeNovelty(ideas, vectors, 't');
  const [b, p] = ideas.map((i) => out.points[i.id]);
  assert.deepEqual([b.dist, b.index, p.dist, p.index], [0, 0, 1, 100]); // one baseline idea is its own centre: radius 0
  assert.deepEqual([b.x, p.x, b.y, p.y], [-1, 1, 0, 0]);
  assert.deepEqual([b.rarity, p.rarity], [1, 1]);
  assert.deepEqual([b.nearest_other_model, p.nearest_other_model], [1, 1]);
  assert.equal(out.uplift, null);
  assertFinite(out);
});

test('identical vectors everywhere: everything is zero and nothing is NaN', () => {
  const { ideas, vectors } = world([
    ['baseline', 'claude', [1, 2, 3]],
    ['baseline', 'glm', [1, 2, 3]],
    ['platform', 'kimi', [2, 4, 6]],
    ['platform', 'claude', [1, 2, 3], 'iterate'],
  ]);
  const out = computeNovelty(ideas, vectors, 't');
  for (const i of ideas) assert.deepEqual(out.points[i.id], { x: 0, y: 0, dist: 0, index: 0, rarity: 0, rank: out.points[i.id].rank, nearest_other_model: 0 });
  assert.deepEqual(ideas.map((i) => out.points[i.id].rank), [1, 2, 3, 4]); // ties keep the order the ideas came in
  assert.equal(out.baseline_radius, 0);
  assert.equal(out.sets.baseline.diversity, 0);
  assert.equal(out.uplift, null);
  assertFinite(out);
});

test('identical baseline ideas (radius 0): baseline scores 0, anything else scores 100', () => {
  const { ideas, vectors } = world([
    ['baseline', 'claude', [1, 0]],
    ['baseline', 'glm', [1, 0]],
    ['baseline', 'kimi', [5, 0]],
    ['platform', 'claude', [1, 0.05]],
    ['platform', 'glm', [0, 1]],
  ]);
  const out = computeNovelty(ideas, vectors, 't');
  assert.equal(out.baseline_radius, 0);
  assert.deepEqual(ideas.map((i) => out.points[i.id].index), [0, 0, 0, 100, 100]);
  assert.equal(out.uplift, null);
  assertFinite(out);
});

test('vectors of zeros, and vectors with NaN or Infinity in them, never produce NaN', () => {
  const zeros = world([['baseline', 'claude', [0, 0, 0]], ['baseline', 'glm', [0, 0, 0]], ['platform', 'kimi', [0, 0, 0]]]);
  const outZ = computeNovelty(zeros.ideas, zeros.vectors, 't');
  assertFinite(outZ);
  assert.ok(zeros.ideas.every((i) => outZ.points[i.id].dist === 0 && outZ.points[i.id].index === 0));

  const mixed = world([['baseline', 'claude', [0, 0, 0]], ['baseline', 'glm', [1, 0, 0]], ['platform', 'kimi', [0, 1, 0]], ['platform', 'claude', [0, 0, 0]]]);
  const outM = computeNovelty(mixed.ideas, mixed.vectors, 't');
  assertFinite(outM);
  assert.equal(outM.points[mixed.ideas[0].id].dist, 1); // an empty vector has nothing in common with the centre
  assert.equal(outM.points[mixed.ideas[1].id].dist, 0);

  const broken = world([['baseline', 'claude', [NaN, 1, 0]], ['baseline', 'glm', [1, Infinity, 0]], ['platform', 'kimi', [0, 0, -Infinity]], ['platform', 'glm', [0.2, 0.1, 1]]]);
  const outB = computeNovelty(broken.ideas, broken.vectors, 't');
  assertFinite(outB);
  assert.equal(outB.n, 4);
});

test('ideas without a vector are left out and n counts only the ideas measured', () => {
  const { ideas, vectors } = world([['baseline', 'claude', [1, 0]], ['baseline', 'glm', [1, 0.2]], ['platform', 'kimi', [0, 1]], ['platform', 'glm', [1, 1]]]);
  delete vectors[ideas[3].id];
  const out = computeNovelty(ideas, vectors, 't');
  assert.equal(out.n, 3);
  assert.equal(out.points[ideas[3].id], undefined);
  assert.equal(out.sets.platform.n, 1);
});

// ---------- the lexical fallback ----------

test('lexical words: lower case, no bare numbers, no filler words, plurals folded', () => {
  assert.deepEqual(lexicalTokens('The 3 Herb POTS, with a 110 mm wick & 2 trays.'), ['herb', 'pot', 'mm', 'wick', 'tray']);
  assert.deepEqual(lexicalTokens('Café glass berries'), ['cafe', 'glass', 'berry']);
  assert.deepEqual(lexicalTokens(''), []);
});

test('the lexical embedding gives unit vectors of 512 numbers, the same every time', () => {
  const texts = ['A self-watering herb pot with a hidden reservoir.', 'A rail of sliding herb pots that works like an abacus.'];
  const a = lexicalEmbed(texts);
  assert.equal(a.length, 2);
  for (const v of a) {
    assert.equal(v.length, LEXICAL_DIM);
    near(Math.hypot(...v), 1, 1e-12);
  }
  assert.deepEqual(lexicalEmbed(texts), a);
  assert.equal(LEXICAL_ENGINE, 'lexical (fallback)');
});

test('the lexical embedding puts a paraphrase closer than an unrelated sentence', () => {
  const [pot, paraphrase, unrelated] = lexicalEmbed([
    'A self-watering herb pot with a hidden water reservoir and a cotton wick that keeps the soil moist.',
    'Self-watering planter for herbs: a wick draws water up from the reservoir into the soil.',
    'A wall clock whose hands are driven by a falling steel weight instead of a battery.',
  ]);
  const same = cosineDistance(pot, paraphrase);
  assert.ok(same < cosineDistance(pot, unrelated) - 0.2, `paraphrase ${same} vs unrelated ${cosineDistance(pot, unrelated)}`);
  assert.ok(same < cosineDistance(paraphrase, unrelated) - 0.2);
  assert.ok(cosineDistance(pot, unrelated) > 0.9); // no words in common: about as far apart as it gets
  assert.equal(cosineDistance(...lexicalEmbed(['Herb pots, 110 mm', 'herb pot 95 mm'])), 0); // plurals and numbers do not matter
});

test('a word every text uses counts for less than a rare one', () => {
  const texts = ['herb sundial fin', 'herb sundial arc', 'herb abacus rail', 'herb pot wick', 'herb pot float', 'herb tray grid'];
  const v = lexicalEmbed(texts);
  assert.ok(cosineDistance(v[0], v[1]) < cosineDistance(v[0], v[2])); // sharing the rare word "sundial" beats sharing only "herb"
  // "herb" is in every text, "pot" in two: sharing "pot" as well must bring texts closer than sharing "herb" alone.
  assert.ok(cosineDistance(v[3], v[4]) < cosineDistance(v[3], v[5]));
  // Without any weighting "herb" alone would give 1 - 1/3 = 0.67 (ignoring pairs); weighted down, the texts sit further apart.
  assert.ok(cosineDistance(v[0], v[2]) > 0.8);
});

test('a text with no usable words becomes a vector of zeros, not NaN', () => {
  const [empty, numbers, real] = lexicalEmbed(['', '12 x 40', 'a herb pot']);
  assert.ok(empty.every((x) => x === 0));
  assert.ok(numbers.every((x) => x === 0));
  assert.equal(cosineDistance(empty, real), 1);
  assert.equal(cosineDistance(empty, numbers), 0);
  assert.deepEqual(lexicalEmbed([]), []);
});

test('the text fingerprint changes when the text changes', () => {
  assert.equal(textHash('Tilt Keel Pot. A pot that leans.'), textHash('Tilt Keel Pot. A pot that leans.'));
  assert.notEqual(textHash('Tilt Keel Pot. A pot that leans.'), textHash('Tilt Keel Pot. A pot that leans!'));
  assert.match(textHash(''), /^[0-9a-f]{16}$/);
  assert.match(textHash('herb'), /^[0-9a-f]{16}$/);
});

// ---------- the scripted example, measured with the fallback ----------

test('the scripted example ideas, measured with the lexical fallback, show the pattern the product is about', () => {
  const session = fixtureSession('tank_test');
  const embedded = lexicalEmbed(session.ideas.map(ideaText));
  const vectors = Object.fromEntries(session.ideas.map((i, k) => [i.id, embedded[k]]));
  const out = computeNovelty(session.ideas, vectors, LEXICAL_ENGINE);
  assertFinite(out);
  assert.equal(out.engine, 'lexical (fallback)');
  assert.equal(out.n, 22);
  assert.deepEqual([out.sets.baseline.n, out.sets.platform.n, out.sets.tree.n], [9, 9, 4]);
  assert.ok(out.uplift > 1, `platform should be more varied than baseline, uplift ${out.uplift}`);
  assert.ok(out.sets.platform.mean_dist > out.sets.baseline.mean_dist);
  assert.equal(out.sets.baseline.mean_index, 20); // by construction: the mean baseline idea is one radius out
  assert.deepEqual(Object.keys(out.points).sort(), session.ideas.map((i) => i.id).sort());
  assert.deepEqual(session.ideas.map((i) => out.points[i.id].rank).sort((a, b) => a - b), session.ideas.map((_, k) => k + 1));
  // The ideas all three models share are baseline ideas.
  const byId = Object.fromEntries(session.ideas.map((i) => [i.id, i]));
  assert.ok(out.closest_trio.ids.every((id) => byId[id].set === 'baseline'));
  assert.deepEqual(out.closest_trio.ids.map((id) => byId[id].provider), ['claude', 'glm', 'kimi']);
  // Nothing in the result can leak a vector: the longest array anywhere is the list of pairs.
  assert.ok(JSON.stringify(out).length < 12000);
});

test('plain chat answers widen the yardstick and never get a point of their own', () => {
  const ideas = [
    { id: 'b1', set: 'baseline', op: 'generate', provider: 'claude' },
    { id: 'b2', set: 'baseline', op: 'generate', provider: 'glm' },
    { id: 'p1', set: 'platform', op: 'generate', provider: 'kimi' },
  ];
  // Two near-identical baseline ideas: a tiny radius, so the platform idea is pinned at 100.
  const vectors = { b1: [1, 0, 0], b2: [0.99, 0.14, 0], p1: [0.5, 0.5, 0.7] };
  const alone = N.computeNoveltyWith(ideas, vectors, [], 'test');
  assert.equal(alone.points.p1.index, 100);
  const wider = N.computeNoveltyWith(ideas, vectors, [{ provider: 'claude', v: [0.6, 0.8, 0] }, { provider: 'claude', v: [0.6, 0, 0.8] }], 'test');
  assert.ok(wider.points.p1.index < 100, `a realistic yardstick un-pins the idea (got ${wider.points.p1.index})`);
  assert.equal(wider.plain_in_baseline, 2);
  assert.equal(wider.n, 3);
  assert.deepEqual(Object.keys(wider.points).sort(), ['b1', 'b2', 'p1']);
  assert.ok(wider.closest_pairs.every((p) => !p.a.startsWith('plain:') && !p.b.startsWith('plain:')));
});

test('ideas against the AI chat: distance to the nearest answer and spread, against the chat answers own', () => {
  const chat = [[1, 0, 0], [0.9, 0.44, 0]];
  const same = N.compareWithChat([{ id: 'a', v: [1, 0, 0] }, { id: 'b', v: [0.9, 0.44, 0] }], chat);
  assert.equal(same.ideas_to_chat, 0);
  assert.equal(same.nearest.a, 0);
  const far = N.compareWithChat([{ id: 'a', v: [0, 0, 1] }, { id: 'b', v: [0, 1, 0] }], chat);
  assert.ok(far.ideas_to_chat > far.chat_to_chat, 'far ideas are further from the chat than chat answers are from each other');
  assert.ok(far.spread_ideas > far.spread_chat, 'and more varied');
  assert.equal(N.compareWithChat([], chat), null);
  assert.equal(N.compareWithChat([{ id: 'a', v: [1, 0, 0] }], [[1, 0, 0]]).chat_to_chat, null);
});
