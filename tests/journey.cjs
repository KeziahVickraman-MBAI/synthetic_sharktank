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
function buildFixture() {
 const {SHARKS}=require('../config/sharks.ts');
 const {SCORE_KEYS}=require('../src/lib/schemas.ts');
 return {id:'kickoff-test',kind:'flow',answers:{q1:'Plant gadgets for apartment dwellers',q2:'SGD 60–150',q3:'Plants die unnoticed',q4:'Two existing OEM suppliers',q5:'40% gross margin and repeat purchases',q6:'Budget SGD 30000; no medical claims'},problem:{confirmed:true,text:'Help apartment owners keep plants alive'},ideas:[{id:'chosen',name:'Plant Pal',pitch:'Offline plant monitor',target_customer:'Apartment plant owners',problem_solved:'Missed watering',differentiation:'Works offline',price_point:'SGD 89',method:'Analogy',method_detail:'Pet care for plants'}],gate3:{chosen_id:'chosen',decision:'accepted',reason:''},panel:{recommendation:{idea_id:'chosen',rationale:'Fits current suppliers'},evaluations:SHARKS.map(sh=>({shark_id:sh.id,idea_id:'chosen',scores:Object.fromEntries(SCORE_KEYS.map(k=>[k,3])),verdict:'Promising but untested',question:sh.id==='opsfin'?'What is landed cost at 500 units?':'Will customers keep using it?'}))},outputs_by:[]};
}
test('builder kickoff includes executable work packages and session-specific constraints',()=>{
 const {buildFiles,defaultDescription}=require('../src/lib/skills/buildSkill.ts');
 const s=buildFixture(); const files=buildFiles(s,{slug:'plant-pal-build',description:defaultDescription(s),swept:false});
 const get=p=>files.find(f=>f.path===p)?.content;
 assert.ok(get('references/kickoff.md')?.includes('SGD 30000'));
 assert.ok(get('references/build-plan.md')?.includes('Acceptance'));
 assert.ok(get('references/assumptions.md')?.includes('What is landed cost at 500 units?'));
 assert.ok(!get('references/assumptions.md').includes('we assume the answer supports launching'));
 assert.ok(get('SKILL.md').includes('First response'));
});
test('skill frontmatter safely quotes custom descriptions',()=>{
 const {buildFiles}=require('../src/lib/skills/buildSkill.ts');
 const files=buildFiles(buildFixture(),{slug:'plant-pal-build',description:'Build: "Plant Pal" # kickoff',swept:false});
 assert.ok(files[0].content.includes('description: "Build: \\"Plant Pal\\" # kickoff"'));
});
test('kickoff ZIP contains every referenced file under the skill folder',()=>{
 const {buildFiles,defaultDescription}=require('../src/lib/skills/buildSkill.ts');
 const {skillZip}=require('../src/lib/skills/zip.ts');
 const s=buildFixture();const files=buildFiles(s,{slug:'plant-pal-build',description:defaultDescription(s),swept:false});
 const bytes=skillZip('plant-pal-build',files);const data=new TextDecoder().decode(bytes);
 assert.equal(new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(0,true),0x04034b50);
 for(const f of files) assert.ok(data.includes(`plant-pal-build/${f.path}`));
 assert.ok(files.every(f=>!f.content.includes('{{')&&!f.content.includes('[IF ')));
});
test('kickoff carries the actual chosen override and reason, not the panel pick',()=>{
 const {buildFiles,defaultDescription}=require('../src/lib/skills/buildSkill.ts');
 const s=buildFixture();s.ideas.push({...s.ideas[0],id:'other',name:'Other Product'});s.panel.recommendation.idea_id='other';s.gate3={chosen_id:'chosen',decision:'override',reason:'Better match to my suppliers'};
 const files=buildFiles(s,{slug:'plant-pal-build',description:defaultDescription(s),swept:false});
 assert.ok(files[0].content.includes('Better match to my suppliers'));
 assert.ok(files.find(f=>f.path==='references/kickoff.md').content.startsWith('# Builder kickoff: Plant Pal'));
});
test('stages are grouped into Ideate then Evaluate, and legacy gate steps map to their screen', () => {
 const { FLOW_STEPS, SCORE_STEPS, FUNCTIONS, displayStep } = require('../src/lib/flow.ts');
 assert.deepEqual(FUNCTIONS.map(f => f.name), ['Ideate', 'Evaluate']);
 assert.deepEqual(FLOW_STEPS.map(s => s.label), ['Your context', 'Your brief', 'Three ideas', 'Shark review', 'Refine & test']);
 assert.deepEqual(FLOW_STEPS.map(s => s.phase), [1, 1, 1, 2, 2]);
 assert.deepEqual(FLOW_STEPS.map(s => s.stage), ['Discover', 'Define', 'Develop', 'Deliver', 'Deliver']);
 for (const steps of [FLOW_STEPS, SCORE_STEPS]) {
  const phases = steps.map(s => s.phase);
  assert.deepEqual(phases, [...phases].sort(), 'Ideate steps always come before Evaluate steps');
 }
 assert.equal(displayStep('gate2'), 'ideas');
 assert.equal(displayStep('gate3'), 'panel');
 assert.equal(displayStep('questions'), 'questions');
});
