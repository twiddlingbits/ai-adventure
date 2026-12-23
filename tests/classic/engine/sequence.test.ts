import { hasCatalog, catalogJSON } from "../../../backend/shared/adventure-folder.mjs";
import assert from 'node:assert/strict';
import test from 'node:test';
import starter from '../../../authoring/classic/templates/starter.json' with { type: 'json' };
import tramData from '../../../adventures/classic/test/the-last-tram/adventure.json' with { type: 'json' };
import { briefing, initialState, maxActions, play, resolveProposal, type Adventure, type Evidence, type GameState } from '../../../engine/classic/index.ts';
import { action, operations, playTurn, turn, type TestTurn } from './operations.ts';

const tram = tramData as Adventure;
const cave = hasCatalog() ? catalogJSON("classic/the-hollow-that-answers/adventure.json") as Adventure : undefined;
async function run(adventure: Adventure, steps: TestTurn[], state = initialState(adventure)) {
  for (const step of steps) state = (await playTurn(adventure, state, step)).state;
  return state;
}
const take = action('take', 'token');
const pay = action('insert-fare', 'box');
const ring = action('ring', 'bell', { parameters: { count: 1 } });
const board = action('board', 'tram');
const ready = [turn('take token', take), 'east'];
const lit = [turn('take lamp', action('take', 'lamp')), turn('light lamp', action('light', 'lamp'))];
const wait = turn('wait', action('wait'));

test('a failed early route stops the order and a newly opened gate refreshes route vocabulary', async () => {
  const adventure = starter as Adventure;
  const start = initialState(adventure);
  assert.deepEqual(briefing(adventure, start).routes, []);
  const open = action('open', 'gate');
  await assert.rejects(play(adventure, start, 'Go south, then open the gate', operations(action('move', 'south'), open)));
  const blocked = await play(adventure, start, 'Go south, then open the gate', operations(action('move'), open));
  assert.equal(blocked.state.properties['gate.open'], false);
  assert.equal(blocked.event?.outcome, 'blocked');
  const reached = await play(adventure, start, 'Open the gate, then go south', {
    async converse({ briefing: before }, perform) {
      assert.equal(before.routes.length, 0);
      const opened = perform(open);
      assert.deepEqual(opened.briefing.routes.map(({ id }) => id), ['south']);
      assert.equal(perform(action('move', 'south')).result?.outcome, 'succeeded');
      return 'The gate swings open, and you step into the garden.';
    },
  });
  assert.equal(reached.state.location, 'garden');
  assert.equal(reached.state.won, false);
});

test('a unique bare bearing stays local and a colliding bearing reaches the Game Master', async () => {
  const start = initialState(tram);
  let called = 0;
  const gm = { async converse() { called++; return 'Which do you mean?'; } };
  assert.equal((await play(tram, start, 'e', gm)).state.location, 'platform');
  assert.equal(called, 0);
  const colliding = structuredClone(tram);
  colliding.objects.find(({ id }) => id === 'token')!.aliases.push('east');
  assert.equal((await play(colliding, initialState(colliding), 'east', gm)).state.location, start.location);
  for (const text of ['east?', 'east or west', 'east then look', '“east”'])
    assert.equal((await play(tram, start, text, gm)).state.location, start.location);
  assert.equal(called, 5);
});

test('travel offers the new room target and clears previous focus', async () => {
  const original = await run(tram, [turn('take token', take)]);
  assert.equal(briefing(tram, original).focus, 'token');
  const reached = await play(tram, original, 'Go east then examine the bell', {
    async converse({ briefing: before }, perform) {
      assert.ok(!before.objects.some(({ id }) => id === 'bell'));
      const arrived = perform(action('move', 'east'));
      assert.equal(arrived.briefing.focus, null);
      assert.ok(arrived.briefing.objects.some(({ id }) => id === 'bell'));
      assert.equal(perform(action('examine', 'bell')).result?.outcome, 'observed');
      return '';
    },
  });
  assert.equal(reached.state.location, 'platform');
  assert.equal(reached.state.focus, 'bell');
});

test('pickup survives a blocked or invalid second call without spending the fare', async () => {
  const floor = await run(tram, [...ready, turn('set it down', action('drop', 'token', { method: 'drop', destination: 'here' }))]);
  const text = 'Grab the coin and put it in the slot.';
  const success = await play(tram, floor, text, operations(take, pay));
  assert.deepEqual(success.state.positions.token, { kind: 'offstage' });
  assert.deepEqual(floor.positions.token, { kind: 'floor', location: 'platform' });
  assert.equal(success.event?.meaningful, true);
  const blocked = structuredClone(tram);
  blocked.interactions[0].blockers!.splice(1, 0, { if: [{ 'bell.ringCount': { '<': 'threshold' } }], text: 'The slot is jammed.' });
  const jammed = await play(blocked, floor, text, operations(take, pay));
  assert.equal(jammed.event?.outcome, 'blocked');
  assert.match(jammed.reply, /take the brass token.*jammed/);
  for (const target of ['unknown', 'bench']) {
    const failed = await play(tram, floor, text, operations(take, action('insert-fare', target)));
    assert.equal(failed.state.positions.token.kind, 'held');
    assert.doesNotMatch(failed.reply, /slides into the slot/);
  }
  const elsewhere = await run(tram, ['east']);
  await assert.rejects(play(tram, elsewhere, text, operations(take, pay)));
  assert.equal(elsewhere.positions.token.kind, 'initial');
});

test('clarification and cancellation preserve the pickup and do not queue the order suffix', async () => {
  const floor = await run(tram, [...ready, turn('set it down', action('drop', 'token', { method: 'drop', destination: 'here' }))]);
  const choice = await play(tram, floor, 'Pick up the coin and use it, then board', operations(
    take, { kind: 'clarify', options: [pay, ring] }, board,
  ));
  assert.equal(choice.event?.meaningful, true);
  assert.equal(choice.event?.outcome, 'clarify');
  assert.equal(choice.state.pending.length, 2);
  const cancelled = await play(tram, choice.state, 'cancel', {});
  assert.equal(cancelled.state.positions.token.kind, 'held');
  assert.deepEqual(cancelled.state.pending, []);
  const selected = await play(tram, choice.state, 'first', {});
  assert.equal(selected.state.positions.token.kind, 'offstage');
  assert.equal(selected.state.won, false);
});

test('a blocked boarding stops before another ring and a win stops before another move', async () => {
  const start = await run(tram, [...ready, turn('pay', pay)]);
  const stopped = await play(tram, start, 'Ring once, board, then ring again', operations(ring, board, ring));
  assert.equal(stopped.state.properties['bell.ringCount'], 1);
  assert.equal(stopped.event?.outcome, 'blocked');
  assert.equal(stopped.event?.meaningful, true);
  const win = await play(tram, stopped.state, 'Ring, board, then go west', operations(ring, board, action('move', 'west')));
  assert.equal(win.state.won, true);
  assert.equal(win.state.location, 'platform');
  const receipts: Evidence[] = [];
  const repeated = await play(tram, start, 'Ring and ring', {
    async converse(_input, perform) {
      receipts.push(perform(ring), perform(ring));
      return '';
    },
  });
  const counted = await play(tram, start, 'Ring twice', {
    async converse(_input, perform) {
      receipts.push(perform(action('ring', 'bell', { parameters: { count: 2 } })));
      return '';
    },
  });
  assert.deepEqual(receipts.map(r => r.result?.performedCount), [1, 1, 2]);
  assert.match(receipts[0].result!.observations[0], /hasn't moved/);
  assert.match(receipts[1].result!.observations[0], /glides up/);
  assert.match(receipts[2].result!.observations[0], /glides up/);
  assert.equal(repeated.state.properties['bell.ringCount'], counted.state.properties['bell.ringCount']);
  assert.match(repeated.reply, /hasn't moved.*glides up/);
  assert.doesNotMatch(counted.reply, /hasn't moved/);
  assert.match(counted.reply, /twice|\b2\b/i);
});

test('the operation limit and malformed operations cannot silently extend an order', async () => {
  const start = await run(tram, ready);
  const look = action('look');
  const cap = await play(tram, start, 'Look several times and pay', {
    async converse(_input, perform) {
      for (let i = 1; i <= maxActions; i++) assert.equal(perform(look).remaining.actions, maxActions - i);
      assert.throws(() => perform(pay));
      return '';
    },
  });
  assert.equal(cap.state.positions.token.kind, 'held');
  for (const invalid of [
    { kind: 'sequence', steps: [pay, ring] },
    { ...pay, state: {} },
    action('take', 'missing'),
  ]) {
    assert.throws(() => resolveProposal(tram, start, invalid), /invalid interpretation/);
    await assert.rejects(play(tram, start, 'Try the operation', {
      async converse(_input, perform) { perform(invalid); return ''; },
    }));
  }
});

test('fallback retains discoveries in order and preserves every verbatim clue', async t => {
  if (!cave) return t.skip("Requires the catalog checkout");
  const ledge = await run(cave, [...lit, turn('take notebook', action('take', 'notebook')), 'east']);
  const backlight = action('backlight', 'notebook');
  const echo = action('call', 'drip');
  const command = 'Hold the notebook to the lamp and call out.';
  const heard = await play(cave, ledge, command, {
    async converse(_input, perform) {
      assert.match(perform(backlight).result!.discovery!.observation, /two short marks/);
      assert.match(perform(echo).result!.discovery!.observation, /two short notes/);
      return 'Two short marks and a long one shine through. Two echoes and a longer one follow.';
    },
  });
  assert.match(heard.reply, /shine through/);
  const quoted = structuredClone(cave);
  for (const interaction of quoted.interactions) {
    const effect = interaction.effect;
    if (effect?.type === 'discover' && !effect.verbatim)
      interaction.effect = { type: 'discover', verbatim: true, text: effect.text };
  }
  for (const omit of [0, 1]) {
    const fallback = await play(quoted, ledge, command, {
      async converse(_input, perform) {
        const evidence = [perform(backlight), perform(echo)];
        return evidence[1 - omit].result!.literal!;
      },
    });
    assert.match(fallback.reply, /two short marks.*two short notes/);
    assert.deepEqual(fallback.state.clues, ['action:backlight', 'action:call']);
  }
});

test('an explicit performance can reveal the stone and a missing rhythm stops for a reply', async t => {
  if (!cave) return t.skip("Requires the catalog checkout");
  const vault = await run(cave, [...lit, 'east', 'east', wait, 'east']);
  const performed = await play(cave, vault, 'Tap short, short, long and take the stone', operations(
    action('perform', 'slab', { parameters: { beats: ['short', 'short', 'long'] } }), action('take', 'stone'),
  ));
  assert.equal(performed.state.properties['slab.open'], true);
  assert.equal(performed.state.positions.stone.kind, 'held');
  const pending = await play(cave, vault, 'Pull the lever and tap', operations(action('pull', 'lever'), action('perform', 'slab')));
  assert.equal(pending.event?.awaiting, 'perform@slab');
  assert.equal(pending.event?.meaningful, true);
  assert.equal(pending.state.properties['lever.pulled'], true);
  assert.equal(pending.state.attempts, undefined);
});

test('partial movement reports confirmed progress and the current resource reading', async t => {
  if (!cave) return t.skip("Requires the catalog checkout");
  const a = structuredClone(cave);
  const fuel = a.objects.find(({ id }) => id === 'lamp')!.properties!.fuel;
  assert.ok(typeof fuel === 'object' && fuel !== null);
  fuel.initial = 7;
  a.encounter!.arrival = { text: 'A rustle overhead.', interrupt: false };
  const start: GameState = await run(a, [...lit, 'east']);
  const reached = await play(a, start, 'Take the flask, go east and examine the bell', operations(
    action('take', 'flask'), action('move', 'east'), action('examine', 'bell'),
  ));
  assert.equal(reached.state.location, 'roost');
  assert.match(reached.reply, /Four units.*3\/20/);
});
