import assert from 'node:assert/strict';
import test from 'node:test';
import starter from '../../../authoring/classic/templates/starter.json' with { type: 'json' };
import { briefing, initialState, resolveProposal, scene, type Adventure, type GameState } from '../../../engine/classic/index.ts';
import { action } from './operations.ts';

const opening = 'The kite flutters from a tuft of dune grass.';
const dunes = 'The kite lies on the sand.';
const elsewhere = 'The kite lies among the mint.';
const closeUp = 'A seam has been repaired with blue thread.';
const status = 'Sand clings to one corner.';

function draft() {
  const story = structuredClone(starter) as unknown as Adventure;
  delete story.endings;
  const [kite, gate] = story.objects;
  kite.descriptions = [{ if: { at: 'dunes' }, text: dunes }, { text: elsewhere }];
  kite.examination = closeUp;
  return { story, kite, gate };
}

function checkView(story: Adventure, state: GameState, expected?: string) {
  const view = briefing(story, state);
  assert.equal(view.scene.description, scene(story, state).description);
  const facts = JSON.stringify(view);
  for (const line of [opening, dunes, elsewhere])
    assert.equal(facts.includes(line), line === expected, line);
  if (expected) assert.ok(view.scene.description.includes(expected));
  assert.doesNotMatch(facts, /"(?:descriptions|unmoved|moved)":/);
  return view;
}

const drop = action('drop', 'kite', { method: 'drop', destination: 'here' });

test('first matching description follows the kite and dropping it back cannot restore the unmoved line', () => {
  const { story, kite } = draft();
  kite.descriptions!.unshift({ if: { unmoved: 'kite' }, text: opening });
  kite.status = [{ if: { moved: 'kite' }, text: status }];
  kite.inventoryDescription = [{ text: 'blue thread' }];

  const start = initialState(story);
  checkView(story, start, opening);
  assert.ok(!scene(story, start).description.includes(status));
  const examined = resolveProposal(story, start, action('examine', 'kite'));
  assert.match(examined.reply, /repaired with blue thread/);
  assert.doesNotMatch(examined.reply, /tuft of dune grass/);
  assert.deepEqual(examined.state.positions.kite, start.positions.kite);
  checkView(story, examined.state, opening);

  const taken = resolveProposal(story, examined.state, action('take', 'kite')).state;
  assert.deepEqual(checkView(story, taken).scene.inventory, ['Kite (blue thread)']);
  const dropped = resolveProposal(story, taken, drop);
  assert.doesNotMatch([dropped.reply, ...dropped.observations].join(' '), /floor/i);
  const localDrop = dropped.state;
  assert.match(checkView(story, localDrop, dunes).scene.description, /Sand clings/);

  const retaken = resolveProposal(story, localDrop, action('take', 'kite')).state;
  const opened = resolveProposal(story, retaken, action('open', 'gate')).state;
  const garden = resolveProposal(story, opened, action('move', 'south')).state;
  checkView(story, garden);
  const gardenDrop = resolveProposal(story, garden, drop).state;
  checkView(story, gardenDrop, elsewhere);
  const emptyDunes = resolveProposal(story, gardenDrop, action('move', 'north')).state;
  assert.ok(!checkView(story, emptyDunes).objects.some(({ id }) => id === 'kite'));

  const pickup = resolveProposal(story, gardenDrop, action('take', 'kite')).state;
  const returned = resolveProposal(story, pickup, action('move', 'north')).state;
  checkView(story, resolveProposal(story, returned, drop).state, dunes);
  checkView(story, structuredClone(start), opening);
});

test('darkness hides descriptions and examination discoveries until light returns', () => {
  const { story, kite, gate } = draft();
  story.locations[0].dark = 'The dunes are dark.';
  gate.givesLightIf = { 'gate.open': true };
  gate.touch = 'Your hand finds the gate.';
  kite.touch = 'You feel a loose ribbon.';
  kite.discovery = [{ text: 'A tag reads SOUTH.' }];
  const start = initialState(story);
  assert.match(checkView(story, start).scene.description, /feel a loose ribbon/);
  const touched = resolveProposal(story, start, action('examine', 'kite'));
  assert.match(touched.reply, /feel a loose ribbon/);
  assert.doesNotMatch(touched.reply, /blue thread|SOUTH/);
  assert.deepEqual(touched.state.clues, []);
  const lit = resolveProposal(story, touched.state, action('open', 'gate')).state;
  checkView(story, lit, dunes);
  const examined = resolveProposal(story, lit, action('examine', 'kite'));
  assert.match(examined.reply, /blue thread.*SOUTH/);
  assert.deepEqual(examined.state.clues, ['kite']);
});

test('an enclosed item uses the container listing and disappears from public facts when offstage', () => {
  const { story, kite, gate } = draft();
  delete kite.startingLocation;
  kite.inside = 'gate';
  gate.container = { reveal: 'open', access: 'open' };
  story.interactions.push({
    verb: 'discard', targetId: 'gate', gmActionMeaning: 'Throw the kite away.',
    onSuccess: 'The kite blows away.',
    parameters: { item: { type: 'object', required: true } },
    blockers: [
      { if: { 'parameters.item': { '!=': 'kite' } }, text: 'That cannot be discarded.' },
      { if: { notCarrying: 'kite' }, text: 'You need the kite first.' },
    ],
    effect: { type: 'moveObject', objectId: 'parameters.item', to: { system: 'offstage' } },
  });
  const start = initialState(story);
  assert.ok(!checkView(story, start).objects.some(({ id }) => id === 'kite'));
  const opened = resolveProposal(story, start, action('open', 'gate')).state;
  assert.match(checkView(story, opened).scene.description, /Inside the gate.*Kite/);
  assert.match(resolveProposal(story, opened, action('examine', 'kite')).reply, /repaired with blue thread/);
  const taken = resolveProposal(story, opened, action('take', 'kite')).state;
  const discarded = resolveProposal(story, taken, action('discard', 'gate', { parameters: { item: 'kite' } })).state;
  assert.deepEqual(discarded.positions.kite, { kind: 'offstage' });
  assert.ok(!checkView(story, discarded).objects.some(({ id }) => id === 'kite'));
});

test('an unmatched description retains portable scenery without announcing a fixed fixture status', () => {
  const { story, kite, gate } = draft();
  kite.descriptions = gate.descriptions = [{ if: { at: 'garden' }, text: elsewhere }];
  gate.status = [{ text: 'The hinge is nicked.' }];
  const start = initialState(story);
  const view = checkView(story, start);
  assert.match(view.scene.description, /In sight · Kite\./);
  assert.doesNotMatch(view.scene.description, /hinge is nicked/);
  assert.match(resolveProposal(story, start, action('examine', 'gate')).reply, /hinge is nicked/);
});

test('malformed descriptions and placement conditions identify the invalid declaration', () => {
  const malformed: [unknown, RegExp][] = [
    [[], /objects\.kite\.descriptions:/],
    [{ text: dunes }, /objects\.kite\.descriptions:/],
    [[{ text: ' ' }], /objects\.kite\.descriptions\[0\]\.text:/],
    [[{ text: elsewhere }, { if: { at: 'dunes' }, text: dunes }], /objects\.kite\.descriptions\[\d+\]/],
    [[{ if: [], text: elsewhere }, { if: { at: 'dunes' }, text: dunes }], /objects\.kite\.descriptions\[\d+\]/],
    [[{ if: { at: 'missing' }, text: dunes }], /objects\.kite\.descriptions\[0\]\.if\.at:/],
    [[{ if: { moved: 'missing' }, text: dunes }], /objects\.kite\.descriptions\[0\]\.if\.moved:/],
    [[{ if: { unmoved: 'gate' }, text: dunes }], /\.(?:portable|unmoved):/],
  ];
  for (const [descriptions, path] of malformed) {
    const { story, kite } = draft();
    Object.assign(kite, { descriptions });
    assert.throws(() => initialState(story), path);
  }
  const { story, kite, gate } = draft();
  Object.assign(kite, { initialDescription: opening });
  assert.throws(() => initialState(story), /objects\.kite\.initialDescription:/);
  Reflect.deleteProperty(kite, 'initialDescription');
  delete kite.startingLocation;
  kite.inside = 'gate';
  gate.container = { reveal: 'open', access: 'open' };
  kite.descriptions = [{ if: { unmoved: 'kite' }, text: opening }];
  assert.throws(() => initialState(story), /\.(?:unmoved|startingLocation):/);
});
