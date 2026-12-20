import assert from 'node:assert/strict';
import test from 'node:test';
import starter from '../../authoring/templates/starter.json' with { type: 'json' };
import { initialState, resolveProposal, scene, type Adventure } from '../index.ts';
import type { Condition } from '../format/adventure.ts';
import { action } from './operations.ts';

const pairs = {
  property: [{ 'gate.open': true }, { 'gate.open': false }],
  carrying: [{ carrying: 'kite' }, { notCarrying: 'kite' }],
  inside: [{ item: 'kite', inside: 'box' }, { item: 'kite', notInside: 'box' }],
  lost: [{ lost: 'kite' }, { notLost: 'kite' }],
  stored: [{ stored: 'stow' }, { notStored: 'stow' }],
  reachable: [{ reachable: 'gate' }, { notReachable: 'gate' }],
  known: [{ known: 'kite' }, { notKnown: 'kite' }],
  complete: [{ 'rings.complete': true }, { 'rings.complete': false }],
  partial: [{ 'rings.partial': true }, { 'rings.partial': false }],
} satisfies Record<string, [Condition, Condition]>;

function draft(): Adventure {
  const story = structuredClone(starter) as Adventure;
  story.objects.find(({ id }) => id === 'kite')!.discovery = [{ text: 'A blue patch.' }];
  story.objects.push({
    id: 'box', name: 'Box', aliases: [], startingLocation: 'dunes', examination: 'An open box.',
    properties: { open: true }, container: { reveal: 'open', access: 'open' },
  });
  story.counters.push({ id: 'rings', limit: 2 });
  story.interactions.push({
    id: 'ring', target: 'gate', choiceText: 'ring the gate', actionDescription: 'Ring a signal.',
    blockers: [{ if: { 'rings.complete': true }, text: 'The signal is complete.' }],
    effect: { type: 'advance', counter: 'rings' },
    onSuccess: [{ if: { 'rings.partial': true }, text: 'One ring.' }, { text: 'Done.' }],
  }, {
    id: 'stow', target: 'box', choiceText: 'stow the kite', actionDescription: 'Put the kite in the box.',
    onSuccess: 'Stowed.', effect: { type: 'store', item: 'kite', missing: 'Take the kite first.', rejected: 'Only the kite fits.' },
  }, {
    id: 'retrieve', target: 'box', choiceText: 'retrieve the kite', actionDescription: 'Remove the kite.',
    onSuccess: 'Retrieved.', effect: { type: 'remove', item: 'kite' },
  }, {
    id: 'discard', target: 'gate', choiceText: 'discard the kite', actionDescription: 'Throw the kite over the gate.',
    onSuccess: 'The kite blows away.',
    effect: {
      type: 'store', item: 'kite', landing: { lost: true },
      missing: 'Take the kite first.', rejected: 'You keep it.',
    },
  });
  return story;
}

test('every named condition and its opposite follow the same recorded world facts', () => {
  const story = draft();
  for (const location of story.locations) {
    location.details = Object.entries(pairs).flatMap(([name, [positive, negative]]) => [
      { text: `[${name}:yes]`, if: [positive] },
      { text: `[${name}:no]`, if: [negative] },
    ]);
  }
  let state = initialState(story);
  const check = (...positive: (keyof typeof pairs)[]) => {
    const facts = scene(story, state).description.match(/\[[a-z]+:(?:yes|no)\]/g);
    assert.deepEqual(facts, Object.keys(pairs).map(name =>
      `[${name}:${positive.includes(name as keyof typeof pairs) ? 'yes' : 'no'}]`));
  };
  const perform = (verb: string, target: string, args?: { item?: string; count?: number }) => {
    const turn = resolveProposal(story, state, action(verb, target, args));
    assert.ok(turn.outcome === 'succeeded' || turn.outcome === 'observed', turn.reply);
    state = turn.state;
  };

  check('reachable');
  perform('examine', 'kite');
  perform('take', 'kite');
  perform('ring', 'gate');
  check('reachable', 'known', 'carrying', 'partial');
  perform('stow', 'box', { item: 'kite' });
  perform('ring', 'gate', { count: 2 });
  check('reachable', 'known', 'inside', 'stored', 'complete');
  perform('retrieve', 'box');
  check('reachable', 'known', 'carrying', 'complete');
  perform('discard', 'gate', { item: 'kite' });
  perform('open', 'gate');
  check('reachable', 'property', 'known', 'lost', 'complete');
  perform('move', 'south');
  check('property', 'known', 'lost', 'complete');
});

test('named negatives validate their own reference paths', () => {
  const inherited = Object.assign(Object.create({ inside: 'box' }), { notInside: 'missing', item: 'kite' });
  for (const condition of [
    { notCarrying: 'missing' }, { notLost: 'missing' }, { notStored: 'missing' },
    { notReachable: 'missing' }, { notKnown: 'missing' }, { 'missing.complete': false }, { 'missing.partial': false },
    { notInside: 'missing', item: 'kite' },
    inherited,
  ]) {
    const story = draft();
    story.locations[0].details = [{ text: 'A detail.', if: [condition] }];
    const key = Object.keys(condition)[0];
    assert.throws(() => initialState(story), (error: Error) =>
      error.message.includes(`locations.dunes.details[0].if[0].${key}:`));
  }
});

test('a property test needs a Boolean and a placement needs exactly one relation', () => {
  for (const [condition, diagnostic] of [
    [{ 'gate.open': 'false' }, /\.if\[0\]\.gate\.open:.*boolean/i],
    [{ 'gate.open': null }, /\.if\[0\]\.gate\.open:.*boolean/i],
    [{ item: 'kite', inside: 'box', notInside: 'box' }, /\.if\[0\]: expected one test/],
    [{ notInside: 'box' }, /\.if\[0\]/],
  ] as const) {
    const story = draft();
    Object.assign(story.locations[0], { details: [{ text: 'A detail.', if: [condition] }] });
    assert.throws(() => initialState(story), diagnostic);
  }
});

test('computed counter reads use the actual count, including an overshoot, and never shadow object facts', () => {
  const story = draft();
  Object.assign(story.objects.find(o => o.id === 'gate')!.properties!, { value: true, partial: false, complete: false });
  const ring = story.interactions.find(i => i.id === 'ring')!;
  delete ring.blockers;
  ring.onSuccess = [
    { if: [{ justCompleted: 'rings' }, { 'rings.complete': true }, { 'rings.value': 4 }], text: 'Crossed at four.' },
    { if: { 'rings.complete': true }, text: 'Still complete.' },
    { if: { 'rings.value': 1 }, text: 'Only once.' },
    { text: 'The signal sounds.' },
  ];
  story.locations[0].details = [
    { if: [{ 'rings.value': 0 }, { 'rings.partial': false }, { 'rings.complete': false }], text: 'Silent.' },
    { if: [{ 'gate.value': true }, { 'gate.partial': false }, { 'gate.complete': false }], text: 'An ordinary gate.' },
  ];
  const start = initialState(story);
  assert.match(scene(story, start).description, /Silent.*ordinary gate/);
  const first = resolveProposal(story, start, action('ring', 'gate'));
  assert.deepEqual(first.observations, ['Only once.']);
  const many = resolveProposal(story, first.state, action('ring', 'gate', { count: 3 }));
  assert.deepEqual(many.observations, ['Crossed at four.']);
  assert.equal(many.state.counters.rings, 4);
  assert.match(scene(story, many.state).description, /ordinary gate/);
  assert.deepEqual(resolveProposal(story, many.state, action('ring', 'gate')).observations, ['Still complete.']);
});

test('counter properties reject bad types, legacy syntax, collisions and attempts to write', () => {
  for (const condition of [
    ...['1', true, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, null].map(value => ({ 'rings.value': value })),
    { 'rings.complete': 'false' }, { 'rings.partial': 0 }, { 'rings.limit': 2 }, { 'gate.open': 1 },
    { complete: 'rings' }, { notComplete: 'rings' }, { partial: 'rings' }, { notPartial: 'rings' },
  ]) {
    const story = draft();
    Object.assign(story.locations[0], { details: [{ text: 'Bad condition.', if: condition }] });
    assert.throws(() => initialState(story), /locations\.dunes\.details\[0\]\.if\./);
  }
  const duplicate = draft();
  duplicate.counters.push({ id: 'gate', limit: 2 });
  assert.throws(() => initialState(duplicate), /counters\.gate\.id:.*distinct/);
  const write = draft();
  write.interactions[0].effect = { type: 'set', property: 'rings.value', value: true };
  assert.throws(() => initialState(write), /open\.effect\.property/);
});
