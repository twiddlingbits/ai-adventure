import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { briefing, initialState, play, scene, type Adventure } from '../../../engine/classic/index.ts';
import { action as op, operations, playTurn, turn as fixtureTurn, type TestTurn } from './operations.ts';
import { holds } from '../../../engine/classic/core/game.ts';

const load = (file: string) => JSON.parse(readFileSync(new URL('../../../adventures/classic/test/night-ferry/' + file + '.json', import.meta.url), 'utf8'));
const paths = {
  direct_pear: [
    fixtureTurn("take pear", op("take", "pear")),
    fixtureTurn("give pear to ferryman", op("pay", "ferryman", { parameters: { item: 'pear' } })),
    "east",
    fixtureTurn("ring bell", op("depart", "bell")),
  ],
  direct_bun: [
    fixtureTurn("take bun", op("take", "bun")),
    fixtureTurn("give bun to ferryman", op("pay", "ferryman", { parameters: { item: 'bun' } })),
    "east",
    fixtureTurn("ring bell", op("depart", "bell")),
  ],
  discovery_return: [
    fixtureTurn("take pear", op("take", "pear")),
    fixtureTurn("give pear to ferryman", op("pay", "ferryman", { parameters: { item: 'pear' } })),
    "east",
    fixtureTurn("examine chart", op("examine", "chart")),
    "down",
    "east",
    fixtureTurn("ring bell", op("depart", "bell")),
  ],
  blocked: [
    "east",
  ],
  ambiguous: [
    fixtureTurn("take pear", op("take", "pear")),
    fixtureTurn("take bun", op("take", "bun")),
    fixtureTurn("offer snack", op("pay", "ferryman")),
    "1",
  ],
  repeat_payment: [
    fixtureTurn("take pear", op("take", "pear")),
    fixtureTurn("take bun", op("take", "bun")),
    fixtureTurn("give pear to ferryman", op("pay", "ferryman", { parameters: { item: 'pear' } })),
    fixtureTurn("give bun to ferryman", op("pay", "ferryman", { parameters: { item: 'bun' } })),
  ],
};
const ferry: Adventure = load('adventure');

async function walk(commands: TestTurn[], a = ferry) {
  let state = initialState(a);
  for (const text of commands) state = (await playTurn(a, state, text)).state;
  return state;
}

test('either fare wins and a detour never ends the crossing prematurely', async () => {
  for (const path of [paths.direct_pear, paths.direct_bun, paths.discovery_return]) {
    const deck = await walk(path.slice(0,-1));
    assert.equal(deck.location, 'deck');
    assert.equal(deck.won, false);
    assert.equal((await play(ferry, deck, 'ring bell', operations(op("depart", "bell")))).state.won, true);
  }
  const paid = await walk(paths.ambiguous);
  assert.deepEqual(paid.positions.pear, { kind: 'offstage' });
  assert.equal(paid.positions.bun.kind, 'held');
  assert.equal(paid.properties['ferryman.paid'], true);
  assert.deepEqual((await walk(paths.repeat_payment)).positions, paid.positions);
});

test('a visible blocked exit stops an order, a secret route stays out of the briefing until discovery', async () => {
  const start = initialState(ferry);
  assert.deepEqual(scene(ferry, start).exits, ['East onto the ferry (blocked)']);
  const blocked = await play(ferry, start, 'Cross and then pick up a pear', {
    async converse({ briefing: b }, perform) {
      assert.match(b.routes[0].blocked!, /chain/);
      const result = perform({ kind: 'action', verb: 'move', target: 'east' });
      assert.equal(result.stop, 'blocked');
      assert.equal(result.result?.outcome, 'blocked');
      assert.throws(() => perform({ kind: 'action', verb: 'take', target: 'pear' }));
      return 'The chain blocks you.';
    },
  });
  assert.deepEqual(blocked.state, start);
  assert.match((await playTurn(ferry, start, paths.blocked[0])).reply, /chain/);
  const deck = await walk(paths.discovery_return.slice(0,3));
  assert.doesNotMatch(JSON.stringify(briefing(ferry, deck)), /service steps|shortcut/);
  const read = await play(ferry, deck, 'examine chart', operations(op("examine", "chart")));
  assert.deepEqual(briefing(ferry,read.state).routes.map(r=>r.id), ['west','shortcut']);
  assert.equal((await play(ferry, read.state, 'down', operations())).state.location, 'landing');
});

test('both faces share the same current obstruction even when relocked in the dark', async () => {
  const a = structuredClone(ferry);
  a.locations[1].routes[0].blockers = a.locations[0].routes[0].blockers;
  const paid = await walk(paths.direct_pear.slice(0,2), a);
  const deck = structuredClone((await play(a, paid, 'east', operations())).state);
  for (const [state, direction] of [[paid, 'east'], [deck, 'west']] as const) {
    assert.equal(briefing(a,state).routes[0].blocked, undefined);
    state.properties['ferryman.paid'] = false;
    assert.match((await play(a, state, direction, {})).reply, /chain/);
  }
  a.locations[1].dark = 'The deck is dark.';
  deck.paths = { deck: { west: 'traveled' } };
  const dark = await play(a, deck, 'west', operations());
  assert.equal(dark.state.location, 'deck');
  assert.doesNotMatch(JSON.stringify(briefing(a,deck)) + dark.reply, /chain/);
});

test('an explicit unavailable bun does not spend a carried pear', async () => {
  const state = await walk(paths.direct_pear.slice(0, 1));
  const attempt = await play(ferry, state, 'Pay with a bun', operations(op('pay', 'ferryman', { parameters: { item: 'bun' } })));
  assert.match(attempt.reply, /need the bun in hand/i);
  assert.deepEqual(attempt.state.attempts, { id: 'pay', count: 1 });
  assert.deepEqual(attempt.state.positions, state.positions);
  assert.equal(attempt.state.properties['ferryman.paid'], false);

  const paid = await walk(paths.direct_pear.slice(0, 2));
  const repeat = await play(ferry, paid, 'Pay the fare again', operations(op('pay', 'ferryman')));
  assert.match(repeat.reply, /already accepted a snack/);
  assert.deepEqual(repeat.state.positions, paid.positions);
});

test('a recipe reads the actual bowl contents, including a newly accepted ingredient', async () => {
  const a = structuredClone(ferry);
  const fruits = ['lemon', 'lime', 'orange'];
  a.objects.push(
    { id: 'bowl', name: 'Bowl', aliases: [], examination: 'A mixing bowl.', startingLocation: 'landing',
      container: { access: 'depositOnly', accepts: fruits, capacity: 3 } },
    ...fruits.map(id => ({ id, name: id, aliases: [], examination: 'Juicy.', portable: true, startingLocation: 'landing' })),
  );
  for (const fruit of fruits) {
    const condition = { item: fruit, inside: 'bowl' };
    const before = await walk([fixtureTurn('take ' + fruit, op('take', fruit))], a);
    assert.equal(holds(a, before, condition), false);
    const mixed = (await play(a, before, 'put ' + fruit + ' in bowl', operations(op('put', 'bowl', { parameters: { item: fruit } })))).state;
    assert.equal(holds(a, mixed, condition), true);
    mixed.positions[fruit] = { kind: 'held' };
    assert.equal(holds(a, mixed, condition), false);
  }
});

test('route blockers reject event costs and legacy storage predicates', () => {
  const a = structuredClone(ferry);
  Object.assign(a.locations[0].routes[0].blockers![0], { failureEvent: 'A bell rings.' });
  assert.throws(() => initialState(a), /routes\.east\.blockers\[0\]\.failureEvent:/);

  for (const predicate of ['stored', 'notStored']) {
    const obsolete = structuredClone(ferry);
    Object.assign(obsolete.locations[0].routes[0].blockers![0], { if: { [predicate]: 'pay' } });
    assert.throws(() => initialState(obsolete), /routes\.east\.blockers\[0\]\.if/);
  }
});

test('a malformed transfer declaration reports the affected action', () => {
  for (const effect of [null, {}, { type: 'store', item: 'pear' }, { type: 'moveObject', objectId: 'parameters.item' }]) {
    const a = structuredClone(ferry);
    const pay = a.interactions.find(({ verb }) => verb === 'pay')!;
    delete pay.effects;
    Object.assign(pay, { effect });
    assert.throws(() => initialState(a), /interactions\.pay\.effect/);
  }
});
