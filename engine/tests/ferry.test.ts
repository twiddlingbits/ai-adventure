import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { briefing, initialState, play, scene, type Adventure } from '../index.ts';
import { action as op, operations, playTurn, turn as fixtureTurn, type TestTurn } from './operations.ts';
import { holds } from '../core/game.ts';

const load = (file: string) => JSON.parse(readFileSync(new URL('../../adventures/test/night-ferry/' + file + '.json', import.meta.url), 'utf8'));
const paths = {
  direct_pear: [
    fixtureTurn("take pear", op("take", "pear")),
    fixtureTurn("give pear to ferryman", op("pay", "ferryman", {"item":"pear"})),
    "east",
    fixtureTurn("ring bell", op("depart", "bell")),
  ],
  direct_bun: [
    fixtureTurn("take bun", op("take", "bun")),
    fixtureTurn("give bun to ferryman", op("pay", "ferryman", {"item":"bun"})),
    "east",
    fixtureTurn("ring bell", op("depart", "bell")),
  ],
  discovery_return: [
    fixtureTurn("take pear", op("take", "pear")),
    fixtureTurn("give pear to ferryman", op("pay", "ferryman", {"item":"pear"})),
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
    fixtureTurn("give pear to ferryman", op("pay", "ferryman", {"item":"pear"})),
    fixtureTurn("give bun to ferryman", op("pay", "ferryman", {"item":"bun"})),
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
  assert.deepEqual(paid.positions.pear, { kind: 'inside', container: 'ferryman' });
  assert.equal(paid.positions.bun.kind, 'held');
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
    state.positions.pear = { kind: 'held' };
    assert.match((await play(a, state, direction, {})).reply, /chain/);
  }
  a.locations[1].dark = 'The deck is dark.';
  deck.paths = { deck: { west: 'traveled' } };
  const dark = await play(a, deck, 'west', operations());
  assert.equal(dark.state.location, 'deck');
  assert.doesNotMatch(JSON.stringify(briefing(a,deck)) + dark.reply, /chain/);
});

test('a recipe reads the actual bowl contents, including a newly accepted ingredient', async () => {
  const a: Adventure = JSON.parse(JSON.stringify(ferry).replaceAll('ferryman','bowl')
    .replaceAll('pear','lemon').replaceAll('bun','lime').replaceAll('pay','mix'));
  a.objects.push({ id: 'orange', name: 'Orange', aliases: [], examination: 'Juicy.', portable: true, startingLocation: 'landing' });
  const effect = a.interactions[0].effect;
  if (effect?.type !== 'store') throw Error('Expected storage');
  effect.item = ['lemon','lime','orange'];
  const test = { stored: 'mix' };
  for (const fruit of effect.item) {
    const before = await walk([fixtureTurn('take ' + fruit, op('take', fruit))], a);
    assert.equal(holds(a,before,test),false);
    const mixed = (await play(a, before, 'give ' + fruit + ' to bowl', operations(op('mix', 'bowl', { item: fruit })))).state;
    assert.equal(holds(a,mixed,test),true);
    mixed.positions[fruit] = { kind: 'held' };
    assert.equal(holds(a,mixed,test),false);
  }
});

test('route blockers reject event costs, non-storage and redirected storage', () => {
  for (const stored of ['absent','depart']) {
    const a = structuredClone(ferry);
    a.locations[0].routes[0].blockers![0].if = [{ notStored: stored }];
    assert.throws(()=>initialState(a), /routes\.east\.blockers\[0\]\.if\[0\]\.notStored:/);
  }
  const a = structuredClone(ferry);
  Object.assign(a.locations[0].routes[0].blockers![0],{failureEvent:'A bell rings.'});
  assert.throws(()=>initialState(a), /routes\.east\.blockers\[0\]\.failureEvent:/);
  const redirected = structuredClone(ferry);
  Object.assign(redirected.interactions[0].effect!,{landing:{lost:true}});
  assert.throws(()=>initialState(redirected), /stored|landing/i);
});

test('a malformed storage declaration takes precedence over its dependent objective', () => {
  for (const effect of [undefined, null, {}, { type: 'staore' }]) {
    const a = structuredClone(ferry);
    Object.assign(a.interactions[0], { effect });
    assert.throws(() => initialState(a), /interactions\.pay\.effect/);
  }
});
