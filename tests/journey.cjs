/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { currentStep } = require('../src/lib/flow.ts');
const { productBriefHTML } = require('../src/lib/exporter.ts');
const base = { kind: 'flow', answers_confirmed: true, problem: { confirmed: true }, ideas_reviewed: true, gate2_confirmed: false, panel_reviewed: false, gate3: null };
test('reviewed pitches remain in the same Develop screen', () => assert.equal(currentStep(base), 'ideas'));
test('an existing reviewed panel stays beside the choice', () => assert.equal(currentStep({...base, gate2_confirmed:true, panel_reviewed:true}), 'panel'));
test('confirmed decision reaches the finish even with legacy review flags', () => assert.equal(currentStep({...base, gate2_confirmed:true, gate3:{chosen_id:'b'}}), 'final'));
test('score-only participants retain entry then combined panel', () => {
 assert.equal(currentStep({...base,kind:'score'}),'entry');
 assert.equal(currentStep({...base,kind:'score',gate2_confirmed:true,panel_reviewed:true}),'panel');
});
test('brief exports the chosen override, escapes untrusted text and includes validation questions', () => {
 const html = productBriefHTML({ideas:[{id:'a',name:'Panel pick'},{id:'b',name:'<script>alert(1)</script>',pitch:'A & B',target_customer:'Parents',problem_solved:'Lost items',differentiation:'Simple',price_point:'$20'}],gate3:{chosen_id:'b',decision:'override',reason:'Better fit'},panel:{recommendation:{idea_id:'a',rationale:'Panel rationale'},evaluations:[{idea_id:'b',question:'Will customers pay?'}]},outputs_by:[]});
 assert.ok(html.includes('Parents') && html.includes('Will customers pay?') && html.includes('Better fit'));
 assert.ok(html.includes('&lt;script&gt;') && html.includes('A &amp; B'));
 assert.ok(!html.includes('<script>'));
});
test('full journey advances only after each actual decision', () => {
 const s = {...base, answers_confirmed:false, problem:{confirmed:false}, ideas_reviewed:false};
 assert.equal(currentStep(s),'questions');
 s.answers_confirmed=true; assert.equal(currentStep(s),'gate1');
 s.problem.confirmed=true; assert.equal(currentStep(s),'ideas');
 s.gate2_confirmed=true; assert.equal(currentStep(s),'panel');
 s.panel_reviewed=true; assert.equal(currentStep(s),'panel');
 s.gate3={chosen_id:'a'}; assert.equal(currentStep(s),'final');
});
test('an unfinished session cannot export a misleading brief', () => {
 assert.throws(() => productBriefHTML({ideas:[],gate3:null,panel:null}), /Choose a product/);
});
test('accepted brief includes rationale, fallback validation guidance and operator debrief', () => {
 const html=productBriefHTML({ideas:[{id:'a',name:'Chosen',pitch:'Useful'}],gate3:{chosen_id:'a',decision:'accepted'},panel:{recommendation:{idea_id:'a',rationale:'Fits supplier capabilities'},evaluations:[]},outputs_by:['operator']});
 assert.ok(html.includes('Fits supplier capabilities') && html.includes('willingness to pay') && html.includes('prepared by a team member'));
});
test('undo restores a decision without deleting the audit trail or producer history', () => {
 const { checkpoint, undoLast } = require('../src/lib/undo.ts');
 const s={...base,ideas:[],selected:['a'],answers:{q1:'Store'},events:[{type:'created'}],outputs_by:['operator'],pending:null};
 checkpoint(s,'selection'); s.selected=['b']; s.events.push({type:'selected'});
 undoLast(s);
 assert.deepEqual(s.selected,['a']); assert.equal(s.events.length,2); assert.deepEqual(s.outputs_by,['operator']); assert.equal(s.undo,undefined);
});
test('undo cannot interrupt an output being generated', () => {
 const { checkpoint, undoLast }=require('../src/lib/undo.ts');
 const s={...base,ideas:[],selected:[],events:[],pending:null}; checkpoint(s,'selection'); s.pending={slot:'panel'};
 assert.throws(()=>undoLast(s),/Wait/);
});
test('persisted undo clears optional build data created after the checkpoint', () => {
 const { checkpoint, undoLast } = require('../src/lib/undo.ts');
 let s={...base,ideas:[],selected:[],events:[],pending:null};
 checkpoint(s,'confirm product'); s=JSON.parse(JSON.stringify(s)); s.sweep={mode:'cached'}; s.export={slug:'later'};
 undoLast(s); assert.equal(s.sweep,undefined); assert.equal(s.export,undefined);
});
