/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// Stage 5: shape programs. Cleaning a model's reply, checking a program without the CAD kernel,
// the stand-in solid, the scripted demo programs, the prompt's worked examples and the zip writer.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const { toProgram, validateProgram, fallbackProgram, defaultValues, clampValues, evalExpr, exprNames, improveValues, programToOutput, MAX_PARAMS, MAX_PARTS } = require('../src/lib/tank/shape.ts');
const { demoProgram, archetypeOf, HAND_WRITTEN } = require('../src/lib/tank/demo/shapes.ts');
const { ShapeProgramOutput, SHAPE_SIZE } = require('../src/lib/tank/types.ts');
const { EXAMPLE_BASELINE, EXAMPLE_PLATFORM, EXAMPLE_BY_INDUSTRY, EXAMPLE_AUGMENTS } = require('../src/lib/tank/demo/example.ts');
const { zipBytes, crc32 } = require('../src/components/tank/studio/zip.ts');

const part = (over = {}) => ({ name: 'body', op: 'add', shape: 'cylinder', size: ['d', 'd', 'h'], round: '0', sides: 0, at: ['0', '0', '0'], rot: ['0', '0', '0'], repeat: 1, ...over });
const good = () => ({
  params: [{ key: 'd', label: 'Diameter', value: 60, min: 40, max: 90, step: 1 }, { key: 'h', label: 'Height', value: 50, min: 30, max: 80, step: 1 }, { key: 'wall', label: 'Wall', value: 2, min: 1.6, max: 4, step: 0.1 }],
  parts: [part(), part({ name: 'hollow', op: 'cut', size: ['d - 2 * wall', 'd - 2 * wall', 'h'], at: ['0', '0', '3'] })],
  notes: 'Print upright.',
});
const dims = (l, w, h) => ({ length_mm: l, width_mm: w, height_mm: h });

test('expressions are parsed and worked out without eval', () => {
  assert.equal(evalExpr('body_d / 2 - wall', { body_d: 60, wall: 2 }), 28);
  assert.equal(evalExpr('-(2 + 3) * 2 + max(1, 4, 2) - min(5, 3) + abs(-2) + sqrt(16)', {}), -10 + 4 - 3 + 2 + 4);
  assert.equal(evalExpr('2 * -3', {}), -6);
  assert.deepEqual(exprNames('max(a, b) + a * sqrt(c)'), ['a', 'b', 'c']);
  for (const bad of ['2 ** 3', 'a +', '(1', 'pow(2, 3)', 'a.b', '1; 2', 'x ? 1 : 2', '5(3)', 'process.exit()', 'sqrt(1, 2)', '', 'min'])
    assert.throws(() => evalExpr(bad, { a: 1, x: 1 }), Error, bad);
  assert.throws(() => evalExpr('1 / (a - a)', { a: 2 }), /division by zero/);
  assert.throws(() => evalExpr('sqrt(0 - 4)', {}), /square root of a negative/);
  assert.throws(() => evalExpr('nope * 2', {}), /unknown name "nope"/);
});

test('a well-formed program has no problems', () => {
  assert.deepEqual(validateProgram(good()), []);
  assert.deepEqual(defaultValues(good()), { d: 60, h: 50, wall: 2 });
});

test('validateProgram names the part and says what is wrong', () => {
  const check = (change, pattern) => {
    const p = good();
    change(p);
    const errors = validateProgram(p);
    assert.ok(errors.some((e) => pattern.test(e)), `${pattern} not in ${JSON.stringify(errors)}`);
  };
  check((p) => (p.parts[0].op = 'cut'), /part 1 "body": the first part must be "add"/);
  check((p) => (p.parts[1].size = ['d', 'h']), /part 2 "hollow": size needs 3 entries for a cylinder, got 2/);
  check((p) => (p.parts[0] = part({ shape: 'torus', size: ['d', '4', '2'] })), /size needs 2 entries for a torus, got 3/);
  check((p) => (p.parts[0] = part({ shape: 'sphere', size: [] })), /size needs 1 entry for a sphere/);
  check((p) => (p.parts[0].shape = 'cone'), /unknown shape "cone".*top diameter of 0/);
  check((p) => (p.parts[1].size[0] = 'radius * 2'), /part 2 "hollow": size\[0\]: unknown name "radius".*known names: d, h, wall/);
  check((p) => (p.parts[1].at[2] = 'h ^ 2'), /at\[2\] \(z\): "\^" is not allowed/);
  check((p) => (p.parts[1].at[2] = 'pow(h, 2)'), /unknown function "pow"/);
  check((p) => (p.parts[0].rot = ['0', '0']), /rot needs 3 entries/);
  check((p) => (p.parts[0].repeat = 0), /repeat must be a whole number from 1 to 24/);
  check((p) => (p.parts[0].sides = 2), /sides must be 0 for a round cylinder/);
  check((p) => (p.parts[1].size[0] = 'd - 40 * wall'), /part 2 "hollow": size\[0\] must be greater than 0, got -20 from "d - 40 \* wall"/);
  check((p) => (p.params[2].max = 30), /size\[0\] must be greater than 0.*when "Wall" is at its max \(30\)/);
  check((p) => (p.params[1].key = 'd'), /parameter "d": this key is used twice/);
  check((p) => (p.params[0].key = 'Body D'), /key must be a short snake_case name/);
  check((p) => ((p.params[0].key = 'max'), (p.parts[0].size = ['60', '60', 'h'])), /"max" is a reserved word/);
  check((p) => (p.params[0].min = 95), /min \(95\) must be less than max \(90\)/);
  check((p) => (p.params[0].value = 10), /value 10 is outside its range 40 to 90/);
  check((p) => (p.params = Array.from({ length: 9 }, (_, i) => ({ key: `p${i}`, label: 'x', value: 1, min: 0, max: 2, step: 1 }))), /9 parameters; the limit is 8/);
  check((p) => (p.parts = Array.from({ length: 25 }, () => part({ size: ['10', '10', '10'] }))), /25 parts; the limit is 24/);
  check((p) => (p.parts = []), /no parts/);
  assert.deepEqual(validateProgram(null), ['the program must have a params list and a parts list']);
  assert.ok(validateProgram(good()).length === 0 && SHAPE_SIZE.cylinder.count === 3);
});

test('toProgram cleans a sloppy model reply into a valid program', () => {
  const p = toProgram({
    params: [
      { key: 'Body D', label: '', value: 300, min: 120, max: 40 },
      { key: 'bodyH', label: 'Height', value: 50, min: 50, max: 50 },
      { key: 'max', label: 'Largest', value: 5, min: 1, max: 9 },
      { key: 'Body D', label: 'again', value: 7, min: 1, max: 9 },
    ],
    parts: [
      { name: '', op: 'add', shape: 'cylinder', size: ['Body_D', 'bodyH'], round: '4', sides: 99, at: ['0'], rot: [], repeat: 0 },
      { name: 'hole', op: 'cut', shape: 'box', size: [10, '12mm', 'bodyH × 2'], round: '', sides: 6, at: ['0', '0', 'MAX(1, 2) − 1', 'extra'], rot: ['0', '0', '45°'], repeat: 2.6 },
    ],
    notes: '  Print   upright. ',
  });
  assert.deepEqual(p.params.map((q) => q.key), ['body_d', 'body_h', 'max_mm', 'body_d_2']);
  assert.deepEqual([p.params[0].value, p.params[0].min, p.params[0].max, p.params[0].step], [120, 40, 120, 1]);
  assert.ok(p.params[1].min < p.params[1].max && p.params[1].value === 50);
  assert.equal(p.params[0].label, 'Body d');
  assert.deepEqual(p.parts[0], { name: 'part 1', op: 'add', shape: 'cylinder', size: ['body_d', 'body_d', 'body_h'], round: '0', sides: 0, at: ['0', '0', '0'], rot: ['0', '0', '0'], repeat: 1 });
  assert.deepEqual(p.parts[1].size, ['10', '12', 'body_h * 2']);
  assert.deepEqual(p.parts[1].at, ['0', '0', 'max(1, 2) - 1']);
  assert.deepEqual([p.parts[1].rot[2], p.parts[1].round, p.parts[1].sides, p.parts[1].repeat], ['45', '0', 0, 3]);
  assert.equal(p.notes, 'Print upright.');
  assert.deepEqual(validateProgram(p), []);
});

test('toProgram keeps to the limits and narrows a slider that would break a size', () => {
  const many = toProgram({
    params: Array.from({ length: 10 }, (_, i) => ({ key: `p${i}`, label: `P ${i}`, value: 10 + i, min: 5, max: 40 })),
    parts: Array.from({ length: 30 }, (_, i) => ({ name: `n${i}`, op: i ? 'cut' : 'add', shape: 'box', size: ['p0', 'p9 + p8', '5'], round: '0', sides: 0, at: ['0', '0', '0'], rot: ['0', '0', '0'], repeat: 1 })),
    notes: '',
  });
  assert.equal(many.params.length, MAX_PARAMS);
  assert.equal(many.parts.length, MAX_PARTS);
  assert.deepEqual(many.parts[0].size, ['p0', '19 + 18', '5']); // dropped sliders become plain numbers
  assert.deepEqual(validateProgram(many), []);

  const tight = toProgram({ params: [{ key: 'd', label: 'D', value: 60, min: 10, max: 90 }, { key: 'wall', label: 'Wall', value: 2, min: 1, max: 40 }], parts: [part({ size: ['d', 'd', '40'] }), part({ name: 'hollow', op: 'cut', size: ['d - 2 * wall', 'd - 2 * wall', '40'], at: ['0', '0', '2'] })], notes: '' });
  const wall = tight.params[1];
  assert.ok(wall.max < 30 && wall.max >= 2, `wall max ${wall.max}`);
  assert.ok(tight.params[0].min > 4, `d min ${tight.params[0].min}`);
  assert.deepEqual(validateProgram(tight), []);
});

test('a program survives the round trip through the model-output schema', () => {
  const out = programToOutput(good());
  assert.ok(ShapeProgramOutput.safeParse(out).success);
  assert.deepEqual(toProgram(out), good());
});

test('slider values are clamped to their ranges', () => {
  assert.deepEqual(clampValues(good(), { d: 500, h: 'tall', wall: 0.2, extra: 9 }), { d: 90, h: 50, wall: 1.6 });
  assert.deepEqual(clampValues(good(), null), { d: 60, h: 50, wall: 2 });
});

test('the stand-in solid is valid for round, long, huge and odd ideas', () => {
  const cup = fallbackProgram({ name: 'Cup', dimensions: dims(110, 110, 120) });
  assert.equal(cup.parts[0].shape, 'cylinder');
  assert.deepEqual(validateProgram(cup), []);
  assert.ok(cup.params.length >= 3 && cup.params.length <= 4);
  const tray = fallbackProgram({ name: 'Tray', dimensions: dims(360, 115, 45) });
  assert.equal(tray.parts[0].shape, 'box');
  assert.ok(defaultValues(tray).length <= 200 && /fits the printer/.test(tray.notes));
  assert.deepEqual(validateProgram(tray), []);
  for (const d of [dims(1, 1, 1), dims(600, 90, 90), dims(NaN, 0, -5), dims(90, 90, 600)]) assert.deepEqual(validateProgram(fallbackProgram({ name: 'X', dimensions: d })), []);
});

test('every hand-written demo program is valid, with 4 to 12 parts and 3 to 5 sliders', () => {
  for (const idea of Object.values(EXAMPLE_PLATFORM).flat()) assert.deepEqual(validateProgram(demoProgram({ name: idea.name, form: idea.form, dimensions: dims(idea.length_mm, idea.width_mm, idea.height_mm) })), [], idea.name);
  for (const name of HAND_WRITTEN) {
    const p = demoProgram({ name, form: '', dimensions: dims(100, 100, 100) });
    assert.deepEqual(validateProgram(p), [], name);
    assert.ok(p.parts.length >= 4 && p.parts.length <= 12, `${name}: ${p.parts.length} parts`);
    assert.ok(p.params.length >= 3 && p.params.length <= 5, `${name}: ${p.params.length} sliders`);
    assert.ok(p.notes.length > 20, name);
    const wall = p.params.find((q) => q.key === 'wall');
    assert.ok(!wall || wall.min >= 1.2, `${name}: wall min`);
  }
});

test('every obvious answer has its own hand-written model, and every idea of the example has a valid, plainly named housing', () => {
  const obvious = [...Object.values(EXAMPLE_BASELINE).flat(), ...Object.values(EXAMPLE_BY_INDUSTRY).map((x) => x.obvious)];
  const pushed = [...Object.values(EXAMPLE_PLATFORM).flat(), ...Object.values(EXAMPLE_BY_INDUSTRY).flatMap((x) => x.ideas)];
  const grown = ['School Doc Slip', 'Readback Slip', 'Holdfast Chime', 'Holdline', 'Doc Slip Mark 2', ...Object.values(EXAMPLE_AUGMENTS).map((a) => a.name)];
  for (const name of [...new Set(obvious.map((i) => i.name))]) {
    const p = demoProgram({ name, form: '', dimensions: dims(100, 100, 100) });
    assert.deepEqual(validateProgram(p), [], name);
    assert.ok(!/scripted sample form/.test(p.notes), `${name} has a hand-written model, not the generic housing`);
  }
  for (const idea of [...pushed, ...grown.map((name) => ({ name, form: '', dimensions: dims(100, 100, 100) }))]) {
    const p = demoProgram({ name: idea.name, form: idea.form ?? '', description: idea.description, dimensions: idea.dimensions ?? dims(idea.length_mm, idea.width_mm, idea.height_mm) });
    assert.deepEqual(validateProgram(p), [], idea.name);
    // Every part is named in plain words, so the parts list can explain it.
    assert.ok(p.parts.every((q) => q.name.length >= 3 && !/^part \d/i.test(q.name)), idea.name);
  }
});

test('any other idea becomes a device housing with the features its description names', () => {
  const round = demoProgram({ name: 'Kettle Whisperer', form: 'A disc of diameter 90 and height 30', description: 'Press the button and it listens through a microphone, then a speaker says the answer; a light ring glows.', dimensions: dims(90, 90, 30) });
  assert.deepEqual(validateProgram(round), []);
  assert.equal(round.parts[0].shape, 'cylinder');
  // Colour words pick the palette (finish.ts); without them the parts are the same every time.
  const plain = (n) => n.replace(/^(graphite|sage|navy|clay|bamboo|aluminium|coral|mint|sun|sky) /, '');
  assert.deepEqual(round.parts.map((q) => plain(q.name)), ['housing', 'base seam', 'light ring', 'press button', 'microphone holes', 'speaker slots']);
  const flat = demoProgram({ name: 'Wall Helper', form: 'A block 140 x 90 x 40', description: 'An e-ink screen and a magnet on the back, with a charging port.', dimensions: dims(140, 90, 40) });
  assert.deepEqual(validateProgram(flat), []);
  assert.equal(flat.parts[0].shape, 'box');
  assert.ok(['screen', 'magnet pocket', 'charging port'].every((n) => flat.parts.some((q) => q.name === n)));
  // A description that names nothing still gets what an AI device needs: a way to show it is listening.
  const bare = demoProgram({ name: 'Zorb', form: '', dimensions: dims(140, 90, 60) });
  assert.ok(bare.parts.some((q) => q.name === 'light strip') && bare.parts.some((q) => q.name === 'microphone holes'));
});

test('any other idea gets a familiar form that is valid', () => {
  assert.equal(archetypeOf({ name: 'DripGuard Herb Tray', form: '', dimensions: dims(360, 115, 45) }), 'tray');
  assert.equal(archetypeOf({ name: 'AquaWick Herb Planter', form: '', dimensions: dims(115, 115, 125) }), 'vessel');
  assert.equal(archetypeOf({ name: 'Thing', form: 'A flat disc with a rim', dimensions: dims(150, 150, 20) }), 'saucer');
  assert.equal(archetypeOf({ name: 'Zorb', form: '', dimensions: dims(300, 60, 20) }), 'tray');
  const ideas = [...Object.values(EXAMPLE_BASELINE).flat(), ...['Moss Bowl', 'Window Rail', 'Phone Stand', 'Curtain Hook', 'Zorb'].map((name) => ({ name, form: '', length_mm: 140, width_mm: 90, height_mm: 60 }))];
  for (const i of ideas) {
    const p = demoProgram({ name: i.name, form: i.form, dimensions: dims(i.length_mm, i.width_mm, i.height_mm) });
    assert.deepEqual(validateProgram(p), [], i.name);
    assert.ok(p.params.length >= 3 && p.params.length <= 5, i.name);
  }
});

test("the prompt's worked examples are valid programs", () => {
  for (const file of fs.readdirSync(path.join(__dirname, '../prompts')).filter((f) => /^tank_cad\.v\d+\.\d+\.md$/.test(f))) checkCadPrompt(fs.readFileSync(path.join(__dirname, '../prompts', file), 'utf8'));
});

test('the CAD prompt names the finished-look words that the viewer reads', () => {
  const { partFinish } = require('../src/lib/tank/finish.ts');
  const prompt = fs.readFileSync(path.join(__dirname, '../prompts/tank_cad.v1.1.md'), 'utf8');
  for (const [word, finish] of [['graphite', 'graphite'], ['aluminium', 'aluminium'], ['bamboo', 'wood'], ['sage', 'sage'], ['clay', 'clay'], ['navy', 'navy'], ['coral', 'coral'], ['mint', 'mint'], ['sun', 'sun'], ['sky', 'sky']]) {
    assert.ok(prompt.includes(`"${word}"`), word);
    assert.equal(partFinish({ name: `${word} body`, op: 'add' }), finish, word);
  }
  for (const [name, finish] of [['light ring', 'light'], ['camera lens', 'screen'], ['e-ink panel', 'eink'], ['speaker grille', 'fabric'], ['microphone hole', 'hole']]) assert.equal(partFinish({ name, op: 'cut' }), finish, name);
});

test('a housing without a hand-written model gets a palette: the material it names, or colours from its name', () => {
  const { housingPalette } = require('../src/lib/tank/demo/shapes.ts');
  assert.deepEqual(housingPalette('Anything', 'a bamboo base'), { body: 'bamboo', control: housingPalette('Anything', '').control });
  assert.equal(housingPalette('Anything', 'brushed aluminium shell').body, 'aluminium');
  assert.deepEqual(housingPalette('Kettle Whisperer', ''), housingPalette('Kettle Whisperer', ''), 'the same idea always gets the same colours');
  const bodies = new Set(['Kettle Whisperer', 'Night Owl', 'Tide Clock', 'Pocket Moon', 'Rain Bell', 'Map Pin'].map((n) => housingPalette(n, '').body));
  assert.ok(bodies.size >= 2, 'different ideas get different bodies');
});

function checkCadPrompt(prompt) {
  const blocks = [...prompt.matchAll(/```json\n([\s\S]*?)\n```/g)].map((m) => JSON.parse(m[1]));
  assert.ok(blocks.length >= 2);
  for (const b of blocks) {
    assert.ok(ShapeProgramOutput.safeParse(b).success);
    assert.deepEqual(validateProgram(toProgram(b)), []);
  }
  for (const v of ['{{task}}', '{{idea}}', '{{previous}}']) assert.ok(prompt.includes(v), v);
}

test('scripted refine thickens thin walls, widens a tippy base and follows plain size words', () => {
  const p = { params: [{ key: 'wall', label: 'Wall thickness', value: 1.2, min: 1, max: 4, step: 0.1 }, { key: 'flat_d', label: 'Resting flat', value: 30, min: 30, max: 50, step: 1 }, { key: 'pot_h', label: 'Pot height', value: 100, min: 80, max: 110, step: 1 }], parts: [part({ size: ['60', '60', 'pot_h'] })], notes: '' };
  const fixed = improveValues(p, defaultValues(p), ['Tall and narrow (113 mm high on a 667 mm² base): it may tip over; add a wider base or a brim.'], 'make it taller please');
  assert.deepEqual(fixed.values, { wall: 1.6, flat_d: 36, pot_h: 115 });
  assert.equal(fixed.changes.length, 3);
  assert.equal(fixed.program.params[2].max, 115); // the range grows to fit the change
  assert.equal(p.params[2].max, 110); // the original is not touched
  assert.deepEqual(improveValues(p, { wall: 2, flat_d: 40, pot_h: 100 }, [], '').changes, []);
});

test('the zip writer stores binary files that unzip can read', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const bytes = zipBytes([{ name: 'a.stl', data: new Uint8Array([0, 255, 1, 254]) }, { name: 'README.txt', data: 'héllo' }], new Date(2026, 11, 8, 10, 30));
  const view = new DataView(bytes.buffer);
  assert.equal(view.getUint32(0, true), 0x04034b50);
  const end = bytes.length - 22;
  assert.equal(view.getUint32(end, true), 0x06054b50);
  assert.equal(view.getUint16(end + 10, true), 2);
  assert.equal(view.getUint32(view.getUint32(end + 16, true), true), 0x02014b50);
  assert.deepEqual([...bytes.slice(30 + 5, 30 + 5 + 4)], [0, 255, 1, 254]);
});

test('the product look reads each part\'s material from its name, and fills only lights, screens and grilles', () => {
  const { partFinish, inlayIndexes } = require('../src/lib/tank/finish.ts');
  const f = (name, op = 'add') => partFinish({ name, op });
  assert.equal(f('puck body'), 'shell');
  assert.equal(f('housing'), 'shell');
  assert.equal(f('press plate'), 'accent');
  assert.equal(f('story button'), 'accent');
  assert.equal(f('bead, first chore'), 'accent');
  assert.equal(f('light ring'), 'light');
  assert.equal(f('light ring', 'cut'), 'light');
  assert.equal(f('e-ink window', 'cut'), 'eink');
  assert.equal(f('graphite card shell'), 'graphite');
  assert.equal(f('aluminium pocket clip'), 'aluminium');
  assert.equal(f('coral record button'), 'coral');
  assert.equal(f('speaker grille, outer ring', 'cut'), 'fabric');
  assert.equal(f('bell dome'), 'brass');
  assert.equal(f('rail'), 'metal');
  assert.equal(f('jar'), 'clear');
  for (const hole of ['microphone holes', 'card slot', 'charging port', 'speaker slots', 'magnet pocket', 'electronics bay']) assert.equal(f(hole, 'cut'), 'hole', hole);
  const slip = demoProgram({ name: 'Doc Slip', form: '', dimensions: '' });
  assert.deepEqual(inlayIndexes(slip).map((i) => slip.parts[i].name), ['status light', 'light line']);
  const step = demoProgram({ name: 'Stepline', form: '', dimensions: '' });
  assert.deepEqual(inlayIndexes(step).map((i) => step.parts[i].name), ['e-ink screen', 'speaker grille']);
});

test('every generic device housing shows that it listens: a light, microphones and a button or a screen', () => {
  const p = demoProgram({ name: 'Chimney School-Bag Hook', form: 'A rounded housing 90 x 90 x 60 that listens', dimensions: '90 x 90 x 60 mm', description: 'It listens at the hook.' });
  const names = p.parts.map((x) => x.name);
  assert.ok(names.includes('light ring') || names.includes('light strip'), names.join(', '));
  assert.ok(names.includes('microphone holes'));
  assert.ok(names.some((n) => /press button$/.test(n)) || names.includes('screen'));
});

// ---------- the design scores (usability, practicality, aesthetics) ----------
const DR = require('../src/lib/tank/designReview.ts');
const report = (over = {}) => ({ printable: true, watertight: true, components: 1, fits_bed: true, bbox_mm: [86, 54, 9], volume_cm3: 30, footprint_mm2: 4000, overhang_pct: 4, triangles: 1200, est_grams: 40, warnings: [], ...over });
const reviewIdea = () => ({ ...EXAMPLE_PLATFORM.claude[0], id: 'i1', set: 'platform' });

test('the design dimensions follow the criteria slide: three headline scores, two of them split', () => {
  assert.deepEqual(DR.HEADLINE_KEYS, ['usability', 'practicality', 'aesthetics']);
  assert.deepEqual(DR.DESIGN_DIMENSIONS.filter((d) => d.parent === 'practicality').map((d) => d.key), ['functionality', 'form']);
  assert.deepEqual(DR.DESIGN_DIMENSIONS.filter((d) => d.parent === 'aesthetics').map((d) => d.key), ['feel']);
});

test('the scripted design estimate is valid, repeatable and follows the measured model', () => {
  const idea = reviewIdea();
  const program = { ...good(), parts: [part({ name: 'graphite card shell', shape: 'box', size: ['80', '50', '8'], round: '4' }), part({ name: 'record button', op: 'cut', size: ['8', '8', '2'] }), part({ name: 'mic holes', op: 'cut', size: ['1', '1', '3'], repeat: 6 })] };
  const a = DR.estimateReview(idea, program, report());
  assert.ok(DR.DesignReviewOutput.safeParse(a).success);
  assert.deepEqual(DR.estimateReview(idea, program, report()), a);
  for (const k of DR.DESIGN_KEYS) assert.ok(a[k].score >= 1 && a[k].score <= 10 && a[k].reason.length > 10, k);
  assert.match(a.functionality.reason, /record button|mic holes/);
  // A bare, unprintable block scores lower on form and functionality.
  const bare = DR.estimateReview(idea, { ...good(), parts: [part({ shape: 'box', size: ['200', '200', '3'] })] }, report({ printable: false, watertight: false, components: 2, overhang_pct: 40, bbox_mm: [230, 200, 3], fits_bed: false, est_grams: 600 }));
  assert.ok(bare.form.score < a.form.score && bare.functionality.score < a.functionality.score && bare.usability.score < a.usability.score);
});

test('a review is tied to the build it scored', () => {
  const r = DR.toReview(DR.estimateReview(reviewIdea(), good(), report()), { hash: 'h1', values: { d: 60 } }, { provider: null, model: 'demo', demo: true, prompt_version: '1.0' });
  assert.equal(DR.reviewIsCurrent({ hash: 'h1', review: r }), true);
  assert.equal(DR.reviewIsCurrent({ hash: 'h2', review: r }), false);
  assert.equal(DR.reviewIsCurrent({ hash: 'h1', review: null }), false);
  const facts = DR.designFacts(good(), { d: 60, h: 50, wall: 2 }, report());
  assert.match(facts, /86 mm x 54 mm x 9 mm/);
  assert.match(facts, /Diameter \(d\): 60/);
});

test('the design review prompt asks for every dimension and fills both variables', () => {
  const file = fs.readdirSync(path.join(__dirname, '../prompts')).filter((f) => /^tank_design_review\.v\d+\.\d+\.md$/.test(f)).pop();
  const text = fs.readFileSync(path.join(__dirname, '../prompts', file), 'utf8');
  for (const k of DR.DESIGN_KEYS) assert.match(text, new RegExp(`\\b${k}\\b`));
  for (const v of ['idea', 'model']) assert.match(text, new RegExp(`{{${v}}}`));
});
