import assert from 'node:assert/strict';
import test from 'node:test';
import { initialState, play, resolveProposal } from '../index.ts';
import { conditionList } from '../format/adventure.ts';
import { action as op, operations } from './operations.ts';
import { ravine } from './ravine.ts';

const transfer = { kind: 'action', verb: 'toss', target: 'ravine', item: 'token' };

test('a landing requires both ends and evaluates defeat after the final cost', async () => {
  const story = ravine('fatal');
  story.objects.push({
    id: 'clock', name: 'Clock', startingLocation: 'platform', aliases: ['clock'],
    properties: { on: true, ticks: { initial: 1, max: 2, label: 'ticks' } },
    examination: 'A ticking clock.',
    onTurnStepEnd: [{ if: { at: 'platform' }, effect: { type: 'decrement', property: 'ticks' } }],
    onPropertyChange: [{ if: { 'clock.ticks': { becomes: 0 } }, text: 'Time is up.', effect: { type: 'set', property: 'on', value: false } }],
  });
  const defeat = story.endings!.find(({ outcome }) => outcome === 'lose')!;
  defeat.if = [...conditionList(defeat.if!), { 'clock.on': false }];
  const taken = await play(story, initialState(story), 'take token', operations(op("take", "token")));
  const { state } = await play(story, taken.state, 'east', operations());
  assert.equal(state.properties['clock.ticks'], 1);
  for (const partial of [{}, { item: 'token' }, { target: 'ravine' }]) {
    const attempt = resolveProposal(story, state, { kind: 'action', verb: 'toss', ...partial });
    assert.equal(attempt.outcome, 'clarify');
    assert.deepEqual(attempt.state, state);
  }
  const result = resolveProposal(story, state, transfer);
  assert.equal(result.state.properties['clock.ticks'], 0);
  assert.equal(result.state.lost, true);
  assert.match(result.reply, /only fare/);
});

test('a single defeat condition has the same result as a one-entry list', async () => {
  const story = ravine('fatal');
  const defeat = story.endings!.find(({ outcome }) => outcome === 'lose')!;
  const { state: carrying } = await play(story, initialState(story), 'take token', operations(op('take', 'token')));
  const { state } = await play(story, carrying, 'east', operations());
  const single = resolveProposal(story, state, transfer);
  assert.equal(single.state.lost, true);
  defeat.if = conditionList(defeat.if!);
  assert.deepEqual(resolveProposal(story, state, transfer), single);
});

test('a landing must name an existing location or explicit loss, with defeat defined separately', () => {
  const story = ravine('ledge');
  const effect = story.interactions.at(-1)!.effect;
  assert.equal(effect?.type, 'store');
  effect.landing = { location: 'missing' };
  assert.throws(() => initialState(story), /unknown location/);
  effect.landing = { lost: true };
  Object.assign(effect.landing, { defeat: { if: [], text: 'Game over.' } });
  assert.throws(() => initialState(story), /interactions\.toss\.effect\.landing\.defeat:/);
});
