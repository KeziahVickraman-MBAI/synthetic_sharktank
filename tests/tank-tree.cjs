/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// The Idea Tree as pure data: structure, layout, pruning, the outline and the JSON export.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const { layoutTree, treeGraph, closedIdeas, prunedBelow, treeStats, treeOutline, buildTreeExport, DEFAULT_LAYOUT } = require('../src/lib/tank/treeLayout.ts');
const { fixtureSession } = require('../src/lib/tank/demo/fixture.ts');

const O = DEFAULT_LAYOUT;
const at = (n) => `2026-01-01T00:${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}.000Z`;
const mk = (id, parents = [], n = 0) => ({ id, parents, created_at: at(n) });

// A small seeded generator, so the "random" trees are the same on every run.
function rng(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
function randomTree(n, seed, mergeRate = 0.15) {
  const r = rng(seed); const items = [];
  for (let i = 0; i < n; i++) {
    if (i < Math.min(3, n)) { items.push(mk(`n${i}`, [], i)); continue; }
    const a = items[Math.floor(r() * items.length)].id;
    const b = items[Math.floor(r() * items.length)].id;
    items.push(mk(`n${i}`, r() < mergeRate && a !== b ? [a, b] : [a], i));
  }
  return items;
}
function chain(depth, prefix = 'c') { return Array.from({ length: depth }, (_, i) => mk(`${prefix}${i}`, i ? [`${prefix}${i - 1}`] : [], i)); }

function checkLayout(items, label) {
  const L = layoutTree(items);
  assert.equal(L.nodes.length, new Set(items.map((i) => i.id)).size, `${label}: one node per idea`);
  const maxY = Math.max(...L.nodes.map((n) => n.y));
  for (const n of L.nodes) {
    assert.ok(Number.isFinite(n.x) && Number.isFinite(n.y), `${label}: finite position`);
    assert.ok(n.x >= 0 && n.x + O.nodeW <= L.width + 0.2 && n.y >= 0 && n.y + O.nodeH <= L.height, `${label}: ${n.id} inside the canvas`);
    if (n.root) assert.equal(n.y, maxY, `${label}: root ${n.id} on the bottom row`);
    for (const p of n.parents) assert.ok(n.y + O.nodeH < L.byId[p].y, `${label}: ${n.id} above its parent ${p}`);
  }
  for (let i = 0; i < L.nodes.length; i++) for (let j = i + 1; j < L.nodes.length; j++) {
    const a = L.nodes[i], b = L.nodes[j];
    if (a.y === b.y) assert.ok(Math.abs(a.x - b.x) >= O.nodeW + O.gapX - 0.3, `${label}: ${a.id} and ${b.id} overlap or crowd (${a.x}, ${b.x})`);
  }
  return L;
}
// Sample a path made of M and C commands.
function samplePath(d) {
  const nums = d.match(/-?\d+(\.\d+)?/g).map(Number); const pts = []; let [x, y] = nums; let k = 2;
  while (k + 5 < nums.length + 0 && k + 6 <= nums.length) {
    const [x1, y1, x2, y2, x3, y3] = nums.slice(k, k + 6);
    for (let t = 0; t <= 1.0001; t += 0.05) { const u = 1 - t; pts.push([u*u*u*x + 3*u*u*t*x1 + 3*u*t*t*x2 + t*t*t*x3, u*u*u*y + 3*u*u*t*y1 + 3*u*t*t*y2 + t*t*t*y3]); }
    x = x3; y = y3; k += 6;
  }
  return pts;
}

test('no overlap, roots on the bottom, children above parents: 1, 3, 7, 30 and 60 ideas', () => {
  for (const n of [1, 3, 7, 30, 60]) for (const seed of [1, 2, 3, 4, 5]) checkLayout(randomTree(n, seed * 97 + n), `${n} ideas, seed ${seed}`);
  for (const seed of [11, 12, 13]) checkLayout(randomTree(60, seed, 0.4), `60 ideas, many merges, seed ${seed}`);
});

test('a chain 8 deep stands straight; side branches and a long merge still do not overlap', () => {
  const L = checkLayout(chain(8), 'chain');
  assert.equal(L.rows, 8);
  assert.equal(new Set(L.nodes.map((n) => n.cx)).size, 1);
  const bushy = [...chain(8), ...chain(8, 'd').map((i, k) => (k === 0 ? { ...i, created_at: at(20) } : { ...i, created_at: at(20 + k) })), mk('side1', ['c2'], 40), mk('side2', ['c2'], 41), mk('side3', ['d5'], 42), mk('far', ['c0', 'd7'], 50)];
  const B = checkLayout(bushy, 'two chains with a long merge');
  assert.equal(B.byId.far.depth, 8);
  assert.ok(B.edges.find((e) => e.id === 'c0>far').long);
});

test('branch lines are curves from the top of the parent to the foot of the child and never cross another idea', () => {
  for (const items of [randomTree(30, 7, 0.3), randomTree(60, 8, 0.3), [...chain(8), mk('x', ['c1'], 30), mk('y', ['c3'], 31), mk('m', ['c0', 'c7'], 40)]]) {
    const L = layoutTree(items);
    assert.equal(L.edges.length, L.nodes.reduce((t, n) => t + n.parents.length, 0));
    for (const e of L.edges) {
      assert.match(e.d, /^M[\d. -]+C/, 'a cubic curve, not a straight line');
      assert.equal(e.y0, L.byId[e.from].y);
      assert.equal(e.y1, L.byId[e.to].y + O.nodeH);
      for (const [x, y] of samplePath(e.d)) for (const n of L.nodes) {
        const inside = x > n.x + 0.5 && x < n.x + O.nodeW - 0.5 && y > n.y + 0.5 && y < n.y + O.nodeH - 0.5;
        assert.ok(!inside, `branch ${e.id} runs through ${n.id}`);
      }
    }
  }
});

test('siblings run left to right, oldest first', () => {
  const L = layoutTree([mk('r', [], 0), mk('late', ['r'], 30), mk('early', ['r'], 10), mk('mid', ['r'], 20)]);
  assert.ok(L.byId.early.x < L.byId.mid.x && L.byId.mid.x < L.byId.late.x);
  assert.equal(L.byId.r.cx, L.byId.mid.cx, 'the parent stands under the middle of its branches');
  // Same timestamp: the given order decides.
  const T = layoutTree([mk('r'), mk('a', ['r']), mk('b', ['r']), mk('c', ['r'])]);
  assert.ok(T.byId.a.x < T.byId.b.x && T.byId.b.x < T.byId.c.x);
});

test('a merged idea sits above and between its two parents', () => {
  const L = layoutTree([mk('a', [], 0), mk('b', [], 1), mk('m', ['a', 'b'], 2)]);
  assert.ok(L.byId.m.y < L.byId.a.y && L.byId.m.y < L.byId.b.y);
  assert.ok(Math.abs(L.byId.m.cx - (L.byId.a.cx + L.byId.b.cx) / 2) < 0.2, 'centred between two neighbouring parents');
  // Parents on different rows, with other branches around: still above both and not outside them.
  for (const seed of [21, 22, 23, 24, 25, 26]) {
    const items = randomTree(24, seed, 0.25); const M = checkLayout(items, `merge seed ${seed}`);
    for (const n of M.nodes) if (n.parents.length === 2) {
      const [p, q] = n.parents.map((id) => M.byId[id]);
      assert.ok(n.y < Math.min(p.y, q.y));
      if (p.depth === q.depth) assert.ok(n.cx >= Math.min(p.cx, q.cx) - 0.2 && n.cx <= Math.max(p.cx, q.cx) + 0.2, `${n.id} between ${p.id} and ${q.id}`);
    }
  }
});

test('the layout is deterministic and does not depend on the order of the input', () => {
  const items = randomTree(40, 99, 0.2);
  assert.deepEqual(layoutTree(items), layoutTree(items.map((i) => ({ ...i, parents: [...i.parents] }))));
  const shuffled = [...items].reverse();
  const A = layoutTree(items), B = layoutTree(shuffled);
  for (const n of A.nodes) assert.deepEqual([B.byId[n.id].x, B.byId[n.id].y], [n.x, n.y]);
});

test('pruning never moves anything, and a placeholder for a growing branch marks the spot the real idea takes', () => {
  const items = randomTree(20, 5).map((i, k) => ({ ...i, pruned: false, driver: 'model', shortlisted: false, k }));
  const pruned = items.map((i) => ({ ...i, pruned: i.k % 3 === 0 }));
  assert.deepEqual(layoutTree(items).nodes.map((n) => [n.x, n.y]), layoutTree(pruned).nodes.map((n) => [n.x, n.y]));
  const ghost = layoutTree([...items, { id: 'growing', parents: ['n4'], created_at: '9999' }]);
  const real = layoutTree([...items, mk('new', ['n4'], 500)]);
  assert.deepEqual([ghost.byId.growing.x, ghost.byId.growing.y], [real.byId.new.x, real.byId.new.y]);
});

test('ideas whose parents are not planted are roots; damaged data cannot hang the layout', () => {
  const L = layoutTree([mk('a', ['not-planted'], 0), mk('b', ['a'], 1)]);
  assert.ok(L.byId.a.root && !L.byId.b.root);
  const loop = checkLayout([mk('x', ['y'], 0), mk('y', ['x'], 1), mk('z', ['z', 'x', 'x'], 2)], 'loop');
  assert.equal(loop.nodes.length, 3);
  assert.equal(layoutTree([]).nodes.length, 0);
});

test('a pruned idea closes its branch; a merge stays open while one parent is open', () => {
  const f = (id, parents, pruned = false, n = 0) => ({ ...mk(id, parents, n), pruned });
  const ideas = [f('a', []), f('b', []), f('a1', ['a'], true, 1), f('a2', ['a1'], false, 2), f('m', ['a2', 'b'], false, 3), f('m2', ['a1', 'a2'], false, 4)];
  assert.deepEqual([...closedIdeas(ideas)].sort(), ['a1', 'a2', 'm2']);
  assert.deepEqual(prunedBelow(ideas, 'm2'), ['a1']);
  assert.deepEqual(prunedBelow(ideas, 'b'), []);
});

test('the fixture tree: structure, stats and outline', () => {
  const s = fixtureSession('tank_test');
  const planted = s.ideas.filter((i) => i.planted);
  const name = (id) => s.ideas.find((i) => i.id === id).name;
  const g = treeGraph(planted);
  assert.deepEqual(g.roots.map(name), ['Kettle Keel', 'Pipe Thread Clip', 'Day Signal Post']);
  const L = checkLayout(planted, 'fixture');
  assert.equal(L.rows, 2);
  const signal = planted.find((i) => i.name === 'Kettle Signal');
  const [p, q] = signal.parents.map((id) => L.byId[id]);
  assert.ok(L.byId[signal.id].cx > Math.min(p.cx, q.cx) && L.byId[signal.id].cx < Math.max(p.cx, q.cx));
  const st = treeStats(planted);
  assert.deepEqual([st.total, st.seeds, st.grown, st.merges, st.shortlisted], [7, 3, 4, 1, 3]);
  assert.deepEqual(st.byDriver, { human: 2, model: 4, rulebreak: 1 });
  const outline = treeOutline(planted);
  assert.equal(outline.length, 3);
  const all = []; const walk = (items) => items.forEach((it) => { all.push(it.id); walk(it.children); }); walk(outline);
  assert.equal(all.length, 7); assert.equal(new Set(all).size, 7);
});

test('the JSON export carries the brief, every planted idea with its novelty point, and one edge per branch line', () => {
  const s = fixtureSession('tank_test');
  const out = buildTreeExport(s, '2026-12-08T00:00:00.000Z');
  assert.deepEqual(Object.keys(out), ['exported_at', 'session_id', 'brief', 'nodes', 'edges']);
  assert.equal(out.exported_at, '2026-12-08T00:00:00.000Z');
  assert.equal(out.session_id, 'tank_test');
  assert.equal(out.brief.challenge, s.brief.challenge);
  assert.equal(out.brief.provocation.id, s.brief.provocation.id);
  assert.equal(out.brief.persona.id, s.brief.persona.id);
  assert.equal(out.nodes.length, 7);
  assert.equal(out.edges.length, 5);
  const twin = out.nodes.find((n) => n.name === 'Twin Keel Coasters');
  for (const k of ['pitch', 'description', 'materials', 'dimensions', 'form', 'analogy', 'planted', 'seed', 'pruned', 'shortlisted', 'driver', 'op', 'provider', 'model', 'instruction', 'card', 'change', 'novelty']) assert.ok(k in twin, `node has ${k}`);
  assert.deepEqual([twin.driver, twin.op, twin.provider, twin.novelty.index], ['human', 'iterate', 'claude', 79]);
  const gimbal = out.nodes.find((n) => n.name === 'Dusk Ping Coaster');
  assert.equal(gimbal.card.title, 'Use it somewhere absurd');
  const merged = out.nodes.find((n) => n.op === 'merge');
  assert.deepEqual(out.edges.filter((e) => e.to === merged.id).map((e) => e.driver), ['human', 'human']);
  for (const e of out.edges) assert.ok(out.nodes.some((n) => n.id === e.from) && out.nodes.some((n) => n.id === e.to));
  assert.ok(!('model3d' in twin));
  const bare = buildTreeExport({ ...s, brief: null, novelty: null }, 'x');
  assert.deepEqual(bare.brief, { challenge: null, provocation: null, persona: null });
  assert.equal(bare.nodes[0].novelty, null);
  assert.doesNotThrow(() => JSON.parse(JSON.stringify(out)));
});
