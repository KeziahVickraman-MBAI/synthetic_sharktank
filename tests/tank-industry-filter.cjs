/* eslint-disable @typescript-eslint/no-require-imports -- Node test harness loads TypeScript through a local CommonJS transpiler. */
// The industry filter on the Ideas map: presentation state only. It stores the hidden industries,
// so new ones start shown, forgets industries that left the board, and never touches the session.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);

const F = require('../src/lib/tank/industryFilter.ts');

const IDS = ['pets', 'kitchen', 'sleep', 'fitness', 'travel'];
const industries = IDS.map((id) => ({ id, name: id }));

test('storage keys are per session', () => {
  assert.equal(F.hiddenKey('s1'), 'tank:s1:hidden-industries');
  assert.equal(F.selectedKey('s1'), 'tank:s1:selected-idea');
});

test('everything is shown on a first visit and when storage holds junk', () => {
  for (const raw of [null, undefined, '', 'not json', '{"a":1}', '42', '[1,null,{}]']) {
    const hidden = F.normaliseHidden(F.parseHidden(raw), IDS);
    assert.deepEqual(hidden, [], String(raw));
    assert.equal(F.visibleIndustries(industries, hidden).length, 5);
  }
});

test('hidden ids are kept in board order, once each, and only while the industry is on the board', () => {
  assert.deepEqual(F.normaliseHidden(['travel', 'pets', 'pets', 'gone'], IDS), ['pets', 'travel']);
  // An industry removed (or shuffled away) drops out of the filter.
  assert.deepEqual(F.normaliseHidden(['pets', 'travel'], IDS.filter((x) => x !== 'travel')), ['pets']);
  // An industry added later is not in the hidden list, so it shows.
  const added = [...IDS, 'garden'];
  assert.ok(F.visibleIndustries(added.map((id) => ({ id })), F.normaliseHidden(['pets'], added)).some((x) => x.id === 'garden'));
});

test('toggle, select all and clear all, with any combination', () => {
  let h = F.selectAll();
  h = F.toggleIndustry(h, 'sleep', IDS);
  h = F.toggleIndustry(h, 'pets', IDS);
  assert.deepEqual(h, ['pets', 'sleep']);
  assert.deepEqual(F.visibleIndustries(industries, h).map((x) => x.id), ['kitchen', 'fitness', 'travel']);
  assert.equal(F.countLabel(3, 5), 'Showing 3 of 5 industries');
  h = F.toggleIndustry(h, 'pets', IDS);
  assert.deepEqual(h, ['sleep']);
  h = F.clearAll(IDS);
  assert.deepEqual(h, IDS);
  assert.equal(F.visibleIndustries(industries, h).length, 0);
  assert.equal(F.countLabel(0, 5), 'Showing 0 of 5 industries');
  assert.deepEqual(F.selectAll(), []);
  assert.equal(F.countLabel(1, 1), 'Showing 1 of 1 industry');
});

test('the stored value round-trips, and nothing hidden removes the key', () => {
  assert.equal(F.serialiseHidden([]), null);
  assert.deepEqual(F.parseHidden(F.serialiseHidden(['pets', 'sleep'])), ['pets', 'sleep']);
});

test('a stored selected idea counts only while the idea exists', () => {
  const ideas = [{ id: 'a' }, { id: 'b' }];
  assert.equal(F.validSelectedId('b', ideas), 'b');
  assert.equal(F.validSelectedId('gone', ideas), null);
  assert.equal(F.validSelectedId(null, ideas), null);
});

test('filtering never changes the session: industries, ideas and the shortlist stay as they were', () => {
  const session = {
    id: 's1',
    industries: [...IDS],
    ideas: IDS.flatMap((ind, k) => [
      { id: `${ind}-1`, industry: ind, set: 'platform', shortlisted: k === 0 },
      { id: `${ind}-o`, industry: ind, set: 'baseline', shortlisted: false },
    ]),
  };
  const before = JSON.stringify(session);
  const all = session.industries.map((id) => ({ id }));
  let h = F.toggleIndustry([], 'pets', session.industries); // hide the industry that holds the kept idea
  h = F.clearAll(session.industries);
  h = F.selectAll();
  h = F.toggleIndustry(h, 'kitchen', session.industries);
  F.visibleIndustries(all, h);
  F.normaliseHidden(h, session.industries);
  F.validSelectedId('pets-1', session.ideas);
  assert.equal(JSON.stringify(session), before);
  // The kept idea is still kept, even while its industry is hidden.
  const hiddenNow = F.toggleIndustry([], 'pets', session.industries);
  assert.deepEqual(hiddenNow, ['pets']);
  assert.deepEqual(session.ideas.filter((i) => i.shortlisted).map((i) => i.id), ['pets-1']);
});
