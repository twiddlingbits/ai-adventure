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
  complete: [{ complete: 'rings' }, { notComplete: 'rings' }],
  partial: [{ partial: 'rings' }, { notPartial: 'rings' }],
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
    blockers: [{ if: { complete: 'rings' }, text: 'The signal is complete.' }],
    effect: { type: 'advance', counter: 'rings' },
    onSuccess: [{ if: { partial: 'rings' }, text: 'One ring.' }, { text: 'Done.' }],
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
    { notReachable: 'missing' }, { notKnown: 'missing' }, { notComplete: 'missing' }, { notPartial: 'missing' },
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
