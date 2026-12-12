/* eslint-disable @typescript-eslint/no-require-imports -- Render the server documentation with the repository's TypeScript test harness. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const root = path.resolve(__dirname, '..');
const originalLoad = Module._load;
Module._load = function (name, parent, isMain) {
  if (name === 'server-only') return {};
  return originalLoad.call(this, name.startsWith('@/') ? path.join(root, 'src', name.slice(2)) : name, parent, isMain);
};
for (const extension of ['.ts', '.tsx']) {
  require.extensions[extension] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText, filename);
}
const ResourceGuide = require('../src/components/tank/ResourceGuide.tsx').default;
const ResourceReport = require('../src/components/tank/ResourceReport.tsx').default;
const { SHELF } = require('../config/tank/shelf.ts');
const graph = require('../config/tank/shark-graph.json');
const book = require('../config/tank/shark-cases.json');
const html = renderToStaticMarkup(React.createElement(ResourceReport));
const escaped = (value) => value.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

test('resource guide links every recorded product, persona and case source', () => {
  const urls = new Set([
    ...SHELF.flatMap((p) => p.sources.map((s) => s.url)),
    ...graph.nodes.flatMap((n) => [n.source, n.also_source]),
    ...book.cases.flatMap((c) => [c.source, c.also_source]),
  ].filter(Boolean));
  for (const url of urls) assert.ok(html.includes(`href="${escaped(url)}"`), `Missing recorded source: ${url}`);
});

test('resource guide renders readable report sections and unique destinations for contextual links', () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(ids.length, new Set(ids).size, 'duplicate IDs make reference navigation ambiguous');
  for (const id of ['journey', 'screen-1', 'screen-2', 'screen-3', 'screen-4', 'screen-5', 'screen-6', 'resource-models', 'resource-limits', 'resource-personas', 'resource-products', 'resource-sources']) assert.ok(ids.includes(id), `missing #${id}`);
  for (let n = 1; n <= 12; n++) assert.ok(ids.includes(`fig-${n}`), `missing Figure ${n}`);
  // Every "Question → figure" link points at a figure that exists.
  for (const m of html.matchAll(/href="#(fig-\d+)"/g)) assert.ok(ids.includes(m[1]), `dangling link #${m[1]}`);
  assert.match(html, /does not train or fine-tune/);
});

 test('app footer opens the standalone report without embedding its content', () => {
  const footer = renderToStaticMarkup(React.createElement(ResourceGuide));
  assert.match(footer, /href="\/resources" target="_blank"/);
  assert.doesNotMatch(footer, /cosine distance|<table|<details/);
 });

test('resource guide lists every product fed to the idea generator, with its video and platform links', () => {
  const { REFERENCE_GROUPS, REFERENCE_SOURCES } = require('../config/tank/referenceProducts.ts');
  assert.ok(html.includes('id="resource-products"'));
  for (const s of REFERENCE_SOURCES) if (s.url) assert.ok(html.includes(`href="${escaped(s.url)}"`), `Missing source link: ${s.url}`);
  assert.ok(REFERENCE_SOURCES.some((s) => s.kind === 'YouTube video' && s.url?.startsWith('https://www.youtube.com/watch?v=')));
  for (const p of REFERENCE_GROUPS.flatMap((g) => g.products)) assert.ok(html.includes(escaped(p.name).replaceAll("'", '&#x27;')), `Missing product: ${p.name}`);
  assert.equal(REFERENCE_GROUPS.flatMap((g) => g.products).filter((p) => p.in_prompt).length, 10, 'the ideas prompt opens with ten worked examples');
});
