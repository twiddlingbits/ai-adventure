import assert from 'node:assert/strict';
import test from 'node:test';
import { briefing, initialState, play, resolveProposal, scene, type Adventure } from '../../../engine/classic/index.ts';
import { action as op, operations, playTurn, turn as fixtureTurn, type TestTurn } from './operations.ts';
import { matchesChoice } from '../../../engine/classic/core/game.ts';
import { bridge, costlyDrink, twoFoods } from './bridge.ts';

const routes = {
  explicit: [
    fixtureTurn("take meat", op("take", "meat")),
    fixtureTurn("feed the dog", op("feed", "dog")),
    "north",
    fixtureTurn("take boulder", op("take", "boulder")),
    fixtureTurn("examine potion", op("examine", "potion")),
    fixtureTurn("take potion", op("take", "potion")),
    fixtureTurn("drink potion", op("drink", "potion")),
    fixtureTurn("take boulder and throw it at the troll", op("take", "boulder"), op("throw", "troll", { parameters: { item: 'boulder' } })),
    "north",
  ],
  direct: [
    fixtureTurn("take meat and feed the dog", op("take", "meat"), op("feed", "dog")),
    "north",
    fixtureTurn("throw the boulder at the troll", op("throw", "troll", { parameters: { item: 'boulder' } })),
    fixtureTurn("read label", op("examine", "potion")),
    fixtureTurn("take bottle and drink it", op("take", "potion"), op("drink", "potion")),
    fixtureTurn("throw the boulder at the troll", op("throw", "troll", { parameters: { item: 'boulder' } })),
    "north",
  ],
};
const arrive = [fixtureTurn('take meat', op("take", "meat")), fixtureTurn('feed the dog', op("feed", "dog")), 'north'];
const ready = [...arrive, fixtureTurn('take potion', op("take", "potion")), fixtureTurn('drink potion', op("drink", "potion"))];
const toss = op('throw', 'troll', { parameters: { item: 'boulder' } });
async function run(a: Adventure, commands: TestTurn[]) {
  let s = initialState(a);
  for (const command of commands) s = (await playTurn(a, s, command)).state;
  return s;
}

test('both bridge routes charge one toll, spend one dose, clear the bridge and reach the fair', async () => {
  const a = bridge();
  for (const commands of Object.values(routes)) {
    const end = await run(a, commands);
    assert.equal(end.won, true);
    assert.equal(end.location, 'bank');
    assert.deepEqual(end.clues, ['potion']);
    assert.equal(end.properties['potion.drunk'], true);
    assert.equal(end.properties['player.strength'], 2);
    assert.deepEqual(end.positions.meat, { kind: 'offstage' });
    assert.equal(end.properties['dog.fed'], true);
    assert.deepEqual(end.positions.boulder, { kind: 'offstage' });
    assert.equal(end.properties['troll.defeated'], true);
    assert.deepEqual(scene(a, end).inventory, ['Red bottle (empty)']);
  }
  const fed = await run(a, arrive.slice(0, 2));
  assert.deepEqual((await play(a, fed, 'feed the dog', operations(op("feed", "dog")))).state, fed);
  const strong = await run(a, ready);
  assert.deepEqual((await play(a, strong, 'drink potion', operations(op("drink", "potion")))).state, { ...strong, attempts: { id: "drink", count: 1 } });
});

test('strength belongs to the player and the bottle only tracks its dose', async () => {
  const a = bridge();
  const weak = await run(a, arrive);
  assert.equal(weak.properties['player.strength'], 1);
  const empty = { ...weak, properties: { ...weak.properties, 'potion.drunk': true } };
  assert.equal(resolveProposal(a, empty, op('take', 'boulder')).outcome, 'blocked');
  const strong = await run(a, ready);
  const dropped = resolveProposal(a, strong, op('drop', 'potion', { method: 'drop', destination: 'here' }));
  assert.deepEqual(dropped.state.positions.potion, { kind: 'floor', location: 'bridge' });
  assert.equal(dropped.state.properties['player.strength'], 2);
  assert.equal(resolveProposal(a, dropped.state, op('take', 'boulder')).outcome, 'succeeded');
  assert.doesNotMatch(JSON.stringify(briefing(a, dropped.state)), /player\.strength|potion\.drunk/);
});

test('a direct transfer shares the pickup guard and leaves no intermediate owner', async () => {
  const a = bridge();
  const weak = await run(a, arrive);
  const direct = resolveProposal(a, weak, toss);
  const explicit = await play(a, weak, 'take boulder and throw it at the troll', operations(op("take", "boulder"), op("throw", "troll", { parameters: { item: 'boulder' } })));
  assert.equal(direct.outcome, 'blocked');
  assert.equal(direct.reply, explicit.reply);
  assert.match(direct.reply, /lack the strength/);
  assert.doesNotMatch(JSON.stringify(briefing(a, weak)) + direct.reply, /strength potion|one dose|lift a ton/i);
  assert.deepEqual(direct.state, weak);
  assert.deepEqual(explicit.state, weak);
  const roll = 'roll the boulder at the troll';
  assert.equal((await play(a, weak, roll, operations(toss))).reply, direct.reply);
  assert.equal(resolveProposal(a, weak, { ...toss, parameters: undefined }).reply, 'Which item do you mean?');
  assert.equal(resolveProposal(a, weak, { ...toss, target: undefined }).reply, 'Which target do you mean?');
  const strong = await run(a, ready);
  const thrown = resolveProposal(a, strong, toss);
  assert.equal(thrown.outcome, 'succeeded');
  assert.equal(thrown.state.location, 'bridge');
  assert.deepEqual((await play(a, strong, roll, operations(toss))).state, thrown.state);
  assert.deepEqual(thrown.state.positions.boulder, { kind: 'offstage' });
  assert.equal(strong.properties['troll.defeated'], false);
  assert.equal(thrown.state.properties['troll.defeated'], true);
  const missing = { ...strong, positions: thrown.state.positions };
  assert.match(scene(a, missing).description, /troll blocks/i);
  assert.equal(resolveProposal(a, missing, op('move', 'north')).state.location, 'bridge');
  const replaced = { ...thrown.state, positions: strong.positions };
  assert.equal(resolveProposal(a, replaced, op('move', 'north')).state.location, 'bank');
  assert.deepEqual(strong.positions.boulder, { kind: 'initial' });
  assert.deepEqual(resolveProposal(a, thrown.state, toss).state, thrown.state);
  for (const change of [
    { parameters: { item: 'potion' } },
    { parameters: undefined },
    { target: undefined },
    { target: 'dog' },
    { description: 'river' },
  ]) {
    const result = resolveProposal(a, strong, { ...toss, ...change });
    assert.deepEqual(result.state, "parameters" in change && change.parameters ? { ...strong, attempts: { id: "throw", count: 1 } } : strong, JSON.stringify(change));
  }
  assert.throws(() => resolveProposal(a, strong, { ...toss, destination: 'unknown' }));
  const far = {
    ...strong,
    positions: { ...strong.positions, boulder: { kind: 'floor' as const, location: 'approach' } },
  };
  assert.deepEqual(resolveProposal(a, far, toss).state, far);
  const loose = await run(a, [...ready, fixtureTurn('take boulder', op("take", "boulder")), fixtureTurn('drop boulder', op("drop", "boulder", {"method":"drop","destination":"here"}))]);
  assert.equal(resolveProposal(a, loose, toss).outcome, 'succeeded');
});

test('a risky or costly pickup requires a separate instruction and a failed throw preserves possession', async () => {
  const a = bridge();
  const action = a.interactions.find((i) => i.verb === 'throw')!;
  const transfer = action.effects!.find(effect => effect.type === 'moveObject')!;
  delete transfer.from;
  (action.blockers ??= []).unshift({ if: { notCarrying: 'boulder' }, text: 'Lift it first. The gravel beneath it looks loose.' });
  const strong = await run(a, ready);
  const cautious = resolveProposal(a, strong, toss);
  assert.match(cautious.reply, /gravel/);
  assert.deepEqual(cautious.state, strong);
  (action.blockers ??= []).push({ if: [{ notKnown: 'potion' }], text: 'The troll ducks.' });
  const partial = await play(a, strong, 'take boulder and throw it at the troll', operations(op("take", "boulder"), op("throw", "troll", { parameters: { item: 'boulder' } })));
  assert.match(partial.reply, /ducks/);
  assert.equal(partial.state.positions.boulder.kind, 'held');
  assert.equal(partial.event?.meaningful, true);

  const timed = costlyDrink();
  const ticking = await run(timed, ready);
  const stopped = resolveProposal(timed, ticking, toss);
  assert.deepEqual(stopped.state, { ...ticking, properties: { ...ticking.properties, 'clock.ticks': Number(ticking.properties['clock.ticks']) - 1 } });
  assert.match(stopped.reply, /separately/);
  const completed = await play(timed, ticking, 'take boulder and throw it at the troll', operations(op("take", "boulder"), op("throw", "troll", { parameters: { item: 'boulder' } })));
  assert.equal(completed.state.properties['clock.ticks'], Number(ticking.properties['clock.ticks']) - 2);
  assert.equal(completed.state.positions.boulder.kind, 'offstage');
});

test('a timed story requires rulings for both a remote refusal and a risky shelf attempt', async () => {
  const a = costlyDrink();
  const start = initialState(a);
  const attempt = { kind: 'action', verb: 'drink', description: 'potion' };
  const denied = resolveProposal(a, start, attempt);
  assert.equal(briefing(a, start).freeRefusals, undefined);
  assert.deepEqual(denied.state, start);
  assert.equal(briefing(a, { ...start, attempts: { id: 'feed', count: 1 } }).freeRefusals, undefined);
  assert.equal(briefing(a, await run(a, [fixtureTurn('take meat', op("take", "meat"))])).freeRefusals, undefined);
  const shelf = await run(a, arrive);
  assert.equal(briefing(a, shelf).freeRefusals, undefined);
  const rattle = resolveProposal(a, shelf, { kind: 'action', verb: 'drink', target: 'potion' });
  assert.deepEqual(rattle.state.properties, {
    ...shelf.properties,
    'clock.ticks': Number(shelf.properties['clock.ticks']) - 1,
  });
  assert.match(rattle.reply, /rattle/);
});

test('two possible tolls need a choice, never a substitution', async () => {
  const a = twoFoods();
  const meat = await run(a, [fixtureTurn('take meat', op("take", "meat"))]);
  const wrong = resolveProposal(a, meat, { kind: 'action', verb: 'feed', target: 'dog', parameters: { item: 'ration' } });
  assert.equal(wrong.outcome, 'blocked');
  assert.deepEqual(wrong.state, { ...meat, attempts: { id: "feed", count: 1 } });
  const both = (await play(a, meat, 'take ration', operations(op("take", "ration")))).state;
  const choice = await play(a, both, 'feed the dog', operations(op("feed", "dog")));
  assert.deepEqual(choice.state.positions, both.positions);
  assert.match(choice.reply, /1.*dried meat.*2.*healing ration/i);
  const { pending } = choice.state;
  assert.deepEqual(
    pending.map((p) => p.parameters?.item),
    ['meat', 'ration'],
  );
  for (const word of ['ration', 'healing ration'])
    assert.deepEqual(
      pending.filter((p) => matchesChoice(a, choice.state, p, word)),
      [pending[1]],
    );
  const cancel = await play(a, choice.state, 'cancel', operations());
  assert.deepEqual(cancel.state.pending, []);
  assert.deepEqual(cancel.state.positions, both.positions);
  const paid = (await play(a, choice.state, '2', operations())).state;
  assert.equal(paid.positions.ration.kind, 'offstage');
  assert.equal(paid.properties['dog.fed'], true);
  assert.equal(paid.positions.meat.kind, 'held');
  assert.deepEqual((await play(a, paid, 'feed dog', operations(op("feed", "dog")))).state, paid);
  assert.equal((await play(a, paid, 'north', operations())).state.location, 'bridge');
});

test('transfer policy rejects invalid sources and unsafe inference lists at load time', () => {
  for (const from of [true, 'anywhere', 'reachable', { location: 'missing' }]) {
    const a = bridge();
    Object.assign(a.interactions.find(({ verb }) => verb === 'throw')!.effects![0], { from });
    assert.throws(() => initialState(a), /throw\.effects\[0\]\.from/);
  }
  for (const inferFromInventory of [[], ['meat', 'meat'], ['meat', 'dog']]) {
    const a = twoFoods();
    Object.assign(a.interactions.find(({ verb }) => verb === 'feed')!.parameters!.item, { inferFromInventory });
    assert.throws(() => initialState(a), /feed\.parameters\.item\.inferFromInventory/);
  }
});

test('renamed objects, interactions and conditions retain the rules', async () => {
  const a = JSON.parse(
    JSON.stringify(bridge())
      .replaceAll('boulder', 'crate')
      .replaceAll('troll', 'chute')
      .replaceAll('throw', 'discard')
      .replaceAll('potion', 'tonic')
      .replaceAll('drink', 'use'),
  );
  const start = await run(a, arrive);
  const action = { kind: 'action', verb: 'discard', target: 'chute', parameters: { item: 'crate' } };
  assert.equal(resolveProposal(a, start, action).outcome, 'blocked');
  const strong = await run(a, [...arrive, fixtureTurn('take tonic', op("take", "tonic")), fixtureTurn('use tonic', op("use", "tonic"))]);
  assert.deepEqual(resolveProposal(a, strong, action).state.positions.crate, {
    kind: 'offstage',
  });
});
