import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  initialState,
  play,
  scriptedGM,
  briefing,
  resolveProposal,
  type Action,
  type Adventure,
  type GameMaster,
  type GameState,
  type NarrationInput,
} from '../index.ts';

function story(path: string): Adventure {
  return JSON.parse(readFileSync(new URL('../../adventures/' + path + '/adventure.json', import.meta.url), 'utf8'));
}
const tram = story('test/the-last-tram');
const cave = story('catalog/the-hollow-that-answers');
async function run(a: Adventure, commands: string[], s = initialState(a)) {
  for (const command of commands) s = (await play(a, s, command, scriptedGM)).state;
  return s;
}
const ready = ['take token', 'east'];
const floor = [...ready, 'drop token'];
const lit = ['take lamp', 'light lamp'];

test('bare directions bypass interpretation but still resolve in order and get one narration', async () => {
  let replies = 0;
  const gm: GameMaster = {
    async interpret() {
      throw Error('Unexpected interpretation');
    },
    presentation: 'world',
    async narrate(input) {
      replies++;
      return { outcome: input.outcome, line: 'You follow the passage.' };
    },
  };
  const game = structuredClone(cave);
  game.rooms[0].routes[0].id = 'passage';
  game.rooms[1].routes[0].id = 'passage'; // West from the second room.
  const start = await run(game, lit);
  const reached = await play(game, start, 'East then east then east', gm);
  assert.equal(replies, 1);
  assert.equal(reached.state.room, 'roost');
  assert.equal(reached.state.supplies.lamp, 14);
  assert.match(reached.reply, /rustle.*haven't tried/i);
  assert.equal((await play(game, reached.state, 'w', gm)).state.room, 'ledge');
  const stop = await play(tram, initialState(tram), 'east then east', gm);
  assert.equal(stop.event?.outcome, 'blocked');
  assert.equal(stop.state.room, 'platform');
  assert.equal(replies, 3);
  for (const text of ['east or west', 'east?', 'east then look', 'east then east then east then east', '“east”']) {
    let asked = false;
    const result = await play(game, start, text, {
      async interpret() {
        asked = true;
        return { kind: 'unsupported' };
      },
    });
    assert.ok(asked, text);
    assert.equal(result.state.room, start.room);
  }
});
const held = { kind: 'held' },
  paid = { kind: 'inside', container: 'box' };
const action = (verb: string, target?: string): Action => ({ kind: 'action', verb, ...(target && { target }) });
const proposed = (value: unknown): GameMaster => ({
  async interpret() {
    return value;
  },
});
const pay = { text: 'pay', action: action('insert', 'box') };
const ring = { text: 'ring', action: action('ring', 'bell') };
const sequence = (...steps: unknown[]) => ({ kind: 'sequence', steps });

test('pickup and payment are checked one at a time against the latest state', async () => {
  const start = await run(tram, floor);
  const text = 'Grab the coin and put it in the slot.';
  const success = await play(tram, start, text, scriptedGM);
  assert.deepEqual(success.state.positions.token, paid);
  assert.deepEqual(start.positions.token, { kind: 'floor', room: 'platform' });
  assert.match(success.reply, /take the brass token.*slides into the slot/);
  assert.equal(success.event!.meaningful, true);
  const inaccessible = await run(tram, ['east']);
  const failed = await play(tram, inaccessible, text, scriptedGM);
  assert.deepEqual(failed.state.positions, inaccessible.positions);
  assert.doesNotMatch(failed.reply, /slides into the slot/);
  assert.equal(failed.event!.meaningful, false);
  const blocked = structuredClone(tram);
  blocked.interactions[0].requires.unshift({ if: { complete: 'calls' }, otherwise: 'The slot is jammed.' });
  const jammed = await play(blocked, start, text, scriptedGM);
  assert.deepEqual(jammed.state.positions.token, held);
  assert.match(jammed.reply, /take the brass token.*jammed/);
  assert.equal(jammed.event!.outcome, 'blocked');
  assert.equal(jammed.event!.meaningful, true);
  const bad = 'put it beside the slot';
  for (const gm of [
    scriptedGM,
    proposed(sequence({ text: 'Grab the coin', action: action('take', 'token') }, { text: bad, action: pay.action })),
  ]) {
    const result = await play(tram, start, 'Grab the coin and ' + bad, gm);
    assert.deepEqual(result.state.positions.token, held);
    assert.match(result.reply, /still have/);
  }
  assert.deepEqual((await run(tram, ['take token and drop it'])).positions.token, {
    kind: 'floor',
    room: 'waiting-room',
  });
});

test('travel clears focus but the only carried item is unambiguous', async () => {
  const s = await run(tram, ready);
  assert.equal(briefing(tram, s).focus, null);
  const two = structuredClone(tram);
  two.objects.push({ ...two.objects.find((o) => o.id === 'token')!, id: 'ticket', name: 'Ticket', aliases: [] });
  const many = await run(two, ['take ticket', ...ready]);
  for (const gm of [scriptedGM, proposed({ ...pay.action, item: 'token' })]) {
    assert.deepEqual((await play(tram, s, 'put it in the slot', gm)).state.positions.token, paid);
    assert.deepEqual((await play(two, many, 'put it in the slot', gm)).state.positions, many.positions);
  }
  assert.deepEqual((await run(tram, ['take token, go east, then put it in the slot'])).positions.token, paid);
  const travel = await play(tram, initialState(tram), 'Go east and examine the bell', scriptedGM);
  assert.equal(travel.state.room, 'platform');
  assert.equal(travel.event!.outcome, 'clarify');
  assert.equal(travel.event!.meaningful, true);
  assert.equal(travel.event!.awaiting, undefined);
  assert.match(travel.reply, /haven't tried.*examine the bell.*\?/);
  assert.deepEqual(travel.state.clues, []);
  const hidden = await play(
    tram,
    initialState(tram),
    'Go east and examine the bell',
    proposed(
      sequence(
        { text: 'Go east', action: action('move', 'east') },
        { text: 'examine the bell', action: action('examine', 'bell') },
      ),
    ),
  );
  assert.equal(hidden.state.room, 'waiting-room');
});

test('partial progress survives failure, clarification and cancellation without queuing suffixes', async () => {
  const s = await run(tram, floor);
  const choice = await play(tram, s, 'take token and use it then board', scriptedGM);
  assert.equal(choice.event!.meaningful, true);
  assert.equal(choice.event!.outcome, 'clarify');
  assert.equal(choice.state.pending.length, 2);
  assert.equal(choice.event!.awaiting, undefined);
  assert.deepEqual((await run(tram, ['cancel'], choice.state)).positions.token, held);
  const selected = await run(tram, ['first'], choice.state);
  assert.deepEqual(selected.positions.token, paid);
  assert.equal(selected.won, false);
  const stopped = await play(tram, selected, 'ring once and board and ring again', scriptedGM);
  assert.equal(stopped.state.counters.calls, 1);
  assert.equal(stopped.event!.outcome, 'blocked');
  assert.equal(stopped.event!.meaningful, true);
  const win = await play(tram, stopped.state, 'ring then board then go west', scriptedGM);
  assert.equal(win.state.won, true);
  assert.equal(win.state.room, 'platform');
  assert.doesNotMatch(win.reply, /waiting room/i);
  const repeated = await play(tram, selected, 'ring and ring', scriptedGM);
  assert.equal(repeated.state.counters.calls, 2);
  assert.equal(repeated.reply.match(/rings once/g)?.length, 2);
  const truncated = await play(tram, selected, 'Ring and ring', proposed(ring.action));
  assert.deepEqual(truncated.state, selected);
  assert.match(truncated.reply, /\?/);
});

test('coverage, structure and speech checks apply before any effects', async () => {
  const s = await run(tram, ready);
  for (const invalid of [
    sequence(pay),
    sequence(pay, ring, pay, ring),
    sequence(pay, { text: 'ring' }),
    sequence(pay, { ...ring, state: {} }),
    sequence(pay, { ...ring, action: { kind: 'hint' } }),
    sequence(pay, { ...ring, action: sequence(pay, ring) }),
    sequence(pay, { ...ring, action: action('ring', 'missing') }),
  ])
    assert.throws(() => resolveProposal(tram, s, invalid), /invalid interpretation/);
  for (const text of [
    'ring and pay',
    'pay and drop the token and ring',
    'pay and ring and board',
    'pay and ring and ring and board',
    'pay or ring',
    'pay without the token and ring',
    'pay and HINT SOLUTION',
    'Could I pay and ring?',
    'I say “pay and ring”',
    'pay and ring?',
    'if I pay and ring',
    'pay and ring or board',
  ]) {
    const turn = await play(tram, s, text, proposed(sequence(pay, ring)));
    assert.deepEqual(turn.state, s, text);
    assert.match(turn.reply, /\?/, text);
  }
  for (const text of [
    'pay and ring and ring and board',
    'pay and HINT SOLUTION',
    'pay without the token and ring',
    'pay and ring?',
    'I say “pay and ring”',
  ]) {
    assert.deepEqual((await play(tram, s, text, scriptedGM)).state.positions, s.positions, text);
  }
});

test('one interpretation and one narration cover all steps, with checked counts and fallback', async () => {
  let calls = 0;
  const seen: NarrationInput[] = [];
  const gm: GameMaster = {
    presentation: 'world',
    async interpret() {
      calls++;
      return sequence(
        pay,
        { ...ring, text: 'ring twice', action: { ...ring.action, count: 1 } },
        { text: 'board', action: action('board', 'tram') },
      );
    },
    async narrate(input) {
      seen.push(input);
      throw new Error('timeout');
    },
  };
  const turn = await play(tram, await run(tram, ready), 'pay; ring twice and board', gm);
  assert.equal(calls, 1);
  assert.equal(seen.length, 1);
  assert.deepEqual(
    seen[0].steps?.map((s) => s.action),
    ['insert', 'ring', 'board'],
  );
  assert.equal(seen[0].briefing.scene.won, true);
  assert.match(turn.reply, /slides.*rings twice.*aboard/i);
  assert.equal(turn.state.won, true);
});

test('evidence and all required literals survive travel and a narrator omitting either clue', async () => {
  const lamp = await play(cave, initialState(cave), 'Take the lamp and light it', scriptedGM);
  assert.deepEqual(lamp.state.positions.lamp, held);
  assert.equal(lamp.state.switches.lamp, true);
  const east = await play(cave, lamp.state, 'read the notebook by lamplight and walk east', scriptedGM);
  assert.equal(east.state.room, 'ledge');
  assert.match(east.reply, /two short marks.*narrow ledge/i);
  assert.match((await play(cave, east.state, 'journal', scriptedGM)).reply, /two short marks/);
  const ledge = await run(cave, [...lit, 'take notebook', 'east']);
  for (const omit of [0, 1]) {
    const turn = await play(cave, ledge, 'hold notebook to the lamp and call out', {
      ...scriptedGM,
      presentation: 'world',
      async narrate(input) {
        return { outcome: input.outcome, line: input.steps![1 - omit].literal };
      },
    });
    assert.match(turn.reply, /two short marks.*two short notes/);
    assert.deepEqual(turn.state.clues, ['action:backlight', 'action:call']);
    assert.equal(turn.event!.meaningful, true);
  }
  const vault = await run(cave, ['east', 'wait', 'east'], ledge);
  const rhythm = await play(cave, vault, 'tap two short notes and one long note and take the stone', scriptedGM);
  assert.equal(rhythm.state.switches.slab, true);
  assert.deepEqual(rhythm.state.positions.stone, { kind: 'initial' });
  assert.match(rhythm.reply, /stonewings.*haven't tried.*take the stone/i);
  assert.deepEqual((await run(cave, ['take the stone'], rhythm.state)).positions.stone, held);
  assert.equal((await run(cave, ['tap short, short, long'], vault)).switches.slab, true);
});

test('even an overeager interpreter cannot turn speech, questions or alternatives into an order', async () => {
  const paid = await run(tram, [...ready, 'pay']);
  for (const [first, last] of [
    ["'ring twice", "board'"],
    ['I shout ‘ring twice', 'board’'],
    ['I shout ring twice', 'board'],
    ['ring twice', 'don’t board'],
    ['ring twice', "don't board"],
    ['ring twice', 'never board'],
    ['did I ring twice', 'board'],
    ['ring twice', 'HINT SOLUTION'],
    ['could I ring twice', 'board'],
  ]) {
    const gm = proposed(sequence({ ...ring, text: first }, { text: last, action: action('board', 'tram') }));
    const text = first + ' and ' + last;
    const result = await play(tram, paid, text, gm);
    assert.deepEqual(result.state, paid, text);
  }
  const vault = await run(cave, [...lit, 'east', 'east', 'wait', 'east']);
  const performance = proposed({ ...action('perform', 'slab'), beats: ['short', 'short', 'long'] });
  for (const gm of [scriptedGM, performance]) {
    assert.equal((await play(cave, vault, 'tap twice quickly or once slowly', gm)).state.switches.slab, false);
    assert.equal((await play(cave, vault, 'tap twice quickly and tap once slowly', gm)).state.switches.slab, true);
    const answer = await play(cave, vault, 'shout twice quickly and once slowly', gm);
    assert.equal(answer.state.switches.slab, true);
  }
});

test('skipped actions stay outside narration and open questions name only the missing verb', async () => {
  const s = await run(tram, ready);
  let observed: NarrationInput | undefined;
  const voice: GameMaster = {
    ...scriptedGM,
    presentation: 'world',
    async narrate(input) {
      observed = input;
      return { outcome: input.outcome, line: 'A click.' };
    },
  };
  for (const gm of [scriptedGM, voice]) {
    const missed = await play(tram, s, 'ring and pay', gm);
    assert.match(missed.reply, /click.*haven't tried.*pay/i);
    assert.equal(missed.event!.meaningful, false);
  }
  assert.equal(observed!.steps?.length, 1);
  assert.doesNotMatch(observed!.consequence, /haven't tried/);
  const unclear = await play(tram, s, 'pay and examine', scriptedGM);
  assert.equal(unclear.event!.awaiting, 'examine');
  const vault = await run(cave, [...lit, 'east', 'east', 'wait', 'east']);
  const performance = await play(cave, vault, 'pull lever and tap', scriptedGM);
  assert.equal(performance.event!.awaiting, 'perform');
  assert.equal(performance.event!.meaningful, true);
  assert.equal(performance.state.switches.lever, true);
  assert.equal(performance.state.attempts, undefined);
});
