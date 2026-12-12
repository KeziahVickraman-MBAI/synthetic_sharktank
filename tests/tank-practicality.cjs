/* eslint-disable @typescript-eslint/no-require-imports -- Local TypeScript test harness. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const Module = require('node:module');
const resolve = Module._resolveFilename;
Module._resolveFilename = function(name, ...args) { return resolve.call(this, name.startsWith('@/') ? path.join(__dirname, '../src', name.slice(2)) : name, ...args); };
for (const ext of ['.ts', '.tsx']) require.extensions[ext] = (m,f) => m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,f);
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { fixtureSession } = require('../src/lib/tank/demo/fixture.ts');
const { matrixRows, matrixMovement, moonshots, quadrant, practicalityKey, estimateFor, samplePracticality } = require('../src/lib/tank/practicality.ts');
const { isHeld, applyRemoveIndustry, shownIndustries } = require('../src/lib/tank/ideaBoard.ts');
const { normalizeLegacySession } = require('../src/lib/tank/types.ts');
const Matrix = require('../src/components/tank/ideas/PracticalityMatrix.tsx').default;
function sample() { const s=fixtureSession('matrix-test'); for(const i of s.ideas) i.practicality={...samplePracticality(i),input:practicalityKey(s,i),model:'sample',sample:true,at:s.created_at};return s; }
test('matrix renders without any product data and includes accessible positions',()=>{
 const s=sample();delete s.shelf;
 const html=renderToStaticMarkup(React.createElement(Matrix,{session:s}));
 assert.match(html,/role="img"/); assert.match(html,/<ul/);assert.match(html,/All ideas and positions/);
 for(const label of ['Build this','Safe bet','Skip','Moonshot: worth showcasing'])assert.ok(html.includes(label));
 for(const idea of s.ideas)assert.ok(html.includes(idea.name));
 assert.match(html,/data-kind="plain"/); assert.doesNotMatch(html,/#737982/); // plain AI answers are purple diamonds, not grey
});
test('Shark position averages viability and feasibility and records vertical movement',()=>{
 const s=sample();const row=matrixRows(s).find(r=>r.shark!==null);const rank=s.panel.ranking.find(r=>r.idea_id===row.idea.id);
 assert.equal(row.shark,Math.round((rank.lens.viability+rank.lens.feasibility)*5));
 assert.equal(matrixMovement(s).find(r=>r.idea_id===row.idea.id).delta,row.shark-row.estimate.score);
 const html=renderToStaticMarkup(React.createElement(Matrix,{session:s}));assert.match(html,/marker-end=/);assert.match(html,/Shark score/);
});
test('a changed brief invalidates an estimate instead of presenting an old score',()=>{const s=sample();s.brief.budget='S$20';assert.equal(estimateFor(s,s.ideas[0]),null);});
test('unkept moonshots survive industry removal and remain in showcase after Shark improvement',()=>{
 const s=sample();const i=s.ideas.find(i=>i.name==='Switchyard');i.shortlisted=false;i.industry='family';s.industries=['family','voice'];s.custom_industries=[{id:'family',name:'Family',description:'Family',keywords:[]},{id:'voice',name:'Voice',description:'Voice',keywords:[]}];
 assert.ok(moonshots(s).some(r=>r.idea.id===i.id));assert.ok(isHeld(s,i));applyRemoveIndustry(s,{industry:'family'});assert.ok(s.ideas.includes(i));assert.ok(shownIndustries(s).some(d=>d.id==='family'));
});
test('quadrant boundaries and missing estimates are explicit',()=>{assert.equal(quadrant(50,50),'Build this');assert.equal(quadrant(50,49),'Moonshot: worth showcasing');assert.equal(quadrant(49,50),'Safe bet');assert.equal(quadrant(49,49),'Skip');const s=sample();s.panel=null;delete s.ideas[0].practicality;assert.equal(matrixRows(s)[0].practicality,null);});
test('legacy shelf scoring is stripped when sessions load',()=>{const s=sample();s.shelf={score:99};s.ideas[0].shelf_fields={};s.ideas[0].shelf_hash='old';normalizeLegacySession(s);assert.ok(!('shelf' in s));assert.ok(!('shelf_fields' in s.ideas[0]));assert.ok(!('shelf_hash' in s.ideas[0]));});
test('custom industries are saved before generation without creating ideas',()=>{
 const { applyAction }=require('../src/lib/tank/actions.ts');const s=sample();s.ideas=[];s.runs=[];
 applyAction(s,{action:'generation_settings',industries:[{name:'Assistive devices',description:'Simple home hardware'}]});
 assert.deepEqual(s.generation_industries,[{name:'Assistive devices',description:'Simple home hardware'}]);assert.equal(s.ideas.length,0);
 s.ideas=[{id:'new'}];assert.throws(()=>applyAction(s,{action:'generation_settings',industries:[]}),/another exploration/);
});
test('Markdown report includes unkept moonshots, movement and sourced product notes',()=>{
 const { reportMarkdown }=require('../src/lib/tank/exports.ts');const s=sample();const report=reportMarkdown(s,'2026-12-12');
 assert.match(report,/## Worth showcasing/);assert.match(report,/## Product references/);assert.match(report,/Estimate to Shark score/);
 for(const r of moonshots(s)) assert.ok(report.includes(r.idea.name));
});

// ---------- the direct AI chat answers on the same matrix ----------
const { SAMPLE_ANSWERS, baselineKey } = require('../src/lib/tank/ask.ts');
const { chatPoints, chatVersusIdeas, askNeeding, askPracticalityKey, sampleAskPracticality } = require('../src/lib/tank/practicality.ts');
function withChat(model = 'claude', xs = [20, 25, 30, 35]) {
  const s = sample();
  const ideas = SAMPLE_ANSWERS.slice(0, xs.length).map(({ name, pitch, description, form }, k) => ({ name, pitch, description, form, x: xs[k] }));
  s.ask = [{ id: 'r1', at: s.created_at, model, served_model: 'demo', question: 'q', demo: true, baseline_key: baselineKey(s), engine: 'sample', note: null, ideas }];
  return s;
}
test('chat answers need an estimate until they get one for the brief as it is now', () => {
  const s = withChat();
  assert.equal(askNeeding(s).length, 4);
  assert.equal(askNeeding(s)[0].id, 'ask:r1:0');
  for (const a of s.ask[0].ideas) a.practicality = { ...sampleAskPracticality(a), input: askPracticalityKey(s, a), model: 'sample', sample: true, at: s.created_at };
  assert.equal(askNeeding(s).length, 0);
  assert.ok(chatPoints(s).every((c) => c.practicality !== null));
  s.brief.budget = 'S$20';
  assert.equal(askNeeding(s).length, 4, 'a changed brief makes the estimates stale');
});
test('a chat run measured against an older yardstick is not drawn', () => {
  const s = withChat();
  s.ask[0].baseline_key = 'old';
  assert.equal(chatPoints(s).length, 0);
  assert.equal(chatVersusIdeas(s).chat, null);
});
test('the matrix draws chat answers as purple diamonds and compares mean novelty per model', () => {
  const s = withChat('gpt');
  for (const a of s.ask[0].ideas) a.practicality = { ...sampleAskPracticality(a), input: askPracticalityKey(s, a), model: 'sample', sample: true, at: s.created_at };
  const v = chatVersusIdeas(s);
  assert.equal(v.chat, 28);
  assert.deepEqual(v.by_model.map((m) => m.model), ['gpt']);
  const html = renderToStaticMarkup(React.createElement(Matrix, { session: s }));
  assert.match(html, /#7c3aed/);
  assert.match(html, /GPT chat<span class="dt-num"> \(sample\)<\/span>, mean novelty/);
  assert.match(html, /Direct AI chat answers/);
  for (const a of s.ask[0].ideas) assert.ok(html.includes(a.name));
});
test('without a chat run the matrix invites one instead of claiming a gap', () => {
  const s = sample();
  s.ask = [];
  const html = renderToStaticMarkup(React.createElement(Matrix, { session: s }));
  assert.match(html, /Ask Claude or GPT the same question/);
  assert.doesNotMatch(html, /points further/);
});
test('"See where this places on the map" picks out that run: larger, pulsing and named', () => {
  const s = withChat('claude');
  for (const a of s.ask[0].ideas) a.practicality = { ...sampleAskPracticality(a), input: askPracticalityKey(s, a), model: 'sample', sample: true, at: s.created_at };
  const plain = renderToStaticMarkup(React.createElement(Matrix, { session: s }));
  assert.doesNotMatch(plain, /data-highlight="chat"/);
  const lit = renderToStaticMarkup(React.createElement(Matrix, { session: s, highlightRun: 'r1' }));
  assert.equal((lit.match(/data-highlight="chat"/g) || []).length, 4);
  assert.match(lit, /animate-ping/);
  assert.ok(lit.includes('>Family Voice Recorder</text>'), 'the answer is named on the chart');
});
test('answers still waiting for a practicality estimate are announced, not silently missing', () => {
  const s = withChat('claude');
  const html = renderToStaticMarkup(React.createElement(Matrix, { session: s, highlightRun: 'r1' }));
  assert.match(html, /Placing 4 direct AI chat answers on the chart/);
});
test('the ideas you kept are picked out on the chart (pulsing and named); the others are not', () => {
  const s = sample();
  const kept = matrixRows(s).filter((r) => r.idea.shortlisted && r.idea.set !== 'baseline' && r.novelty !== null && r.practicality !== null);
  assert.ok(kept.length > 0, 'the fixture keeps at least one placed idea');
  const html = renderToStaticMarkup(React.createElement(Matrix, { session: s }));
  assert.equal((html.match(/data-highlight="kept"/g) || []).length, kept.length);
  for (const r of kept) assert.ok(html.includes(`>${r.idea.name.length > 24 ? r.idea.name.slice(0, 23) + '…' : r.idea.name}</text>`));
  for (const i of s.ideas) i.shortlisted = false;
  assert.doesNotMatch(renderToStaticMarkup(React.createElement(Matrix, { session: s })), /data-highlight="kept"/);
});
test('name labels on the chart do not run into each other', () => {
  const { placeLabels } = require('../src/components/tank/ideas/PracticalityMatrix.tsx');
  // The screenshot case: two picked-out answers close together on the same line.
  const placed = placeLabels([
    { key: 'a', cx: 214, cy: 112, text: 'Family Voice Recorder', color: '#000' },
    { key: 'b', cx: 289, cy: 119, text: 'AI Reminder Speaker', color: '#000' },
    { key: 'c', cx: 660, cy: 200, text: 'Right Edge Idea', color: '#000' },
  ]);
  const box = (p) => { const w = p.text.length * 6.9 + 4; return { x0: p.anchor === 'start' ? p.lx : p.lx - w, x1: p.anchor === 'start' ? p.lx + w : p.lx, y0: p.ly - 12, y1: p.ly + 4 }; };
  const [a, b, c] = placed.map(box);
  assert.ok(!(a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0), 'the two labels overlap');
  assert.equal(placed[2].anchor, 'end', 'a point near the right edge is labelled to its left');
  assert.ok(c.x1 <= 716);
});
test('on the Ideas page every placed point is a keyboard-reachable button; elsewhere the chart stays a picture', () => {
  const s = withChat('claude');
  for (const a of s.ask[0].ideas) a.practicality = { ...sampleAskPracticality(a), input: askPracticalityKey(s, a), model: 'sample', sample: true, at: s.created_at };
  const placed = matrixRows(s).filter((r) => r.novelty !== null && r.practicality !== null).length;
  const html = renderToStaticMarkup(React.createElement(Matrix, { session: s, onSelect: () => {}, onKeep: () => {} }));
  assert.equal((html.match(/data-hit="idea"/g) || []).length, placed);
  assert.equal((html.match(/data-hit="chat"/g) || []).length, 4);
  assert.match(html, /tabindex="0" role="button"/);
  assert.match(html, /click it to keep it or open it/);
  const still = renderToStaticMarkup(React.createElement(Matrix, { session: s }));
  assert.doesNotMatch(still, /data-hit=/);
  assert.match(still, /role="img"/);
});
