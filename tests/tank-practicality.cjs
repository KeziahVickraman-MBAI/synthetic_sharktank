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
 assert.match(html,/#737982/);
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
