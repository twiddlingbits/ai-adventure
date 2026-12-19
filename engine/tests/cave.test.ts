import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { initialState, briefing, scene, scriptedGM, play, resolveProposal } from '../index.ts';
import type { Adventure, GameMaster, GameState, NarrationInput } from '../index.ts';
import { flashlight, chest } from './lighting.ts';

function data(path: string) {
  return JSON.parse(readFileSync(new URL('../../' + path, import.meta.url), 'utf8'));
}
const folder = 'adventures/catalog/the-hollow-that-answers/';
const cave: Adventure = data(folder + 'adventure.json');
const routes: Record<'echo' | 'notebook', string[]> = data(folder + 'commands.json');
const tram: Adventure = data('adventures/test/the-last-tram/adventure.json');
const lit = ['take lamp', 'light lamp'];
const crossing = ['east', 'wait', 'east'];
const vault = [...lit, 'east', ...crossing];
const walkHome = ['west', 'wait', 'west', 'west'];
const noSpoiler = /two short|short.{0,10}short|"sequence"|beats":\s*\[|switches|requires|effect"/i;

async function run(commands: string[], game = cave, state = initialState(game)) {
  for (const command of commands) state = (await play(game, state, command, scriptedGM)).state;
  return state;
}
const restore = (s: GameState): GameState => JSON.parse(JSON.stringify(s));

test('the way back survives a long conversation and a wrong guess could never reverse it', async () => {
  for (const [path, expected, label] of [
    [[...vault, 'west'], 'vault', 'East to the vault'],
    [[...lit, 'east', 'east'], 'ledge', 'West to the ledge'],
  ] as const) {
    const danger = await run([...path, 'south', 'look', 'inventory', 'journal']);
    assert.equal(danger.encounter?.stage, 'alert');
    assert.ok(briefing(cave, danger).scene.description.includes('came in · ' + label));
    const gm = {
      async interpret() {
        throw Error('Retreat must not need interpretation');
      },
    };
    for (const command of ['go back the way I came', 'retreat', 'back', 'retrace my steps']) {
      const safe = await play(cave, danger, command, ['retreat', 'back'].includes(command) ? gm : scriptedGM);
      assert.equal(safe.state.location, expected);
      assert.ok(!safe.state.lost);
    }
    assert.equal((await run(['go back?'], cave, danger)).location, 'roost');
    assert.equal((await run(['go back?!'], cave, danger)).location, 'roost');
  }
});

test('both routes return the stone to daylight with a single independent discovery', async () => {
  for (const route of ['echo', 'notebook'] as const) {
    let s = initialState(cave);
    const seen: NarrationInput[] = [];
    const gm: GameMaster = {
      ...scriptedGM,
      presentation: 'world',
      async narrate(input) {
        seen.push(input);
        const line =
          route === 'echo'
            ? 'Two clipped notes return, then a drawn-out third. The bend swallows the sound.'
            : 'Light shines through two small dashes followed by a longer one.';
        return { outcome: input.outcome, line: input.discovery ? line : 'No new evidence.' };
      },
    };
    let discovery = 0;
    for (const text of routes[route]) {
      assert.equal(s.won, false);
      if (!s.clues.length) assert.doesNotMatch(JSON.stringify(briefing(cave, s)), noSpoiler);
      const turn = await play(cave, s, text, gm);
      if (turn.state.clues.length > s.clues.length) {
        discovery++;
        const input = seen.at(-1)!;
        const fact = input.discovery!.observation;
        assert.match(
          fact,
          route === 'echo' ? /two short notes and one long note/ : /two short marks and one long mark/,
        );
        assert.equal(input.literal, undefined);
        assert.match(turn.reply, route === 'echo' ? /clipped notes/ : /small dashes/);
        assert.ok(turn.event!.changed.includes(fact));
        assert.deepEqual(briefing(cave, turn.state).knownClues, [fact]);
        assert.deepEqual(briefing(cave, restore(s)).knownClues, []);
      } else if (!s.clues.length) assert.doesNotMatch(JSON.stringify(seen.at(-1)), noSpoiler);
      s = turn.state;
    }
    assert.equal(discovery, 1);
    assert.deepEqual(s.positions.stone, { kind: 'held' });
    assert.equal(s.location, 'hut');
    assert.equal(s.switches.lever, route === 'echo');
    assert.equal(s.won, true);
  }
});

test('discovery text must have an unambiguous purpose', () => {
  for (const fields of [
    {},
    { observation: '  ' },
    { literal: 'X', observation: 'Y' },
    { clue: 'X' },
    { observation: 'X', guidance: '' },
  ]) {
    const story = structuredClone(cave);
    Object.assign(
      story.interactions.find((i) => i.id === 'call')!,
      { effect: { type: 'discover', ...fields } },
    );
    assert.throws(() => initialState(story), /call.effect/);
  }
});

test('a glowing treasure allows a return for supplies and a second trip before signing', async () => {
  const game = structuredClone(cave);
  game.objects[0].supply!.start = 7;
  const vaultWithStone = await run([...vault, 'tap short short long', 'take stone'], game);
  assert.equal(vaultWithStone.supplies.lamp, 1);
  const roost = await play(game, vaultWithStone, 'west', scriptedGM);
  assert.equal(roost.state.supplies.lamp, 0);
  assert.match(roost.reply, /light still comes from the sunstone/i);
  assert.ok(!briefing(game, roost.state).dark);
  const hut = await run(['wait', 'west', 'west'], game, roost.state);
  assert.equal(hut.location, 'hut');
  assert.ok(!hut.won);
  assert.match(scene(game, hut).objective, /sign.*register/i);
  const supplied = await run(['refill lamp', 'take notebook'], game, hut);
  assert.equal(supplied.supplies.lamp, 16);
  assert.ok(!supplied.won);
  const second = await run(
    ['east', 'east', 'wait', 'south', 'wrap cricket', 'take cricket', 'north', 'wait', 'west', 'west'],
    game,
    supplied,
  );
  assert.ok(!second.won);
  assert.equal(second.score, undefined);
  const scored = await run(['sign register'], game, second);
  assert.equal(scored.score, 15);
  assert.doesNotMatch(scene(game, scored).description, /still open/);
  assert.equal((await run(['sign register'], game, hut)).score, 10);
  assert.equal((await run(['sign register'], game)).won, false);
});

test('a surviving light source stays attached to an intermediate travel step', async () => {
  const game = structuredClone(cave);
  game.objects[0].supply!.start = 9;
  const start = await run([...vault, 'tap short short long', 'take stone', 'west', 'wait'], game);
  let seen: NarrationInput | undefined;
  const result = await play(game, start, 'west and west', {
    ...scriptedGM,
    presentation: 'world',
    async narrate(input) {
      seen = input;
      throw Error('timeout');
    },
  });
  assert.equal(result.state.location, 'hut');
  assert.match(seen!.steps![0].notices!.join(' '), /light still comes from the sunstone/i);
  assert.match(result.reply, /light still comes from the sunstone.*survey hut/i);
});

test('a drip can be heard in darkness and a directed voice can divert the flock', async () => {
  const game = structuredClone(cave);
  game.objects[0].supply!.start = 2;
  const dark = await run([...lit, 'east', 'east'], game);
  assert.ok(briefing(game, dark).dark);
  assert.match(scene(game, dark).description, /drowns out your footsteps/);
  assert.doesNotMatch(scene(game, dark).description, /ears swing|ceiling/);
  const ledge = await run([...lit, 'east']);
  assert.equal((await run(['shout'], cave, ledge)).encounter!.place, 'roost');
  const home = await run(['east'], cave, ledge);
  for (const words of ['whistle south', 'yell down the tunnel toward the pool']) {
    assert.equal((await run([words], cave, home)).encounter!.place, 'pool');
  }
  assert.equal((await run(['yell toward the ledge'], cave, home)).encounter!.place, 'roost');
});

test('daylight, ordinary examination and a lamp elsewhere never reveal the notebook clue', async () => {
  for (const commands of [
    ['read notebook'],
    ['hold notebook up to lamp'],
    [...lit, 'read the page'],
    [...lit, 'east', 'drop lamp', 'west', 'hold page to lamp'],
  ]) {
    const s = await run(commands);
    assert.deepEqual(s.clues, []);
    assert.doesNotMatch(JSON.stringify(briefing(cave, s)), noSpoiler);
  }
  const read = await play(cave, initialState(cave), 'read notebook', scriptedGM);
  assert.match(read.reply, /pinpricks/i);
  assert.doesNotMatch(JSON.stringify(briefing(cave, read.state)), /vault|release lever|perform/i);
});

test('offline broad verbs need a target while complete phrases and calls work in context', async () => {
  const hut = await run(lit);
  for (const text of ['hold my breath', 'raise a fist', 'hold', 'shine my shoes']) {
    const turn = await play(cave, hut, text, scriptedGM);
    assert.deepEqual(turn.state.clues, [], text);
    assert.doesNotMatch(turn.reply, noSpoiler);
  }
  const focused = await run(['examine notebook'], cave, hut);
  for (const text of ['raise the page to the lamp', 'hold it up to the lamp', 'read by lamplight'])
    assert.deepEqual((await run([text], cave, focused)).clues, ['action:backlight'], text);
  const ledge = await run(['east'], cave, hut);
  assert.deepEqual((await run(['shout across the hollow'], cave, ledge)).clues, ['action:call']);
  const below = await run(crossing, cave, ledge);
  for (const text of ['pull my coat tighter', 'tug my sleeve', 'yank it'])
    assert.equal((await run([text], cave, below)).switches.lever, false, text);
  assert.equal((await run(['examine handle', 'pull it'], cave, below)).switches.lever, true);
  const dark = await run(['extinguish lamp'], cave, below);
  for (const state of [below, dark]) {
    const turn = await play(cave, state, 'strike a light', scriptedGM);
    assert.equal(turn.event?.action, 'light');
    assert.equal(turn.state.switches.lamp, true);
  }
});

test('only a performed sequence frees the stone and a first guess works without either clue', async () => {
  const s = await run(vault);
  const attempt = { kind: 'action', verb: 'perform', target: 'slab' };
  for (const beats of [[], ['rest'], Array(33).fill('short'), 2])
    assert.throws(() => resolveProposal(cave, s, { ...attempt, beats }), /invalid interpretation/);
  assert.throws(
    () => resolveProposal(cave, s, { ...attempt, verb: 'pull', beats: ['short'] }),
    /invalid interpretation/,
  );
  for (const text of [
    'tap short long',
    '. - .',
    'I say “. . -”',
    'sing one long and two short notes',
    'ring short short long long',
    'tap',
    'tap the pattern',
    'solve it for me',
    'I already sang the notes',
    'Could I tap two quick notes and one long note?',
    'I say “tap short short long”',
  ]) {
    const turn = await play(cave, s, text, scriptedGM);
    assert.equal(turn.state.switches.slab, false, text);
    assert.deepEqual((await run(['take sunstone'], cave, turn.state)).positions.stone, { kind: 'initial' });
    assert.doesNotMatch(turn.reply, noSpoiler);
  }
  for (const text of [
    'two quick taps and one slow one',
    'sing short short long',
    'ring twice quickly and once slowly',
    'shout two quick calls and a long one',
    'short short long',
    '. . –',
  ]) {
    const won = await run([text, 'take sunstone', text, 'take sunstone', ...walkHome, 'sign register'], cave, s);
    assert.equal(won.won, true, text);
    assert.deepEqual(won.clues, []);
    assert.deepEqual(scene(cave, won).inventory, ['Brass lamp (lit, 7/16 fuel)', 'Sunstone (glowing, lights the way)']);
  }
  const alternate = structuredClone(cave);
  const effect = alternate.interactions.find((i) => i.id === 'perform')!.effect;
  assert.ok(effect.type === 'switch' && effect.sequence);
  effect.sequence.beats = ['long', 'short'];
  assert.equal((await run(['tap short short long'], alternate, s)).switches.slab, false);
  assert.equal((await run(['tap long short'], alternate, s)).switches.slab, true);
});

test('a partial local match cannot replace the interpreter’s ordered performance', async () => {
  const s = await run(vault);
  const perform = (beats: string[]) => ({
    async interpret() {
      return { kind: 'action', verb: 'perform', target: 'slab', beats };
    },
  });
  const right = await play(
    cave,
    s,
    'I tap twice quickly, then sustain the last note',
    perform(['short', 'short', 'long']),
  );
  assert.equal(right.state.switches.slab, true);
  const wrong = await play(
    cave,
    s,
    'tap two short then long then hold the final note again',
    perform(['short', 'short', 'long', 'long']),
  );
  assert.equal(wrong.state.switches.slab, false);
  assert.match(wrong.reply, /thud/);
});

test('a look gives the current grip and inspection adds permanent details before and after release', async () => {
  const held = await run(vault);
  const free = await run(['tap short short long'], cave, held);
  for (const s of [held, free]) {
    const look = await play(cave, s, 'look', scriptedGM);
    const close = await play(cave, s, 'examine sunstone', scriptedGM);
    assert.doesNotMatch(look.reply, /fine seams/i);
    assert.match(close.reply, /fine seams/i);
    for (const text of [look.reply, close.reply]) {
      assert.match(text, s === held ? /claws grip/i : /warm light/i);
      assert.doesNotMatch(text, s === held ? /warm light/i : /claws grip/i);
    }
  }
  for (const commands of [['east'], ['take token', 'east', 'pay', 'ring twice']]) {
    const s = await run(commands, tram);
    const inspected = await play(tram, s, 'inspect tram', scriptedGM);
    assert.match(inspected.reply, /single cable/);
    assert.match(inspected.reply, commands.length === 1 ? /stationary/ : /doors open/);
    if (commands.length > 1) assert.doesNotMatch(inspected.reply, /stationary|far side/);
  }
});

test('knowing a destination does not reveal a second route in darkness', async () => {
  const story = structuredClone(cave);
  story.objects.find((o) => o.id === 'lamp')!.supply!.start = 1;
  story.locations
    .find((r) => r.id === 'ledge')!
    .routes.push({ id: 'north', label: 'North by a hidden bridge', aliases: ['north', 'n'], to: 'hut' });
  const dark = await run([...lit, 'east'], story);
  assert.deepEqual(scene(story, dark).exits, ['West to the hut']);
  assert.equal((await run(['n'], story, dark)).location, 'ledge');
  assert.equal((await run(['w'], story, dark)).location, 'hut');
});

test('a dark roost explains lost visibility without confirming or denying unseen passages', async () => {
  const here = await run([...lit, 'east', 'east']);
  const dark = await run(['turn off lamp'], cave, here);
  assert.equal(briefing(cave, dark).dark, true);
  assert.ok(scene(cave, dark).exits.includes('East to the vault (remembered)'));
  const resumed = restore(await run(['look', 'journal', 'look', 'inventory'], cave, dark));
  assert.match((await play(cave, resumed, 'e', scriptedGM)).reply, /remember.*dark/i);
  for (const text of ['e', 'east', 'north', 'go east']) {
    const turn = await play(cave, dark, text, scriptedGM);
    assert.match(turn.reply, /too dark/i);
    assert.doesNotMatch(turn.reply, /no exit|wall/i);
    if (text === 'north') assert.doesNotMatch(turn.reply, /remember|vault/i);
    else assert.match(turn.reply, /remember.*east/i);
    assert.deepEqual(turn.state, dark);
  }
  assert.equal((await run(['w'], cave, dark)).location, 'ledge');
  assert.equal((await run(['light lamp', 'wait', 'e'], cave, dark)).location, 'vault');
});

test('light tracks the holder or floor, darkness hides unknown routes and permits retracing and touch', async () => {
  assert.equal((await run([...lit, 'drop lamp', 'east'])).location, 'hut');
  const dark = await run([...lit, 'east', 'extinguish lamp', 'drop lamp']);
  const b = briefing(cave, dark);
  assert.ok(b.scene.exits.includes('West to the hut'));
  assert.match(b.scene.exits.join(' '), /East.*remembered/);
  assert.match(b.scene.description, /dark.*at your feet/);
  assert.doesNotMatch(JSON.stringify(b), /vault|slab|lever|two short/i);
  assert.equal((await run(['go east'], cave, dark)).location, 'ledge');
  const echo = await play(cave, dark, 'call out', scriptedGM);
  assert.match(echo.reply, /two short notes/);
  const recovered = await run(['get lamp', 'relight it', ...crossing], cave, dark);
  assert.equal(recovered.location, 'vault');
  const returned = await run(['west', 'drop lamp', 'east'], cave, recovered);
  assert.equal(returned.location, 'vault');
  assert.match(scene(cave, returned).description, /dark/i);
  assert.doesNotMatch(JSON.stringify(briefing(cave, returned)), /lever|shaft|claws|ANSWER THE HOLLOW/i);
  assert.match(scene(cave, await run(['west'], cave, returned)).description, /claw holes.*lamp is lit/i);
  const glowing = await run(['tap short short long', 'take stone', ...walkHome, 'sign register'], cave, returned);
  assert.equal(glowing.won, true);
});

test('route labels are local and one reversible switch opens both ends without a stone', async () => {
  const ledge = await run([...lit, 'east']);
  const choice = await play(cave, ledge, 'east or west', scriptedGM);
  assert.match(choice.reply, /1\. East through the low passage.*2\. West to the hut/);
  assert.doesNotMatch(choice.reply, /East into the rock/);
  const before = await run(['first', 'wait', 'east'], cave, choice.state);
  const opened = restore(await run(['pull lever'], cave, before));
  for (const s of [opened, restore(before)]) {
    const hut = await run(walkHome, cave, s);
    assert.equal(hut.location, 'hut');
    assert.equal(scene(cave, s).exits.includes('Up the shaft'), s === opened);
    assert.equal(scene(cave, hut).exits.includes('Down the shaft'), s === opened);
    const down = await run(['down'], cave, hut);
    assert.equal(down.location, s === opened ? 'vault' : 'hut');
    assert.equal(down.won, false);
    if (s === opened) assert.equal((await run(['down and down'], cave, hut)).location, 'vault');
  }
});

test('the flashlight depends independently on a battery and a switch', async () => {
  const held = await run(['take flashlight', 'take battery'], flashlight);
  const empty = await play(flashlight, held, 'turn on flashlight', scriptedGM);
  assert.match(empty.reply, /springs back/);
  assert.equal(empty.state.switches.flashlight, false);
  const powered = restore(await run(['insert battery into flashlight'], flashlight, held));
  assert.deepEqual(powered.positions.battery, { kind: 'inside', container: 'flashlight' });
  assert.equal(powered.switches.flashlight, false);
  assert.doesNotMatch(JSON.stringify(briefing(flashlight, powered)), /latch/);
  assert.deepEqual(restore(held).positions.battery, { kind: 'held' });
  const lit = await run(['turn on flashlight', 'where am I?'], flashlight, powered);
  assert.match(scene(flashlight, lit).description, /brass latch/);
  const off = await run(['turn off flashlight'], flashlight, lit);
  assert.deepEqual(off.positions, powered.positions);
  assert.equal(off.switches.flashlight, false);
  const removed = await run(['remove battery'], flashlight, lit);
  assert.equal(removed.positions.battery.kind, 'held');
  assert.doesNotMatch(scene(flashlight, removed).description, /latch/);
});

test('an open chest casts light and a separate lamp makes the closed chest visible', async () => {
  const start = initialState(chest);
  assert.match(scene(chest, start).description, /open chest glows.*brass latch/);
  const dark = await run(['close chest'], chest, start);
  assert.match(scene(chest, dark).description, /closed.*glow is gone.*feel the lid/);
  assert.doesNotMatch(JSON.stringify(briefing(chest, dark)), /latch/);
  const lit = await run(['light lamp'], chest, dark);
  assert.match(scene(chest, lit).description, /closed.*lamp illuminates.*brass latch/);
  assert.deepEqual(scene(chest, restore(start)), scene(chest, start));
  const memory = await run(['inspect latch', 'close chest'], chest, start);
  const b = briefing(chest, memory);
  assert.ok(b.knownClues.some((clue) => clue.includes('latch')));
  assert.equal(
    b.objects.some((o) => o.id === 'latch'),
    false,
  );
});

test('local actions and inaccessible objects cannot be exposed through clarification labels', () => {
  const state = initialState(cave);
  const remote = resolveProposal(cave, state, { kind: 'action', verb: 'pull' });
  assert.equal(remote.outcome, 'blocked');
  assert.doesNotMatch(remote.reply, /release|lever|vault/);
  const move = { kind: 'action', verb: 'move', target: 'east' };
  for (const action of [
    { verb: 'pull' },
    { verb: 'perform', target: 'lamp' },
    { verb: 'drop', target: 'lamp', destination: 'lever' },
  ]) {
    const turn = resolveProposal(cave, state, { kind: 'clarify', options: [move, { kind: 'action', ...action }] });
    assert.equal(turn.outcome, 'blocked');
    assert.deepEqual(turn.state.pending, []);
    assert.doesNotMatch(turn.reply, /release|lever|vault|rhythm/);
  }
});

test('the authoring starter validates, opens the gate and allows a second trip for the kite', async () => {
  const starter: Adventure = data('authoring/templates/starter.json');
  const closed = initialState(starter);
  assert.deepEqual(scene(starter, closed).exits, []);
  assert.equal((await run(['south'], starter)).location, 'dunes');
  const empty = await run(['slide bolt', 'south'], starter);
  assert.equal(empty.location, 'garden');
  assert.equal(empty.won, false);
  assert.equal((await run(['north', 'take kite', 'south'], starter, empty)).won, true);
  assert.equal((await run(['take the kite', 'slide the bolt', 'go south'], starter)).won, true);
});

test('the loader identifies invalid light dependencies, route conditions, sequences, and effects', () => {
  const invalid: [(a: Adventure) => unknown, RegExp][] = [
    [
      (a) => (a.objects[0].light = [{ inside: 'lamp', container: 'lever' }]),
      /lamp.light.*missing matching storage operation for lamp in lever/,
    ],
    [(a) => (a.objects[0].light = [{ near: 'lamp' }]), /lamp.light.*visibility/],
    [(a) => (a.objects[0].light = [{ switched: 'stone' }]), /lamp.light.*switch/],
    [(a) => (a.locations[0].routes[0].if = [{ held: 'lever' }]), /routes.east.if.*portable/],
    [(a) => Object.assign(a.interactions[4].effect, { sequence: { beats: ['short', 'rest'] } }), /sequence.beats/],
    [(a) => Object.assign(a.interactions[4], { target: 'chalk' }), /perform.target/],
    [(a) => (a.quest!.location = 'hut'), /quest.location/],
    [(a) => (a.quest!.item = 'lamp'), /quest.item/],
    [(a) => (a.quest!.points = -1), /quest.points/],
    [(a) => Object.assign(a.interactions.at(-1)!.effect, { points: 1.5 }), /effect.points/],
    [(a) => Object.assign(a.interactions[4], { effect: { type: 'remove', item: 'notebook' } }), /perform.effect.item/],
    [(a) => (a.locations[0].finish = { if: [{ held: 'ghost' }], ending: 'Done.' }), /hut.finish.if/],
  ];
  for (const [edit, expected] of invalid) {
    const story = structuredClone(cave);
    edit(story);
    assert.throws(() => initialState(story), expected);
  }
});

test('looking into either end of the shaft shows the same bars and access as the exits', async () => {
  const hut = initialState(cave);
  const below = await run(vault);
  const opened = await run(['open the shaft'], cave, below);
  const above = await run(['climb shaft'], cave, opened);
  for (const [state, prepositions, direction, other] of [
    [hut, ['into', 'inside', 'down', 'through', 'along'], 'down', 'vault'],
    [below, ['into', 'up', 'down', 'along'], 'up', 'hut'],
    [opened, ['up', 'through'], 'up', 'hut'],
    [above, ['down', 'inside'], 'down', 'vault'],
    [restore(below), ['up'], 'up', 'hut'],
  ] as const) {
    const open = state === opened || state === above;
    const b = briefing(cave, state);
    assert.equal(
      b.routes.some((r) => r.id === direction),
      open,
    );
    assert.equal(
      b.scene.exits.some((e) => e.toLowerCase().includes('shaft')),
      open,
    );
    const status = b.objects.find((o) => o.name === 'Shaft')!.status!;
    assert.ok(b.scene.description.includes(status));
    assert.match(status, open ? /bars are raised/i : /bars block/i);
    for (const prep of prepositions) {
      const text = 'look ' + prep + ' the shaft';
      const turn = await play(cave, state, text, scriptedGM);
      assert.equal(turn.event?.action, 'examine', text);
      assert.equal(turn.event?.outcome, 'observed', text);
      assert.ok(turn.reply.includes(status));
      assert.equal(turn.state.location, state.location);
      assert.deepEqual(turn.state.switches, state.switches);
      if (open) assert.match(turn.reply, new RegExp('climb ' + direction + '.*' + other, 'i'));
      else assert.doesNotMatch(turn.reply, /hut|vault|ladder/i);
    }
  }
  const opening = JSON.stringify(briefing(cave, hut));
  assert.doesNotMatch(opening, /vault|lever|ladder|water|drip/i);
  assert.match((await play(cave, hut, 'read the chalk on the door', scriptedGM)).reply, /BRING BACK THE SUNSTONE/);
});

test('the louder drip is heard once on arrival and once when the light goes out', async () => {
  const ledge = await play(cave, await run(lit), 'east', scriptedGM);
  const dark = await play(cave, ledge.state, 'extinguish lamp', scriptedGM);
  for (const text of [ledge.reply, dark.reply, scene(cave, dark.state).description]) {
    assert.equal(text.match(/drip/gi)?.length, 1);
    assert.equal(text.match(/louder/gi)?.length, 1);
    assert.doesNotMatch(text, /two short|sound of water returns/i);
  }
  assert.doesNotMatch(dark.reply, /well of black water|passage/i);
  assert.match((await play(cave, dark.state, 'shout', scriptedGM)).reply, /two short notes/);
});

test('three wrong performances offer help once, outside narration, until the next success', async () => {
  const game: Adventure = {
    ...cave,
    hints: [
      {
        id: 'test',
        topic: 'music',
        location: 'vault',
        attempt: 'perform',
        if: [{ switched: 'slab', not: true }],
        nudge: 'Private nudge.',
        clue: 'Private clue.',
        solution: 'Private solution.',
      },
    ],
  };
  const seen: NarrationInput[] = [];
  const gm: GameMaster = {
    ...scriptedGM,
    presentation: 'world',
    async narrate(input) {
      seen.push(input);
      return { outcome: input.outcome, line: 'A dull thud.' };
    },
  };
  const start = await run(vault, game);
  const wrong = 'tap long short';
  const before = await run([wrong, 'tap', 'Could I tap long short?', wrong, 'journal'], game, start);
  assert.deepEqual(before.attempts, { id: 'perform', count: 2 });
  const third = await play(game, Object.freeze(before), wrong, gm);
  assert.match(third.reply, /A dull thud.*HINT music/);
  assert.doesNotMatch(JSON.stringify(seen), /Private|music|HINT/);
  assert.equal(before.attempts!.count, 2);
  assert.deepEqual(third.state.advice, []);
  const declined = await run(['HINT CANCEL'], game, restore(third.state));
  assert.doesNotMatch((await play(game, declined, wrong, gm)).reply, /HINT/);
  for (const text of ['pull lever', 'west']) assert.equal((await run([text], game, declined)).attempts, undefined);
  const helped = await run(['hint', 'hint', 'hint solution', wrong, wrong], game, start);
  assert.doesNotMatch((await play(game, helped, wrong, gm)).reply, /HINT/);
  const free = await run(['tap short short long'], game, declined);
  assert.equal(free.attempts, undefined);
  assert.match((await play(game, free, 'hint', scriptedGM)).reply, /no hints/i);
});

test('another interaction, a new observation cue or a discovery breaks the failed attempt streak', async () => {
  const hint = { topic: 'bell', attempt: 'ring', nudge: 'Nudge.', clue: 'Clue.', solution: 'Solution.' };
  const game: Adventure = {
    ...tram,
    hints: [
      { ...hint, id: 'first' },
      { ...hint, id: 'second', topic: 'ride', attempt: 'board' },
    ],
  };
  const ready = await run(['take token', 'east', 'ring', 'ring'], game);
  assert.equal(ready.attempts?.count, 2);
  const switched = await run(['board'], game, ready);
  assert.deepEqual(switched.attempts, { id: 'board', count: 1 });
  assert.equal((await run(['ring'], game, switched)).attempts?.count, 1);
  const partial = await run(['pay', 'ring', 'board', 'board'], game, ready);
  assert.equal(partial.attempts?.count, 2);
  for (const text of ['inspect bell', 'read box']) {
    const learned = await run([text], game, partial);
    assert.equal(learned.attempts, undefined, text);
  }
});
