import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { briefing, initialState, play, resolveProposal, scene, scriptedGM, type Adventure } from '../index.ts';
import { matchesChoice } from '../core/game.ts';
import { bridge, costlyDrink, twoFoods } from './bridge.ts';

const routes: Record<string, string[]> = JSON.parse(
  readFileSync(new URL('../../adventures/test/toll-bridge/commands.json', import.meta.url), 'utf8'),
);
const arrive = ['take meat', 'feed the dog', 'north'];
const ready = [...arrive, 'take potion', 'drink potion'];
const toss = { kind: 'action', verb: 'throw', item: 'boulder', target: 'troll' };
async function run(a: Adventure, commands: string[]) {
  let s = initialState(a);
  for (const command of commands) s = (await play(a, s, command, scriptedGM)).state;
  return s;
}

test('both bridge routes charge one toll, spend one dose, clear the bridge and reach the fair', async () => {
  const a = bridge();
  for (const commands of Object.values(routes)) {
    const end = await run(a, commands);
    assert.equal(end.won, true);
    assert.equal(end.room, 'bank');
    assert.deepEqual(end.clues, ['potion']);
    assert.equal(end.switches.potion, true);
    assert.deepEqual(end.positions.meat, { kind: 'inside', container: 'dog' });
    assert.deepEqual(end.positions.boulder, { kind: 'inside', container: 'troll' });
    assert.deepEqual(scene(a, end).inventory, ['Red bottle (empty)']);
  }
  const fed = await run(a, arrive.slice(0, 2));
  assert.deepEqual((await play(a, fed, 'feed the dog', scriptedGM)).state, fed);
  const strong = await run(a, ready);
  assert.deepEqual((await play(a, strong, 'drink potion', scriptedGM)).state, strong);
});

test('a direct transfer shares the pickup guard and leaves no intermediate owner', async () => {
  const a = bridge();
  const weak = await run(a, arrive);
  const direct = resolveProposal(a, weak, toss);
  const explicit = await play(a, weak, 'take boulder and throw it at the troll', scriptedGM);
  assert.equal(direct.outcome, 'blocked');
  assert.equal(direct.reply, explicit.reply);
  assert.match(direct.reply, /lack the strength/);
  assert.doesNotMatch(JSON.stringify(briefing(a, weak)) + direct.reply, /strength potion|one dose|lift a ton/i);
  assert.deepEqual(direct.state, weak);
  assert.deepEqual(explicit.state, weak);
  const roll = 'roll the boulder at the troll';
  assert.equal((await play(a, weak, roll, scriptedGM)).reply, direct.reply);
  assert.equal(resolveProposal(a, weak, { ...toss, item: undefined }).reply, 'Which item do you mean?');
  assert.equal(resolveProposal(a, weak, { ...toss, target: undefined }).reply, 'Which target do you mean?');
  const strong = await run(a, ready);
  const thrown = resolveProposal(a, strong, toss);
  assert.equal(thrown.outcome, 'succeeded');
  assert.equal(thrown.state.room, 'bridge');
  assert.deepEqual((await play(a, strong, roll, scriptedGM)).state, thrown.state);
  assert.deepEqual(thrown.state.positions.boulder, { kind: 'inside', container: 'troll' });
  assert.deepEqual(strong.positions.boulder, { kind: 'initial' });
  assert.deepEqual(resolveProposal(a, thrown.state, toss).state, thrown.state);
  for (const change of [
    { item: 'potion' },
    { item: undefined },
    { target: undefined },
    { target: 'dog' },
    { destination: 'unknown', description: 'river' },
  ]) {
    const result = resolveProposal(a, strong, { ...toss, ...change });
    assert.deepEqual(result.state, strong);
  }
  const far = {
    ...strong,
    positions: { ...strong.positions, boulder: { kind: 'floor' as const, room: 'approach' } },
  };
  assert.deepEqual(resolveProposal(a, far, toss).state, far);
  const loose = await run(a, [...ready, 'take boulder', 'drop boulder']);
  assert.equal(resolveProposal(a, loose, toss).outcome, 'succeeded');
});

test('a risky or costly pickup requires a separate instruction and a failed throw preserves possession', async () => {
  const a = bridge();
  const action = a.interactions.find((i) => i.id === 'throw')!;
  if (action.effect.type !== 'store') throw new Error('Expected a transfer');
  delete action.effect.source;
  action.effect.missing = 'Lift it first. The gravel beneath it looks loose.';
  const strong = await run(a, ready);
  const cautious = resolveProposal(a, strong, toss);
  assert.match(cautious.reply, /gravel/);
  assert.deepEqual(cautious.state, strong);
  action.requires.push({ if: { known: 'potion' }, otherwise: 'The troll ducks.' });
  const partial = await play(a, strong, 'take boulder and throw it at the troll', scriptedGM);
  assert.match(partial.reply, /ducks/);
  assert.equal(partial.state.positions.boulder.kind, 'held');
  assert.equal(partial.event?.meaningful, true);

  const timed = costlyDrink();
  const ticking = await run(timed, ready);
  const stopped = resolveProposal(timed, ticking, toss);
  assert.deepEqual(stopped.state, ticking);
  assert.match(stopped.reply, /separately/);
  const completed = await play(timed, ticking, 'take boulder and throw it at the troll', scriptedGM);
  assert.equal(completed.state.supplies.clock, ticking.supplies.clock - 2);
  assert.equal(completed.state.positions.boulder.kind, 'inside');
});

test('a remote public verb can refuse freely, a risky shelf attempt needs its own ruling', async () => {
  const a = costlyDrink();
  const start = initialState(a);
  const attempt = { kind: 'action', verb: 'drink', description: 'potion' };
  const denied = resolveProposal(a, start, attempt);
  assert.equal(briefing(a, start).freeRefusals?.drink, denied.reply);
  assert.deepEqual(denied.state, start);
  assert.equal(briefing(a, { ...start, attempts: { id: 'feed', count: 1 } }).freeRefusals, undefined);
  assert.equal(briefing(a, await run(a, ['take meat'])).freeRefusals, undefined);
  const shelf = await run(a, arrive);
  assert.equal(briefing(a, shelf).freeRefusals, undefined);
  const rattle = resolveProposal(a, shelf, { kind: 'action', verb: 'drink', target: 'potion' });
  assert.equal(rattle.state.supplies.clock, shelf.supplies.clock - 1);
  assert.deepEqual(rattle.state.switches, shelf.switches);
  assert.match(rattle.reply, /rattle/);
});

test('two possible tolls need a choice, never a substitution', async () => {
  const a = twoFoods();
  const meat = await run(a, ['take meat']);
  const wrong = resolveProposal(a, meat, { kind: 'action', verb: 'feed', target: 'dog', item: 'ration' });
  assert.equal(wrong.outcome, 'blocked');
  assert.deepEqual(wrong.state, meat);
  const both = (await play(a, meat, 'take ration', scriptedGM)).state;
  const choice = await play(a, both, 'feed the dog', scriptedGM);
  assert.deepEqual(choice.state.positions, both.positions);
  assert.match(choice.reply, /1.*dried meat.*2.*healing ration/i);
  const { pending } = choice.state;
  assert.deepEqual(
    pending.map((p) => p.item),
    ['meat', 'ration'],
  );
  for (const word of ['ration', 'healing ration'])
    assert.deepEqual(
      pending.filter((p) => matchesChoice(a, choice.state, p, word)),
      [pending[1]],
    );
  const cancel = await play(a, choice.state, 'cancel', scriptedGM);
  assert.deepEqual(cancel.state.pending, []);
  assert.deepEqual(cancel.state.positions, both.positions);
  const paid = (await play(a, choice.state, '2', scriptedGM)).state;
  assert.equal(paid.positions.ration.kind, 'inside');
  assert.equal(paid.positions.meat.kind, 'held');
  assert.deepEqual((await play(a, paid, 'feed dog', scriptedGM)).state, paid);
  assert.equal((await play(a, paid, 'north', scriptedGM)).state.room, 'bridge');
});

test('transfer policy rejects invalid sources and unsafe item lists at load time', () => {
  for (const patch of [
    { source: true },
    { source: 'anywhere' },
    { item: [] },
    { item: ['meat', 'meat'] },
    { item: ['meat', 'dog'] },
    { item: ['meat', 'ration'], source: 'reachable' },
  ]) {
    const a = twoFoods();
    Object.assign(a.interactions[0].effect, patch);
    assert.throws(() => initialState(a), /feed.effect/);
  }
});

test('renamed objects, interactions and conditions retain the rules', async () => {
  const a = JSON.parse(
    JSON.stringify(bridge())
      .replaceAll('boulder', 'crate')
      .replaceAll('troll', 'cart')
      .replaceAll('throw', 'load')
      .replaceAll('potion', 'tonic')
      .replaceAll('drink', 'use'),
  );
  const start = await run(a, arrive);
  const action = { kind: 'action', verb: 'load', item: 'crate', target: 'cart' };
  assert.equal(resolveProposal(a, start, action).outcome, 'blocked');
  const strong = await run(a, [...arrive, 'take tonic', 'use tonic']);
  assert.deepEqual(resolveProposal(a, strong, action).state.positions.crate, {
    kind: 'inside',
    container: 'cart',
  });
});
