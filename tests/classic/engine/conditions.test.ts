import assert from 'node:assert/strict';
import test from 'node:test';
import starter from '../../../authoring/classic/templates/starter.json' with { type: 'json' };
import { initialState, resolveProposal, scene, type Adventure } from '../../../engine/classic/index.ts';
import type { Condition } from '../../../engine/classic/format/adventure.ts';
import { action } from './operations.ts';

const pairs = {
  property: [{ 'gate.open': true }, { 'gate.open': false }],
  carrying: [{ carrying: 'kite' }, { notCarrying: 'kite' }],
  inside: [{ item: 'kite', inside: 'box' }, { item: 'kite', notInside: 'box' }],
  offstage: [{ offstage: 'kite' }, { notOffstage: 'kite' }],
  reachable: [{ reachable: 'gate' }, { notReachable: 'gate' }],
  known: [{ known: 'kite' }, { notKnown: 'kite' }],
  complete: [{ 'gate.ringCount': { '>=': 'threshold' } }, { 'gate.ringCount': { '<': 'threshold' } }],
} satisfies Record<string, [Condition, Condition]>;
const partial: Condition[] = [{ 'gate.ringCount': { '>': 0 } }, { 'gate.ringCount': { '<': 'threshold' } }];

function draft(): Adventure {
  const story = structuredClone(starter) as Adventure;
  story.objects.find(({ id }) => id === 'kite')!.discovery = [{ text: 'A blue patch.' }];
  story.objects.push({
    id: 'box', name: 'Box', aliases: [], startingLocation: 'dunes', examination: 'An open box.',
    properties: { open: true }, container: { reveal: 'open', access: 'open' },
  });
  story.objects.find(({ id }) => id === 'gate')!.properties!.ringCount = { initial: 0, threshold: 2 };
  story.interactions.push({
    verb: 'ring', targetId: 'gate', gmActionMeaning: 'Ring a signal.',
    blockers: [{ if: { 'gate.ringCount': { '>=': 'threshold' } }, text: 'The signal is complete.' }],
    effect: { type: 'increment', property: 'ringCount' },
    onSuccess: [{ if: partial, text: 'One ring.' }, { text: 'Done.' }],
  }, {
    verb: 'stow', targetId: 'box', gmActionMeaning: 'Put the kite in the box.',
    onSuccess: 'Stowed.', effect: { type: 'moveObject', objectId: 'kite', to: { inside: 'box' } },
  }, {
    verb: 'retrieve', targetId: 'box', gmActionMeaning: 'Remove the kite.',
    onSuccess: 'Retrieved.', effect: { type: 'moveObject', objectId: 'kite', from: { inside: 'box' }, to: { system: 'inventory' } },
  }, {
    verb: 'discard', targetId: 'gate', gmActionMeaning: 'Throw the kite over the gate.',
    onSuccess: 'The kite blows away.',
    effect: { type: 'moveObject', objectId: 'kite', to: { system: 'offstage' } },
  });
  return story;
}

test('every named condition and its opposite follow the same recorded world facts', () => {
  const story = draft();
  for (const location of story.locations) {
    location.details = [
      ...Object.entries(pairs).flatMap(([name, [positive, negative]]) => [
        { text: `[${name}:yes]`, if: [positive] },
        { text: `[${name}:no]`, if: [negative] },
      ]),
      { text: '[partial:yes]', if: partial },
      { text: '[partial:no]', if: { 'gate.ringCount': 0 } },
      { text: '[partial:no]', if: { 'gate.ringCount': { '>=': 'threshold' } } },
    ];
  }
  let state = initialState(story);
  const names = [...Object.keys(pairs), 'partial'];
  const check = (...positive: (keyof typeof pairs | 'partial')[]) => {
    const facts = scene(story, state).description.match(/\[[a-z]+:(?:yes|no)\]/g);
    assert.deepEqual(facts, names.map(name => `[${name}:${positive.some(key => key === name) ? 'yes' : 'no'}]`));
  };
  const perform = (verb: string, target: string, args?: Parameters<typeof action>[2]) => {
    const turn = resolveProposal(story, state, action(verb, target, args));
    assert.ok(turn.outcome === 'succeeded' || turn.outcome === 'observed', turn.reply);
    state = turn.state;
  };

  check('reachable');
  perform('examine', 'kite');
  perform('take', 'kite');
  perform('ring', 'gate');
  check('reachable', 'known', 'carrying', 'partial');
  perform('stow', 'box');
  perform('ring', 'gate', { parameters: { count: 2 } });
  check('reachable', 'known', 'inside', 'complete');
  perform('retrieve', 'box');
  check('reachable', 'known', 'carrying', 'complete');
  perform('discard', 'gate');
  perform('open', 'gate');
  check('reachable', 'property', 'known', 'offstage', 'complete');
  perform('move', 'south');
  check('property', 'known', 'offstage', 'complete');
});

test('named negatives validate their own reference paths', () => {
  const inherited = Object.assign(Object.create({ inside: 'box' }), { notInside: 'missing', item: 'kite' });
  for (const condition of [
    { notCarrying: 'missing' }, { notOffstage: 'missing' },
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

test('integer reads use the actual count, including an overshoot, and preserve other properties', () => {
  const story = draft();
  Object.assign(story.objects.find(o => o.id === 'gate')!.properties!, { value: true, partial: false, complete: false });
  const ring = story.interactions.find(i => i.verb === 'ring')!;
  delete ring.blockers;
  ring.onSuccess = [
    { if: [{ 'gate.ringCount': { crosses: 'threshold' } }, { 'gate.ringCount': 4 }], text: 'Crossed at four.' },
    { if: { 'gate.ringCount': { '>=': 'threshold' } }, text: 'Still complete.' },
    { if: { 'gate.ringCount': 1 }, text: 'Only once.' },
    { text: 'The signal sounds.' },
  ];
  story.locations[0].details = [
    { if: { 'gate.ringCount': 0 }, text: 'Silent.' },
    { if: [{ 'gate.value': true }, { 'gate.partial': false }, { 'gate.complete': false }], text: 'An ordinary gate.' },
  ];
  const start = initialState(story);
  assert.match(scene(story, start).description, /Silent.*ordinary gate/);
  const first = resolveProposal(story, start, action('ring', 'gate'));
  assert.deepEqual(first.observations, ['Only once.']);
  const many = resolveProposal(story, first.state, action('ring', 'gate', { parameters: { count: 3 } }));
  assert.deepEqual(many.observations, ['Crossed at four.']);
  assert.equal(many.state.properties['gate.ringCount'], 4);
  assert.match(scene(story, many.state).description, /ordinary gate/);
  assert.deepEqual(resolveProposal(story, many.state, action('ring', 'gate')).observations, ['Still complete.']);
});

test('integer conditions reject bad types, legacy syntax and qualified assignments', () => {
  for (const condition of [
    ...['1', true, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, null].map(value => ({ 'gate.ringCount': value })),
    { 'rings.complete': 'false' }, { 'rings.partial': 0 }, { 'rings.limit': 2 }, { 'gate.open': 1 },
    { complete: 'rings' }, { notComplete: 'rings' }, { partial: 'rings' }, { notPartial: 'rings' },
  ]) {
    const story = draft();
    Object.assign(story.locations[0], { details: [{ text: 'Bad condition.', if: condition }] });
    assert.throws(() => initialState(story), /locations\.dunes\.details\[0\]\.if\./);
  }
  const legacy = draft();
  Object.assign(legacy, { counters: [{ id: 'rings', limit: 2 }] });
  assert.throws(() => initialState(legacy), /counters:/);
  const write = draft();
  write.interactions[0].effect = { type: 'set', property: 'gate.ringCount', value: 2 };
  assert.throws(() => initialState(write), /open\.effect\.property/);
});
