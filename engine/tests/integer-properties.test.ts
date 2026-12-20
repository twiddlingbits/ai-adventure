import assert from 'node:assert/strict';
import test from 'node:test';
import starter from '../../authoring/templates/starter.json' with { type: 'json' };
import { briefing, initialState, play, resolveProposal, scene, type Adventure, type Evidence } from '../index.ts';
import type { Interaction } from '../format/adventure.ts';
import { action, operations } from './operations.ts';

const hour = 'clock.hourHand';
const minute = 'clock.minuteHand';

function clock(): Adventure {
  const story = structuredClone(starter) as unknown as Adventure;
  delete story.endings;
  story.objects.push({
    id: 'clock', name: 'Clock', aliases: [], startingLocation: 'dunes', examination: 'Two hands behind glass.',
    properties: { hourHand: { initial: 0, threshold: 10 }, minuteHand: 0, on: false, if: 1 },
  }, {
    id: 'lever', name: 'Lever', aliases: [], startingLocation: 'dunes', examination: 'The clock winding lever.',
  });
  return story;
}

function wind(property: string, targetId = 'clock', verb = 'wind'): Interaction {
  return {
    verb, targetId, choiceText: verb, actionDescription: 'Wind the clock.',
    effect: { type: 'increment', property },
    onSuccess: [{ if: { [hour]: { crosses: 'threshold' } }, text: 'The clock chimes.' }, { text: 'The hands move.' }],
  };
}

test('integer properties support direct equality, all five comparisons and a property named if', () => {
  const story = clock();
  story.locations[0].details = [
    { if: { 'clock.if': 1 }, text: 'The marker is one.' },
    { if: [{ [hour]: { eq: 0 } }, { [hour]: { lt: 'threshold' } }], text: 'It is still early.' },
    { if: [{ [hour]: { gt: 0 } }, { [hour]: { gte: 'threshold' } }, { [hour]: { lte: 10 } }], text: 'Ten exactly.' },
    { if: { [hour]: 10 }, text: 'The hands show ten.' },
  ];
  story.interactions.push(wind('hourHand'));
  const start = initialState(story);
  assert.equal(start.properties[hour], 0);
  assert.match(scene(story, start).description, /marker is one.*still early/);
  const ten = resolveProposal(story, start, action('wind', 'clock', { parameters: { count: 10 } }));
  assert.deepEqual(ten.observations, ['The clock chimes.']);
  assert.match(scene(story, ten.state).description, /Ten exactly.*hands show ten/);
  const eleven = resolveProposal(story, ten.state, action('wind', 'clock'));
  assert.doesNotMatch(scene(story, eleven.state).description, /still early|Ten exactly|hands show ten/);
});

test('two interactions can share a number without exposing the running total', async () => {
  const story = clock();
  const local = wind('hourHand');
  const shared = wind(hour, 'lever', 'pull-lever');
  story.interactions.push(local, shared);
  const start = initialState(story);
  const receipts: Evidence[] = [];
  const turn = await play(story, start, 'Wind four times, then pull six times.', {
    async converse(_input, perform) {
      receipts.push(perform(action('wind', 'clock', { parameters: { count: 4 } })));
      receipts.push(perform(action('pull-lever', 'lever', { parameters: { count: 6 } })));
      return '';
    },
  });
  assert.equal(turn.state.properties[hour], 10);
  assert.deepEqual(receipts.map(({ result }) => result?.performedCount), [4, 6]);
  assert.deepEqual(receipts.map(({ result }) => result?.observations[0]), ['The hands move.', 'The clock chimes.']);
  for (const receipt of receipts) {
    for (const verb of [local.verb, shared.verb])
      assert.equal(receipt.briefing.actions.find(action => action.verb === verb)?.observedCount, undefined);
  }
  assert.doesNotMatch(JSON.stringify(receipts), /hourHand|crosses|threshold/);
});

test('a remote writer alone does not make the property owner’s total public', () => {
  const story = clock();
  story.interactions.push(wind(hour, 'lever', 'pull-lever'));
  const turn = resolveProposal(story, initialState(story), action('pull-lever', 'lever'));
  assert.equal(turn.state.properties[hour], 1);
  const lever = briefing(story, turn.state).actions.find(a => a.verb === 'pull-lever')!;
  assert.ok(!Object.hasOwn(lever, 'observedCount'));
});

test('local and qualified increments preserve safe totals and grouped writes suppress them', () => {
  for (const property of ['hourHand', hour]) {
    const story = clock();
    story.interactions.push(wind(property));
    const turn = resolveProposal(story, initialState(story), action('wind', 'clock', { parameters: { count: 3 } }));
    const observed = () => briefing(story, turn.state).actions.find(({ verb }) => verb === 'wind')?.observedCount;
    assert.equal(observed(), 3);
    story.interactions.push({
      verb: 'reset', targetId: 'clock', choiceText: 'reset', actionDescription: 'Reset the clock.',
      effects: [{ type: 'set', property: 'hourHand', value: 0 }], onSuccess: 'The hands reset.',
    });
    initialState(story);
    assert.equal(observed(), undefined);
  }
});

test('grouped clock assignments report one crossing, skip no-ops and can cross again after a reset', () => {
  const story = clock();
  const grouped = (verb: string, value: number): Interaction => ({
    verb, targetId: 'clock', choiceText: verb, actionDescription: 'Set the clock.',
    effects: [{ type: 'set', property: 'hourHand', value: 10 }, { type: 'set', property: 'minuteHand', value }],
    onSuccess: [
      { if: [{ [hour]: { crosses: 'threshold' } }, { [minute]: 30 }], text: 'Both hands reach half past ten.' },
      { text: 'The minute hand moves.' },
    ],
  });
  story.interactions.push(grouped('set-time', 30), grouped('set-minute', 45), {
    verb: 'reset', targetId: 'clock', choiceText: 'reset', actionDescription: 'Reset the hour hand.',
    effect: { type: 'set', property: 'hourHand', value: 0 },
    onSuccess: [{ if: { [hour]: { crosses: 'threshold' } }, text: 'The clock chimes.' }, { text: 'The clock resets.' }],
  });
  const start = initialState(story);
  const set = resolveProposal(story, start, action('set-time', 'clock'));
  assert.deepEqual(set.state.properties, { ...start.properties, [hour]: 10, [minute]: 30 });
  assert.deepEqual(set.observations, ['Both hands reach half past ten.']);
  const changed = resolveProposal(story, set.state, action('set-minute', 'clock'));
  assert.deepEqual(changed.observations, ['The minute hand moves.']);
  const repeated = resolveProposal(story, changed.state, action('set-minute', 'clock'));
  assert.equal(repeated.outcome, 'observed');
  assert.doesNotMatch(repeated.reply, /minute hand moves|half past ten/);
  const reset = resolveProposal(story, changed.state, action('reset', 'clock'));
  assert.deepEqual(reset.observations, ['The clock resets.']);
  assert.deepEqual(resolveProposal(story, reset.state, action('set-time', 'clock')).observations, set.observations);
});

test('the safe integer maximum succeeds and an overflow in the same order leaves it intact without extra cost', async () => {
  const story = clock();
  const device = story.objects.find(({ id }) => id === 'clock')!;
  device.properties!.hourHand = { initial: Number.MAX_SAFE_INTEGER - 1, threshold: 10 };
  device.properties!.on = true;
  device.properties!.ticks = { initial: 2, max: 2, label: 'ticks' };
  device.onTurnStepEnd = [{ if: { at: 'dunes' }, effect: { type: 'decrement', property: 'ticks' } }];
  device.onPropertyChange = [{
    if: { 'clock.ticks': { becomes: 0 } }, text: 'The clock stops.', effect: { type: 'set', property: 'on', value: false },
  }];
  story.interactions.push(wind('hourHand'));
  story.hints = [{ id: 'clock', topic: 'clock', attempt: 'wind', nudge: 'Look.', clue: 'A hand.', solution: 'Wind it.' }];
  const start = initialState(story);
  assert.equal(briefing(story, start).actions.find(a => a.verb === 'wind')?.observedCount, undefined);
  const offered = { ...start, hintOffer: 'clock', attempts: { id: 'wind', count: 2 } };
  const original = structuredClone(offered);
  const rejected = await play(story, offered, 'Wind twice.', operations(action('wind', 'clock', { parameters: { count: 2 } })));
  assert.deepEqual(rejected.state, original);
  assert.doesNotMatch(rejected.reply, /Type HINT/);
  const step = action('wind', 'clock');
  const result = await play(story, start, 'Wind it twice, one turn at a time.', operations(step, step));
  assert.equal(result.state.properties[hour], Number.MAX_SAFE_INTEGER);
  assert.equal(result.state.properties['clock.ticks'], 1);
  assert.equal(result.state.properties['clock.on'], true);
  assert.equal(briefing(story, result.state).actions.find(({ verb }) => verb === 'wind')?.observedCount, undefined);
  const expected = resolveProposal(story, start, step).state;
  assert.deepEqual(result.state, expected);
});

test('validation enforces integer bounds, comparison types and retired syntax at their declaration paths', () => {
  for (const value of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1,
    { initial: 0, threshold: 0 }, { initial: -1, threshold: 1 }, { initial: 0, threshold: 1, extra: true }]) {
    const story = clock();
    Object.assign(story.objects.find(({ id }) => id === 'clock')!.properties!, { hourHand: value });
    assert.throws(() => initialState(story), /objects\.clock\.properties\.hourHand/);
  }
  for (const condition of [
    { [hour]: { gt: 0, lt: 10 } }, { [hour]: { eq: -1 } }, { [hour]: { lte: '10' } },
    { [minute]: { gte: 'threshold' } }, { 'clock.on': { eq: 0 } }, { [hour]: false },
    { [hour]: { crosses: 'threshold' } }, { justCompleted: 'prints' },
  ]) {
    const story = clock();
    Object.assign(story.locations[0], { details: [{ if: condition, text: 'Bad condition.' }] });
    assert.throws(() => initialState(story), /locations\.dunes\.details\[0\]\.if/);
  }
  for (const effect of [
    { type: 'set', property: 'hourHand', value: true }, { type: 'set', property: 'on', value: 1 },
    { type: 'set', property: 'hourHand', value: Number.MAX_SAFE_INTEGER + 1 },
    { type: 'set', property: hour, value: 10 },
    { type: 'increment', property: 'on' }, { type: 'advance', counter: 'clock' },
  ]) {
    const story = clock();
    const bad = wind('hourHand');
    Object.assign(bad, { effect, onSuccess: 'Bad effect.' });
    story.interactions.push(bad);
    assert.throws(() => initialState(story), /interactions\.wind\.effect/);
  }
  const grouped = clock();
  const bad = wind('hourHand');
  delete bad.effect;
  Object.assign(bad, { effects: [
    { type: 'set', property: 'hourHand', value: 10 }, { type: 'set', property: 'minuteHand', value: true },
  ], onSuccess: 'Bad clock settings.' });
  grouped.interactions.push(bad);
  assert.throws(() => initialState(grouped), /interactions\.wind\.effects\[1\]/);
});
