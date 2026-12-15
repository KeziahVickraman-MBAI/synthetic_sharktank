/* eslint-disable @typescript-eslint/no-require-imports -- loads the app's TypeScript through the same transpile hook as the tests. */
// Measures the example run against the product shelf, with the real embedding model.
//
//   npm run backend            (in another terminal: the bge-small embedding service)
//   node scripts/measure-shelf.cjs [--json out.json] [--fixture src/lib/tank/demo/shelfMeasured.ts]
//
// Prints both axes for every idea on the example run's Ideas board:
//   across  the app's existing novelty index (distance from "What any AI suggests"), recomputed here
//           with the same computeNovelty the app uses, over the same 16 ideas the board shows
//   up      the shelf index (distance from the nearest real product, src/lib/tank/shelf.ts)
// plus the nearest product and the per-field match for each idea.
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const { EXAMPLE_BY_INDUSTRY } = require('../src/lib/tank/demo/example.ts');
const { BASELINE_FIELDS, PLATFORM_FIELDS } = require('../src/lib/tank/demo/shelfFields.ts');
const { SHELF, SHELF_INDUSTRIES } = require('../config/tank/shelf.ts');
const { computeNovelty } = require('../src/lib/tank/novelty.ts');
const { computeShelf, shelfReference, shelfTexts, fieldText, fieldDistances, combined } = require('../src/lib/tank/shelf.ts');
const { ideaText, SHELF_FIELDS } = require('../src/lib/tank/types.ts');

const BACKEND = (process.env.TANK_BACKEND_URL || 'http://127.0.0.1:8787').replace(/\/+$/, '');

async function embed(texts) {
  const out = [];
  let engine = null;
  for (let i = 0; i < texts.length; i += 64) {
    const res = await fetch(`${BACKEND}/embed`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ texts: texts.slice(i, i + 64) }) });
    if (!res.ok) throw new Error(`embed failed: ${res.status} ${await res.text()}`);
    const j = await res.json();
    out.push(...j.vectors);
    engine = j.engine;
  }
  return { engine, vectors: out };
}

(async () => {
  // The example run's Ideas board: for each of the four industries, one obvious answer and three ideas.
  const board = [];
  for (const [industry, { ideas, obvious }] of Object.entries(EXAMPLE_BY_INDUSTRY)) {
    board.push({ id: `obvious:${industry}`, name: obvious.name, set: 'baseline', op: 'generate', provider: 'claude', industry, content: obvious, fields: BASELINE_FIELDS[obvious.name] });
    ideas.forEach((idea, k) => board.push({ id: idea.name, name: idea.name, set: 'platform', op: 'generate', provider: ['claude', 'glm', 'kimi'][k], industry, content: idea, fields: PLATFORM_FIELDS[idea.name] }));
  }
  for (const b of board) if (!b.fields) throw new Error(`no shelf fields for ${b.name}`);

  // Axis 1: the app's novelty index, recomputed the app's way.
  const nv = await embed(board.map((b) => ideaText(b.content)));
  const novelty = computeNovelty(board, Object.fromEntries(board.map((b, k) => [b.id, nv.vectors[k]])), nv.engine);

  // Axis 2: the shelf.
  const texts = shelfTexts(SHELF, board);
  const sv = await embed(texts);
  const byText = new Map(texts.map((t, k) => [t, sv.vectors[k]]));
  const vec = (t) => {
    const v = byText.get(fieldText(t));
    if (!v) throw new Error(`no vector for "${t}"`);
    return v;
  };
  const shelf = computeShelf(board, SHELF, new Set(SHELF_INDUSTRIES), vec, sv.engine);
  const ref = shelfReference(SHELF, vec);
  const name = (id) => SHELF.find((p) => p.id === id)?.name ?? id;

  console.log(`engine ${sv.engine}; ${SHELF.length} shelf products; reference R = ${shelf.reference}`);
  console.log('field references:', shelf.field_reference);
  console.log('\nshelf product -> nearest rival (another maker):');
  for (const p of ref.pairs) console.log(`  ${name(p.a).padEnd(34)} -> ${name(p.b).padEnd(34)} ${p.dist.toFixed(4)}`);
  console.log('\nidea'.padEnd(34), 'set'.padEnd(9), 'novelty', 'shelf', 'dist  ', 'nearest product');
  const rows = board.map((b) => {
    const p = shelf.points[b.id];
    const n = novelty.points[b.id];
    const top3 = SHELF.map((q) => ({ id: q.id, name: q.name, dist: Math.round(combined(fieldDistances(b.fields, q.fields, vec)) * 1e4) / 1e4 })).sort((x, y) => x.dist - y.dist).slice(0, 3);
    return { idea: b.name, industry: b.industry, set: b.set, novelty: Math.round(n.index), shelf: p.index, dist: p.dist, nearest: p.nearest, nearest_name: name(p.nearest), top3, fields: p.fields };
  });
  for (const r of rows) console.log(r.idea.padEnd(33), r.set.padEnd(9), String(r.novelty).padStart(7), String(r.shelf).padStart(5), r.dist.toFixed(4), r.nearest_name);
  console.log('\nthree nearest products:');
  for (const r of rows) console.log(`  ${r.idea.padEnd(28)} ${r.top3.map((t) => `${t.name} ${t.dist.toFixed(3)}`).join(' | ')}`);
  console.log('\nper-field match against the nearest product:');
  for (const r of rows) console.log(`  ${r.idea.padEnd(28)} ${SHELF_FIELDS.map((f) => `${f}=${r.fields[f].match}(${r.fields[f].dist.toFixed(3)})`).join('  ')}`);

  const out = process.argv.indexOf('--json');
  if (out > -1) {
    fs.writeFileSync(process.argv[out + 1], JSON.stringify({ engine: sv.engine, measured_at: new Date().toISOString(), reference: shelf.reference, field_reference: shelf.field_reference, rival_pairs: ref.pairs.map((p) => ({ ...p, a_name: name(p.a), b_name: name(p.b) })), ideas: rows }, null, 2) + '\n');
    console.log(`\nwrote ${process.argv[out + 1]}`);
  }
  // The sample run's copy of these numbers, used when the embedding engine is not running.
  const fx = process.argv.indexOf('--fixture');
  if (fx > -1) {
    const day = new Date().toLocaleDateString('en-CA'); // local date, YYYY-MM-DD
    const byName = Object.fromEntries(rows.map((r) => [r.idea, { nearest: r.nearest, dist: r.dist, index: r.shelf, fields: r.fields, runners_up: r.top3.slice(1).map((t) => ({ id: t.id, dist: t.dist })) }]));
    const body = [
      '// GENERATED by scripts/measure-shelf.cjs --fixture. Do not edit by hand: re-run the script.',
      '// The example run measured against the product shelf with the real embedding model. A sample',
      '// session uses these numbers when the embedding engine is not running, and says so with the date.',
      "import type { ShelfField, ShelfPoint } from '../types';",
      '',
      `export const SAMPLE_SHELF_ENGINE = ${JSON.stringify(sv.engine)};`,
      `export const SAMPLE_SHELF_MEASURED_ON = ${JSON.stringify(day)};`,
      `export const SAMPLE_SHELF_REFERENCE = ${shelf.reference};`,
      `export const SAMPLE_SHELF_FIELD_REFERENCE: Record<ShelfField, number> = ${JSON.stringify(shelf.field_reference)};`,
      `export const SAMPLE_SHELF_POINTS: Record<string, Pick<ShelfPoint, 'nearest' | 'dist' | 'index' | 'fields' | 'runners_up'>> = ${JSON.stringify(byName, null, 2)};`,
      '',
    ].join('\n');
    fs.writeFileSync(process.argv[fx + 1], body);
    console.log(`wrote ${process.argv[fx + 1]}`);
  }
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
