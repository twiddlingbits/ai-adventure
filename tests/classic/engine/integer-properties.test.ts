import assert from 'node:assert/strict';
import test from 'node:test';
import starter from '../../../authoring/classic/templates/starter.json' with { type: 'json' };
import { briefing, initialState, play, resolveProposal, scene, type Adventure, type Evidence } from '../../../engine/classic/index.ts';
import type { Interaction } from '../../../engine/classic/format/adventure.ts';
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
    verb, targetId, gmActionMeaning: 'Wind the clock.',
    effect: { type: 'increment', property },
    onSuccess: [{ if: { [hour]: { crosses: 'threshold' } }, text: 'The clock chimes.' }, { text: 'The hands move.' }],
  };
}

test('integer properties support direct equality, all five comparisons and a property named if', () => {
  const story = clock();
  story.locations[0].details = [
    { if: { 'clock.if': 1 }, text: 'The marker is one.' },
    { if: [{ [hour]: { '==': 0 } }, { [hour]: { '<': 'threshold' } }], text: 'It is still early.' },
    { if: [{ [hour]: { '>': 0 } }, { [hour]: { '>=': 'threshold' } }, { [hour]: { '<=': 10 } }], text: 'Ten exactly.' },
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

test('property and parameter comparisons distinguish values below, at and above a bound', () => {
  for (const [comparison, matches] of [
    [{ '<': 10 }, [9]],
    [{ '<=': 10 }, [9, 10]],
    [{ '==': 10 }, [10]],
    [{ '>=': 10 }, [10, 11]],
    [{ '>': 10 }, [11]],
    [{ '!=': 10 }, [9, 11]],
  ] as const) {
    const story = clock();
    const windClock = wind('hourHand');
    windClock.onSuccess = [
      { if: { 'parameters.count': comparison }, text: 'Count matches.' },
      { text: 'Count differs.' },
    ];
    story.interactions.push(windClock);
    if (!('!=' in comparison))
      story.locations[0].details = [{ if: { [hour]: comparison }, text: 'Hour matches.' }];
    const start = initialState(story);
    for (const count of [9, 10, 11]) {
      const result = resolveProposal(story, start, action('wind', 'clock', { parameters: { count } }));
      const expected = matches.some(value => value === count);
      const description = count + ' against ' + JSON.stringify(comparison);
      assert.deepEqual(result.observations, [expected ? 'Count matches.' : 'Count differs.'], description);
      if (!('!=' in comparison))
        assert.equal(scene(story, result.state).description.includes('Hour matches.'), expected, description);
    }
  }
});

test('retired comparison names report the exact property or parameter path', () => {
  for (const operator of ['lt', 'lte', 'eq', 'ne', 'gte', 'gt']) {
    const property = clock();
    Object.assign(property.locations[0], { details: [{ if: { [hour]: { [operator]: 10 } }, text: 'Old rule.' }] });
    assert.throws(() => initialState(property), (error: Error) =>
      error.message.includes('locations.dunes.details[0].if.clock.hourHand.' + operator + ':'));

    const parameter = clock();
    const old = wind('hourHand');
    Object.assign(old, { blockers: [{ if: { 'parameters.count': { [operator]: 10 } }, text: 'Old rule.' }] });
    parameter.interactions.push(old);
    assert.throws(() => initialState(parameter), (error: Error) =>
      error.message.includes('interactions.wind.blockers[0].if.parameters.count.' + operator + ':'));
  }
});

test('integer parameter comparisons require one operator and a numeric operand', () => {
  for (const invalid of [{ '<': 5, '>': 1 }, { '>=': '2' }, { '!=': false }, { '==': [2] }]) {
    const story = clock();
    const bad = wind('hourHand');
    Object.assign(bad, { blockers: [{ if: { 'parameters.count': invalid }, text: 'Bad rule.' }] });
    story.interactions.push(bad);
    assert.throws(() => initialState(story), /interactions\.wind\.blockers\[0\]\.if\.parameters\.count/);
  }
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
      verb: 'reset', targetId: 'clock', gmActionMeaning: 'Reset the clock.',
      effects: [{ type: 'set', property: 'hourHand', value: 0 }], onSuccess: 'The hands reset.',
    });
    initialState(story);
    assert.equal(observed(), undefined);
  }
});

test('grouped clock assignments report one crossing, skip no-ops and can cross again after a reset', () => {
  const story = clock();
  const grouped = (verb: string, value: number): Interaction => ({
    verb, targetId: 'clock', gmActionMeaning: 'Set the clock.',
    effects: [{ type: 'set', property: 'hourHand', value: 10 }, { type: 'set', property: 'minuteHand', value }],
    onSuccess: [
      { if: [{ [hour]: { crosses: 'threshold' } }, { [minute]: 30 }], text: 'Both hands reach half past ten.' },
      { text: 'The minute hand moves.' },
    ],
  });
  story.interactions.push(grouped('set-time', 30), grouped('set-minute', 45), {
    verb: 'reset', targetId: 'clock', gmActionMeaning: 'Reset the hour hand.',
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
  story.objectives[0].gmSolution = ['Wind the clock once.'];
  const start = initialState(story);
  assert.equal(briefing(story, start).actions.find(a => a.verb === 'wind')?.observedCount, undefined);
  const offered = { ...start, hintOffer: start.location, attempts: { id: 'wind', count: 2 } };
  const original = structuredClone(offered);
  const rejected = await play(story, offered, 'Wind twice.', operations(action('wind', 'clock', { parameters: { count: 2 } })));
  assert.deepEqual({ ...rejected.state, hintOffer: undefined }, { ...original, hintOffer: undefined });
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
    { [hour]: { '>': 0, '<': 10 } }, { [hour]: { '==': -1 } }, { [hour]: { '<=': '10' } },
    { [minute]: { '>=': 'threshold' } }, { 'clock.on': { '==': 0 } }, { [hour]: false },
    { [hour]: { '!=': 10 } }, { [hour]: { crosses: 'threshold' } }, { justCompleted: 'prints' },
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
