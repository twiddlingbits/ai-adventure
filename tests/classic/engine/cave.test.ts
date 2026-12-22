import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { initialState, briefing, scene, play, resolveProposal } from '../../../engine/classic/index.ts';
import { conditionList } from '../../../engine/classic/format/adventure.ts';
import { action as op, operations, playTurn, turn as fixtureTurn, type TestTurn } from './operations.ts';
import type { Adventure, Evidence, GameMaster, GameState } from '../../../engine/classic/index.ts';
import { flashlight, chest } from './lighting.ts';

function data(path: string) {
  return JSON.parse(readFileSync(new URL('../../../' + path, import.meta.url), 'utf8'));
}
const folder = 'adventures/classic/catalog/the-hollow-that-answers/';
const cave: Adventure = data(folder + 'adventure.json');
const routes = {
  echo: [
    fixtureTurn("take lamp", op("take", "lamp")),
    fixtureTurn("light lamp", op("light", "lamp")),
    "east",
    fixtureTurn("shout", op("call", "drip")),
    "east",
    fixtureTurn("wait", op("wait")),
    "east",
    fixtureTurn("Tap twice quickly and once slowly", op("perform", "slab", { parameters: { beats: ['short', 'short', 'long'] } })),
    fixtureTurn("take sunstone", op("take", "stone")),
    fixtureTurn("pull release", op("pull", "lever")),
    fixtureTurn("climb shaft", op("move", "up")),
    fixtureTurn("sign register", op("sign", "register")),
  ],
  notebook: [
    fixtureTurn("take lamp", op("take", "lamp")),
    fixtureTurn("light lamp", op("light", "lamp")),
    fixtureTurn("hold notebook up to the lamp", op("backlight", "notebook")),
    "east",
    "east",
    fixtureTurn("wait", op("wait")),
    "east",
    fixtureTurn("sing two short notes and one long note", op("perform", "slab", { parameters: { beats: ['short', 'short', 'long'] } })),
    fixtureTurn("take sunstone", op("take", "stone")),
    "west",
    fixtureTurn("wait", op("wait")),
    "west",
    "west",
    fixtureTurn("sign register", op("sign", "register")),
  ],
};
const tram: Adventure = data('adventures/classic/test/the-last-tram/adventure.json');
const lit = [fixtureTurn('take lamp', op('take', 'lamp')), fixtureTurn('light lamp', op('light', 'lamp'))];
const crossing = ['east', fixtureTurn('wait', op("wait")), 'east'];
const vault = [...lit, 'east', ...crossing];
const walkHome = ['west', fixtureTurn('wait', op('wait')), 'west', 'west'];
const noSpoiler = /two short|short.{0,10}short|"sequence"|beats":\s*\[|properties|slab\.open|lever\.pulled|blockers|effect"/i;

async function run(commands: TestTurn[], game = cave, state = initialState(game)) {
  for (const command of commands) state = (await playTurn(game, state, command)).state;
  return state;
}
const restore = (s: GameState): GameState => JSON.parse(JSON.stringify(s));
function startWithFuel(game: Adventure, initial: number) {
  const fuel = game.objects.find(({ id }) => id === 'lamp')!.properties!.fuel;
  assert.ok(typeof fuel === 'object' && fuel !== null);
  fuel.initial = initial;
}

test('the way back survives a long conversation and a wrong guess could never reverse it', async () => {
  for (const [path, expected, label] of [
    [[...vault, 'west'], 'vault', 'East to the vault'],
    [[...lit, 'east', 'east'], 'ledge', 'West to the ledge'],
  ] as const) {
    const danger = await run([...path, fixtureTurn('south', op("move", "south")), fixtureTurn('look', op("look")), 'inventory', 'journal']);
    assert.equal(danger.encounter?.stage, 'alert');
    assert.ok(briefing(cave, danger).scene.description.includes('came in · ' + label));
    const gm = {
      async converse() {
        throw Error('Retreat must not need a model');
      },
    };
    for (const command of ['go back the way I came', 'retreat', 'back', 'retrace my steps']) {
      const safe = await play(cave, danger, command, ['retreat', 'back'].includes(command) ? gm : operations(op('move', briefing(cave, danger).routes.find(({ wayBack }) => wayBack)!.id)));
      assert.equal(safe.state.location, expected);
      assert.ok(!safe.state.lost);
    }
    assert.equal((await run(['go back?'], cave, danger)).location, 'roost');
    assert.equal((await run(['go back?!'], cave, danger)).location, 'roost');
  }
});

test('both routes return the stone to daylight with a single independent discovery', async () => {
  for (const route of ['echo', 'notebook'] as const) {
    let state = initialState(cave);
    let discovery = 0;
    for (const command of routes[route]) {
      assert.equal(state.won, false);
      if (!state.clues.length) assert.doesNotMatch(JSON.stringify(briefing(cave, state)), noSpoiler);
      const turn = await playTurn(cave, state, command);
      if (turn.state.clues.length > state.clues.length) {
        discovery++;
        const fact = briefing(cave, turn.state).knownClues[0];
        assert.match(fact, route === 'echo' ? /two short notes and one long note/ : /two short marks and one long mark/);
        assert.ok(turn.event!.changed.includes(fact));
        assert.deepEqual(briefing(cave, restore(state)).knownClues, []);
      }
      state = turn.state;
    }
    assert.equal(discovery, 1);
    assert.deepEqual(state.positions.stone, { kind: 'held' });
    assert.equal(state.location, 'hut');
    assert.equal(state.properties['lever.pulled'], route === 'echo');
    assert.equal(state.won, true);
  }
});

test('discovery text must have an unambiguous purpose', () => {
  for (const fields of [
    {},
    { text: '  ' },
    { literal: 'X', observation: 'Y' },
    { clue: 'X' },
    { text: 'X', gmNarrationGuidance: '' },
  ]) {
    const story = structuredClone(cave);
    Object.assign(
      story.interactions.find((i) => i.verb === 'call')!,
      { effect: { type: 'discover', ...fields } },
    );
    assert.throws(() => initialState(story), /call.effect/);
  }
});

test('a glowing treasure allows a return for supplies and a second trip before signing', async () => {
  const game = structuredClone(cave);
  startWithFuel(game, 8);
  const vaultWithStone = await run([...vault, fixtureTurn('tap short short long', op("perform", "slab", { parameters: { beats: ['short', 'short', 'long'] } })), fixtureTurn('take stone', op("take", "stone"))], game);
  assert.equal(vaultWithStone.properties['lamp.fuel'], 1);
  const roost = await play(game, vaultWithStone, 'west', operations());
  assert.equal(roost.state.properties['lamp.fuel'], 0);
  assert.equal(roost.state.properties['lamp.on'], false);
  assert.equal(roost.reply.split('The wick is dry. Refill the lamp before lighting it.').length, 2);
  assert.match(roost.reply, /light still comes from the sunstone/i);
  assert.ok(!briefing(game, roost.state).dark);
  const hut = await run([fixtureTurn('wait', op("wait")), 'west', 'west'], game, roost.state);
  assert.equal(hut.location, 'hut');
  assert.ok(!hut.won);
  const goal = 'Bring the sunstone home and sign the survey register';
  assert.equal(scene(game, vaultWithStone).objective, goal);
  const resumed = restore(hut);
  assert.equal(briefing(game, resumed).scene.objective, goal);
  assert.equal((await play(game, resumed, 'GOALS', {})).reply, goal);
  const look = await play(game, resumed, 'LOOK', operations(op('look')));
  assert.match(look.reply, /signing the register ends it.*head back out/i);
  assert.equal(look.state.won, false);
  const supplied = await run([fixtureTurn('refill lamp', op("refill", "reservoir")), fixtureTurn('take notebook', op("take", "notebook"))], game, hut);
  assert.equal(supplied.properties['lamp.fuel'], 20);
  assert.ok(!supplied.won);
  const second = await run(
    ['east', 'east', fixtureTurn('wait', op("wait")), fixtureTurn('south', op("move", "south")), fixtureTurn('wrap cricket', op("wrap", "cricket")), fixtureTurn('take cricket', op("take", "cricket")), 'north', fixtureTurn('wait', op("wait")), 'west', 'west'],
    game,
    supplied,
  );
  assert.ok(!second.won);
  assert.equal(second.score, undefined);
  assert.equal(scene(game, second).objective, goal);
  assert.equal(scene(game, second).optionalObjectives?.[0].completed, true);
  const scored = await run([fixtureTurn('sign register', op("sign", "register"))], game, second);
  assert.equal(scored.score, 15);
  assert.doesNotMatch(scene(game, scored).description, /still open/);
  assert.equal((await run([fixtureTurn('sign register', op("sign", "register"))], game, hut)).score, 10);
  assert.equal((await run([fixtureTurn('sign register', op("sign", "register"))], game)).won, false);
});

test('a surviving light source stays attached to an intermediate travel step', async () => {
  const game = structuredClone(cave);
  startWithFuel(game, 10);
  const start = await run([...vault, fixtureTurn('tap short short long', op("perform", "slab", { parameters: { beats: ['short', 'short', 'long'] } })), fixtureTurn('take stone', op("take", "stone")), 'west', fixtureTurn('wait', op("wait"))], game);
  let seen: Evidence | undefined;
  const result = await play(game, start, 'west and west', {
    async converse(_input, perform) {
      seen = perform(op('move', 'west'));
      perform(op('move', 'west'));
      throw Error('timeout');
    },
  });
  assert.equal(result.state.location, 'hut');
  assert.match(seen!.result!.notices!.join(' '), /light still comes from the sunstone/i);
  assert.match(result.reply, /light still comes from the sunstone.*survey hut/i);
});

test('a drip can be heard in darkness and a directed voice can divert the flock', async () => {
  const game = structuredClone(cave);
  startWithFuel(game, 3);
  const dark = await run([...lit, 'east', 'east'], game);
  assert.ok(briefing(game, dark).dark);
  assert.match(scene(game, dark).description, /drowns out your footsteps/);
  assert.doesNotMatch(scene(game, dark).description, /ears swing|ceiling/);
  const ledge = await run([...lit, 'east']);
  assert.equal((await run([fixtureTurn('shout', op("call", "drip"))], cave, ledge)).positions.stonewings.kind, 'initial');
  const home = await run(['east'], cave, ledge);
  for (const words of ['whistle south', 'yell down the tunnel toward the pool']) {
    assert.deepEqual((await run([fixtureTurn(words, op('whistle', 'pool-mouth'))], cave, home)).positions.stonewings, { kind: 'placed', location: 'pool' });
  }
  assert.equal((await run(['yell toward the ledge'], cave, home)).positions.stonewings.kind, 'initial');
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
  const read = await play(cave, initialState(cave), 'read notebook', operations(op("examine", "notebook")));
  assert.match(read.reply, /pinpricks/i);
  assert.doesNotMatch(JSON.stringify(briefing(cave, read.state)), /vault|release lever|perform/i);
});

test('the notebook method and lever use their explicit targets and current prerequisites', async () => {
  const hut = await run(lit);
  const backlight = await play(cave, hut, 'Hold the page to the lamp', operations(op('backlight', 'notebook')));
  assert.deepEqual(backlight.state.clues, ['action:backlight']);
  const dark = await play(cave, initialState(cave), 'Hold the page to the lamp', operations(op('backlight', 'notebook')));
  assert.deepEqual(dark.state.clues, []);
  await assert.rejects(play(cave, hut, 'Pull the lever', operations(op('pull', 'lever'))));
});

test('only a performed sequence frees the stone and a first guess works without either clue', async () => {
  const s = await run(vault);
  const rhythm = briefing(cave, s).actions.find(({ verb }) => verb === 'perform')!;
  assert.equal(Object.hasOwn(rhythm, 'argument'), false);
  assert.partialDeepStrictEqual(rhythm.parameters?.beats, {
    type: 'array', required: true, items: { type: 'string', enum: ['short', 'long'] },
  });
  const attempt = { kind: 'action', verb: 'perform', target: 'slab' };
  for (const beats of [[], ['rest'], Array(33).fill('short'), 2])
    assert.throws(() => resolveProposal(cave, s, { ...attempt, parameters: { beats } }), /invalid interpretation/);
  assert.throws(
    () => resolveProposal(cave, s, { ...attempt, verb: 'pull', parameters: { beats: ['short'] } }),
    /invalid interpretation/,
  );
  assert.throws(() => resolveProposal(cave, s, { ...attempt, beats: ['short', 'short', 'long'] }), /invalid interpretation/);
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
    const beats = text === 'tap short long' ? ['short', 'long'] : text === '. - .' ? ['short', 'long', 'short'] : undefined;
    const turn = await play(cave, s, text, beats ? operations(op('perform', 'slab', { parameters: { beats } })) : operations());
    assert.equal(turn.state.properties['slab.open'], false, text);
    assert.deepEqual((await run([fixtureTurn('take sunstone', op("take", "stone"))], cave, turn.state)).positions.stone, { kind: 'initial' });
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
    const performance = fixtureTurn(text, op('perform', 'slab', { parameters: { beats: ['short', 'short', 'long'] } }));
    const won = await run([performance, fixtureTurn('take sunstone', op("take", "stone")), performance, fixtureTurn('take sunstone', op("take", "stone")), ...walkHome, fixtureTurn('sign register', op("sign", "register"))], cave, s);
    assert.equal(won.won, true, text);
    assert.deepEqual(won.clues, []);
    assert.deepEqual(scene(cave, won).inventory, ['Brass lamp (lit, 6/20 fuel)', 'Sunstone (glowing, lights the way)']);
  }
  const alternate = structuredClone(cave);
  const ritual = alternate.interactions.find((i) => i.verb === 'perform')!;
  const wrongRhythm = ritual.blockers!.find(rule =>
    conditionList(rule.if).some(condition => Object.hasOwn(condition, 'parameters.beats')))!;
  wrongRhythm.if = { 'parameters.beats': { '!=': ['long', 'short'] } };
  const opens = async (beats: string[]) => {
    const turn = fixtureTurn('tap ' + beats.join(' '), op('perform', 'slab', { parameters: { beats } }));
    return (await run([turn], alternate, s)).properties['slab.open'];
  };
  assert.equal(await opens(['short', 'short', 'long']), false);
  assert.equal(await opens(['short', 'long']), false);
  assert.equal(await opens(['long', 'short']), true);
  wrongRhythm.if = { 'parameters.beats': ['long', 'short'] };
  assert.equal(await opens(['long', 'short']), false);
  assert.equal(await opens(['short', 'long']), true);
});

test('a partial local match cannot replace the interpreter’s ordered performance', async () => {
  const s = await run(vault);
  const perform = (beats: ('short' | 'long')[]) => operations(op('perform', 'slab', { parameters: { beats } }));
  const right = await play(
    cave,
    s,
    'I tap twice quickly, then sustain the last note',
    perform(['short', 'short', 'long']),
  );
  assert.equal(right.state.properties['slab.open'], true);
  const wrong = await play(
    cave,
    s,
    'tap two short then long then hold the final note again',
    perform(['short', 'short', 'long', 'long']),
  );
  assert.equal(wrong.state.properties['slab.open'], false);
  assert.match(wrong.reply, /thud/);
});

test('a look gives the current grip and inspection adds permanent details before and after release', async () => {
  const held = await run(vault);
  const free = await run([fixtureTurn('tap short short long', op("perform", "slab", { parameters: { beats: ['short', 'short', 'long'] } }))], cave, held);
  for (const s of [held, free]) {
    const look = await play(cave, s, 'look', operations(op("look")));
    const close = await play(cave, s, 'examine sunstone', operations(op("examine", "stone")));
    assert.doesNotMatch(look.reply, /fine seams/i);
    assert.match(close.reply, /fine seams/i);
    for (const text of [look.reply, close.reply]) {
      assert.match(text, s === held ? /claws grip/i : /warm light/i);
      assert.doesNotMatch(text, s === held ? /warm light/i : /claws grip/i);
    }
  }
  for (const commands of [['east'], [fixtureTurn('take token', op('take', 'token')), 'east', fixtureTurn('pay', op('insert-fare', 'box')), fixtureTurn('ring twice', op('ring', 'bell', { parameters: { count: 2 } }))]]) {
    const s = await run(commands, tram);
    const inspected = await play(tram, s, 'inspect tram', operations(op("examine", "tram")));
    assert.match(inspected.reply, /single cable/);
    assert.match(inspected.reply, commands.length === 1 ? /stationary/ : /doors open/);
    if (commands.length > 1) assert.doesNotMatch(inspected.reply, /stationary|far side/);
  }
});

test('knowing a destination does not reveal a second route in darkness', async () => {
  const story = structuredClone(cave);
  startWithFuel(story, 2);
  story.locations
    .find((r) => r.id === 'ledge')!
    .routes.push({ id: 'north', label: 'North by a hidden bridge', aliases: ['north', 'n'], to: 'hut' });
  const dark = await run([...lit, 'east'], story);
  assert.deepEqual(scene(story, dark).exits, ['West through the tunnel to the hut']);
  assert.equal((await run(['n'], story, dark)).location, 'ledge');
  assert.equal((await run(['w'], story, dark)).location, 'hut');
});

test('a dark roost explains lost visibility without confirming or denying unseen passages', async () => {
  const here = await run([...lit, 'east', 'east']);
  const dark = await run([fixtureTurn('turn off lamp', op("extinguish", "lamp"))], cave, here);
  assert.equal(briefing(cave, dark).dark, true);
  assert.ok(scene(cave, dark).exits.includes('East to the vault (remembered)'));
  const resumed = restore(await run([fixtureTurn('look', op("look")), 'journal', fixtureTurn('look', op("look")), 'inventory'], cave, dark));
  assert.match((await play(cave, resumed, 'e', operations())).reply, /remember.*dark/i);
  for (const text of ['e', 'east', 'north', 'go east']) {
    const turn = await play(cave, dark, text, operations(op('move', text === 'go east' ? 'east' : undefined)));
    assert.match(turn.reply, /too dark/i);
    assert.doesNotMatch(turn.reply, /no exit|wall/i);
    if (text === 'north') assert.doesNotMatch(turn.reply, /remember|vault/i);
    else assert.match(turn.reply, /remember.*east/i);
    assert.deepEqual(turn.state, dark);
  }
  assert.equal((await run(['w'], cave, dark)).location, 'ledge');
  assert.equal((await run([fixtureTurn('light lamp', op("light", "lamp")), fixtureTurn('wait', op("wait")), 'e'], cave, dark)).location, 'vault');
});

test('light tracks the holder or floor, darkness hides unknown routes and permits retracing and touch', async () => {
  assert.equal((await run([...lit, fixtureTurn('drop lamp', op("drop", "lamp", {"method":"drop","destination":"here"})), 'east'])).location, 'hut');
  const dark = await run([...lit, 'east', fixtureTurn('extinguish lamp', op("extinguish", "lamp")), fixtureTurn('drop lamp', op("drop", "lamp", {"method":"drop","destination":"here"}))]);
  const b = briefing(cave, dark);
  assert.ok(b.scene.exits.includes('West through the tunnel to the hut'));
  assert.match(b.scene.exits.join(' '), /East.*remembered/);
  assert.match(b.scene.description, /dark.*at your feet/);
  assert.doesNotMatch(JSON.stringify(b), /vault|slab|lever|two short/i);
  assert.equal((await run([fixtureTurn('go east', op("move", "east"))], cave, dark)).location, 'ledge');
  const echo = await play(cave, dark, 'call out', operations(op("call", "drip")));
  assert.match(echo.reply, /two short notes/);
  const recovered = await run([fixtureTurn('get lamp', op("take", "lamp")), fixtureTurn('relight it', op("light", "lamp")), ...crossing], cave, dark);
  assert.equal(recovered.location, 'vault');
  const returned = await run(['west', fixtureTurn('drop lamp', op("drop", "lamp", {"method":"drop","destination":"here"})), 'east'], cave, recovered);
  assert.equal(returned.location, 'vault');
  assert.match(scene(cave, returned).description, /dark/i);
  assert.doesNotMatch(JSON.stringify(briefing(cave, returned)), /lever|shaft|claws|ANSWER THE HOLLOW/i);
  assert.match(scene(cave, await run(['west'], cave, returned)).description, /claw holes.*lamp is lit/i);
  const glowing = await run([fixtureTurn('tap short short long', op("perform", "slab", { parameters: { beats: ['short', 'short', 'long'] } })), fixtureTurn('take stone', op("take", "stone")), ...walkHome, fixtureTurn('sign register', op("sign", "register"))], cave, returned);
  assert.equal(glowing.won, true);
});

test('the cricket gives away the player without giving away a remedy', async () => {
  const south = fixtureTurn('south', op('move', 'south'));
  const pool = await run([...lit, 'east', 'east', fixtureTurn('wait', op('wait')), south,
    fixtureTurn('take cricket', op('take', 'cricket'))]);
  const enter = await playTurn(cave, pool, fixtureTurn('north', op('move', 'north')));
  const wait = await playTurn(cave, enter.state,
    fixtureTurn('use the drip to hide sound and go east', op('wait'), op('move', 'east')));
  const retreat = await playTurn(cave, wait.state, south);
  for (const turn of [enter, wait, retreat]) {
    assert.equal(turn.state.location, 'roost');
    assert.match(turn.reply, /cricket.*bell/i);
    assert.doesNotMatch(turn.reply, /muffle|put it down|drop (it|the cricket)|wrap|cloth|notebook/i);
  }
  assert.equal(wait.state.encounter?.stage, 'listening');
});

test('the hut and ledge identify the same tunnel even after a blocked first crossing', async () => {
  const atHut = await run(['east']);
  assert.equal(atHut.location, 'hut');
  const hut = scene(cave, atHut);
  assert.match(hut.description, /east of the hut, a tunnel/i);
  assert.deepEqual(hut.exits, ['East through the tunnel']);
  const ledge = await run([...lit, 'east'], cave, atHut);
  assert.equal(ledge.location, 'ledge');
  assert.match(scene(cave, ledge).description, /tunnel leads west.*hut.*passage continues east/i);
  assert.equal((await run(['west'], cave, ledge)).location, 'hut');
});

test('route labels are local and one lever opens both ends without a stone', async () => {
  const ledge = await run([...lit, 'east']);
  const choice = await play(cave, ledge, 'east or west', operations({ kind: "clarify", options: [op("move", "east"), op("move", "west")] }));
  assert.match(choice.reply, /1\. East through the low passage.*2\. West through the tunnel to the hut/);
  assert.doesNotMatch(choice.reply, /East through the tunnel/);
  const before = await run(['first', fixtureTurn('wait', op("wait")), 'east'], cave, choice.state);
  const opened = restore(await run([fixtureTurn('pull lever', op("pull", "lever"))], cave, before));
  for (const s of [opened, restore(before)]) {
    const hut = await run(walkHome, cave, s);
    assert.equal(hut.location, 'hut');
    assert.equal(scene(cave, s).exits.includes('Up the shaft'), s === opened);
    assert.equal(scene(cave, hut).exits.includes('Down the shaft'), s === opened);
    const down = await run(['down'], cave, hut);
    assert.equal(down.location, s === opened ? 'vault' : 'hut');
    assert.equal(down.won, false);
    if (s === opened) assert.equal((await run([fixtureTurn('down and down', op("move", "down"), op("move", "down"))], cave, hut)).location, 'vault');
  }
});

test('the flashlight depends independently on a battery and a switch', async () => {
  const held = await run([fixtureTurn('take battery', op("take", "battery"))], flashlight);
  const empty = await play(flashlight, held, 'turn on flashlight', operations(op("on", "flashlight")));
  assert.match(empty.reply, /springs back/);
  assert.equal(empty.state.properties['flashlight.on'], false);
  const powered = restore(await run([fixtureTurn('insert battery into socket', op("insert", "flashlight", { parameters: { item: 'battery' } }))], flashlight, held));
  assert.deepEqual(powered.positions.battery, { kind: 'inside', container: 'flashlight' });
  assert.equal(powered.properties['flashlight.on'], false);
  assert.doesNotMatch(JSON.stringify(briefing(flashlight, powered)), /latch/);
  assert.deepEqual(restore(held).positions.battery, { kind: 'held' });
  const lit = await run([fixtureTurn('turn on flashlight', op("on", "flashlight")), 'where am I?'], flashlight, powered);
  assert.match(scene(flashlight, lit).description, /brass latch/);
  const carried = await run([fixtureTurn('take light', op('take', 'flashlight'))], flashlight, lit);
  assert.equal(carried.positions.flashlight.kind, 'held');
  assert.deepEqual(carried.positions.battery, { kind: 'inside', container: 'flashlight' });
  assert.match(scene(flashlight, carried).description, /brass latch/);
  const off = await run([fixtureTurn('turn off flashlight', op("off", "flashlight"))], flashlight, lit);
  assert.deepEqual(off.positions, powered.positions);
  assert.equal(off.properties['flashlight.on'], false);
  const removed = await run([fixtureTurn('remove battery from socket', op("remove", "flashlight"))], flashlight, lit);
  assert.equal(removed.positions.battery.kind, 'held');
  assert.doesNotMatch(scene(flashlight, removed).description, /latch/);
});

test('an open chest casts light and a separate lamp makes the closed chest visible', async () => {
  const start = initialState(chest);
  assert.match(scene(chest, start).description, /open chest glows.*brass latch/);
  const dark = await run([fixtureTurn('close chest', op("close", "chest"))], chest, start);
  assert.match(scene(chest, dark).description, /closed.*glow is gone.*feel the lid/);
  assert.doesNotMatch(JSON.stringify(briefing(chest, dark)), /latch/);
  const lit = await run([fixtureTurn('light lamp', op("light", "lamp"))], chest, dark);
  assert.match(scene(chest, lit).description, /closed.*lamp illuminates.*brass latch/);
  assert.deepEqual(scene(chest, restore(start)), scene(chest, start));
  const memory = await run([fixtureTurn('inspect latch', op("examine", "latch")), fixtureTurn('close chest', op("close", "chest"))], chest, start);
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
  const starter: Adventure = data('authoring/classic/templates/starter.json');
  const closed = initialState(starter);
  assert.deepEqual(scene(starter, closed).exits, []);
  assert.equal((await run(['south'], starter)).location, 'dunes');
  const empty = await run([fixtureTurn('slide bolt', op("open", "gate")), fixtureTurn('south', op("move", "south"))], starter);
  assert.equal(empty.location, 'garden');
  assert.equal(empty.won, false);
  assert.equal((await run(['north', fixtureTurn('take kite', op("take", "kite")), fixtureTurn('south', op("move", "south"))], starter, empty)).won, true);
  assert.equal((await run([fixtureTurn('take the kite', op("take", "kite")), fixtureTurn('slide the bolt', op("open", "gate")), fixtureTurn('go south', op("move", "south"))], starter)).won, true);
});

test('the loader identifies invalid light dependencies, route conditions, parameters, and effects', () => {
  const invalid: [(a: Adventure) => unknown, RegExp][] = [
    [
      (a) => (a.objects[0].givesLightIf = [{ item: 'lamp', inside: 'lever' }]),
      /lamp.givesLightIf.*missing matching storage operation for lamp in lever/,
    ],
    [(a) => (a.objects[0].givesLightIf = [{ reachable: 'lamp' }]), /lamp.givesLightIf.*visibility/],
    [(a) => (a.objects[0].givesLightIf = [{ notReachable: 'lamp' }]), /lamp.givesLightIf.*notReachable/],
    [(a) => (a.objects[0].givesLightIf = [{ 'stone.on': true }]), /lamp\.givesLightIf\[0\]\.stone\.on:.*objects\.stone\.properties/],
    [(a) => (a.locations[0].routes[0].visibleIf = [{ carrying: 'lever' }]), /routes.east.visibleIf.*portable/],
    [(a) => {
      const ritual = a.interactions[4];
      const wrongRhythm = ritual.blockers!.find(rule =>
        conditionList(rule.if).some(condition => Object.hasOwn(condition, 'parameters.beats')))!;
      Object.assign(wrongRhythm, { if: { 'parameters.beats': { '!=': ['short', 2] } } });
    }, /perform\.blockers.*parameters\.beats/],
    [(a) => Object.assign(a.interactions[4], { targetId: 'chalk' }), /perform\.effects\[0\]\.property:.*objects\.chalk\.properties/],
    [(a) => Object.assign(a.objectives[1], { revealIf: { at: 'outside' } }), /objectives.*revealIf/],
    [(a) => Object.assign(a.objectives[1], { completedIf: { carrying: 'absent' } }), /objectives.*completedIf/],
    [(a) => Object.assign(a.objectives[1], { points: -1 }), /objectives.*points:/],
    [(a) => Object.assign(a.endings!.find(rule => rule.outcome === 'win')!, { points: 1.5 }), /endings\[\d+\]\.points:/],
    [(a) => { delete a.interactions[4].effects; a.interactions[4].effect = { type: 'moveObject', objectId: 'notebook', from: { inside: 'chalk' }, to: { system: 'inventory' } }; }, /perform\.effect\.from/],
    [(a) => Object.assign(a.locations[0], { finish: { if: { at: 'hut' }, ending: 'Done.' } }), /hut\.finish:/],
    [(a) => a.endings!.push({ outcome: 'win', if: { carrying: 'ghost' }, text: 'Done.' }),
      /endings\[\d+\]\.if\.carrying:/],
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
  const opened = await run([fixtureTurn('open the shaft', op("pull", "lever"))], cave, below);
  const above = await run([fixtureTurn('climb shaft', op("move", "up"))], cave, opened);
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
      const target = b.objects.find((object) => object.name === 'Shaft')!.id;
      const turn = await play(cave, state, text, operations(op('examine', target)));
      assert.equal(turn.event?.action, 'examine', text);
      assert.equal(turn.event?.outcome, 'observed', text);
      assert.ok(turn.reply.includes(status));
      assert.equal(turn.state.location, state.location);
      const fuel = Number(state.properties['lamp.fuel']) - Number(state.properties['lamp.on']);
      assert.deepEqual(turn.state.properties, { ...state.properties, 'lamp.fuel': fuel });
      if (open) assert.match(turn.reply, new RegExp('climb ' + direction + '.*' + other, 'i'));
      else assert.doesNotMatch(turn.reply, /hut|vault|ladder/i);
    }
  }
  const opening = JSON.stringify(briefing(cave, hut));
  assert.doesNotMatch(opening, /vault|lever|ladder|water|drip/i);
  assert.match((await play(cave, hut, 'read the chalk on the door', operations(op("examine", "chalk")))).reply, /BRING BACK THE SUNSTONE/);
});

test('the louder drip is heard once on arrival and once when the light goes out', async () => {
  const ledge = await play(cave, await run(lit), 'east', operations());
  const dark = await play(cave, ledge.state, 'extinguish lamp', operations(op("extinguish", "lamp")));
  for (const text of [ledge.reply, dark.reply, scene(cave, dark.state).description]) {
    assert.equal(text.match(/drip/gi)?.length, 1);
    assert.equal(text.match(/louder/gi)?.length, 1);
    assert.doesNotMatch(text, /two short|sound of water returns/i);
  }
  assert.doesNotMatch(dark.reply, /well of black water|passage/i);
  assert.match((await play(cave, dark.state, 'shout', operations(op("call", "drip")))).reply, /two short notes/);
});

test('three wrong performances offer help once, outside narration, until the next success', async () => {
  const game = structuredClone(cave);
  game.objectives[0].gmSolution = ['Private solution: tap two short beats and one long beat.'];
  const seen: Evidence[] = [];
  let writerCalls = 0;
  const wrong = 'tap long short';
  const incorrect = op('perform', 'slab', { parameters: { beats: ['long', 'short'] } });
  const guess = fixtureTurn(wrong, incorrect);
  const gm: GameMaster = {
    async converse(_input, perform) {
      seen.push(perform(incorrect));
      return 'A dull thud.';
    },
    async writeHint({ level }) {
      writerCalls++;
      return { kind: level, text: 'Listen to the echo.' };
    },
  };
  const start = await run(vault, game);
  const before = await run([guess, fixtureTurn('tap', op('perform', 'slab')), 'Could I tap long short?', guess, 'journal'], game, start);
  assert.deepEqual(before.attempts, { id: 'perform', count: 2 });
  const third = await play(game, Object.freeze(before), wrong, gm);
  assert.match(third.reply, /A dull thud.*Type HINT/s);
  assert.doesNotMatch(JSON.stringify(seen), /Private solution|Type HINT/);
  assert.equal(writerCalls, 0);
  assert.equal(before.attempts!.count, 2);
  assert.deepEqual(third.state.advice, []);
  const resumed = restore(third.state);
  assert.doesNotMatch((await play(game, resumed, wrong, gm)).reply, /Type HINT/);
  const helped = await play(game, resumed, 'HINT', gm);
  assert.equal(writerCalls, 1);
  assert.ok(helped.reply.includes('Listen to the echo.'));
  assert.equal(helped.state.properties['lamp.fuel'], resumed.properties['lamp.fuel']);
  for (const text of [fixtureTurn('pull lever', op('pull', 'lever')), 'west'])
    assert.equal((await run([text], game, resumed)).attempts, undefined);
  const free = await run([fixtureTurn('tap short short long', op('perform', 'slab', { parameters: { beats: ['short', 'short', 'long'] } }))], game, resumed);
  assert.equal(free.attempts, undefined);
  const withoutWriter = await play(game, free, 'HINT', operations());
  assert.deepEqual(withoutWriter.state.advice, free.advice);
  assert.doesNotMatch(withoutWriter.reply, /Private solution|Listen to the echo/);

  for (const objective of game.objectives) delete objective.gmSolution;
  const noOutline = await run([guess, guess], game, start);
  assert.doesNotMatch((await play(game, noOutline, wrong, gm)).reply, /Type HINT/);
  assert.equal(writerCalls, 1);
});

test('another interaction, a new observation cue or a discovery breaks the failed attempt streak', async () => {
  const game = structuredClone(tram);
  game.objectives[0].gmSolution = ['Pay, ring the bell twice, then board the tram.'];
  const ready = await run([fixtureTurn('take token', op("take", "token")), 'east', fixtureTurn('ring', op("ring", "bell")), fixtureTurn('ring', op("ring", "bell"))], game);
  assert.equal(ready.attempts?.count, 2);
  const switched = await run([fixtureTurn('board', op("board", "tram"))], game, ready);
  assert.deepEqual(switched.attempts, { id: 'board', count: 1 });
  assert.equal((await run([fixtureTurn('ring', op("ring", "bell"))], game, switched)).attempts?.count, 1);
  const partial = await run([fixtureTurn('pay', op("insert-fare", "box")), fixtureTurn('ring', op("ring", "bell")), fixtureTurn('board', op("board", "tram")), fixtureTurn('board', op("board", "tram"))], game, ready);
  assert.equal(partial.attempts?.count, 2);
  for (const target of ['bell', 'box']) {
    const learned = await run([fixtureTurn('examine ' + target, op('examine', target))], game, partial);
    assert.equal(learned.attempts, undefined, target);
  }
});

test('the lamp burns at the hut and after it is left behind, even on look', async () => {
  let s = initialState(cave);
  for (const step of [op('take', 'lamp'), op('light', 'lamp'), op('look'), op('move', 'east'),
    op('drop', 'lamp', { method: 'drop', destination: 'here' }), op('move', 'west')])
    s = resolveProposal(cave, s, step).state;
  assert.equal(s.location, 'hut');
  assert.deepEqual(s.positions.lamp, { kind: 'floor', location: 'ledge' });
  assert.equal(s.properties['lamp.fuel'], 15);
  s.properties['lamp.fuel'] = 1;
  const t = await play(cave, s, 'look', operations(op('look')));
  assert.equal(t.state.properties['lamp.fuel'], 0);
  assert.equal(t.state.properties['lamp.on'], false);
  assert.doesNotMatch(t.reply, /wick is dry/);
});

test('ignition charges immediately, extinguishing is free of further oil and the final flicker is truthful', async () => {
  for (const units of [1, 2]) {
    const a = structuredClone(cave);
    startWithFuel(a, units);
    const held = await run([lit[0]], a);
    const turn = await playTurn(a, held, lit[1]);
    assert.equal(turn.state.properties['lamp.fuel'], units - 1);
    assert.equal(turn.state.properties['lamp.on'], units > 1);
    if (units === 1) {
      assert.match(turn.reply, /flares briefly.*wick is dry/i);
      assert.doesNotMatch(turn.reply, /gives amber light/);
    } else {
      const off = resolveProposal(a, turn.state, op('extinguish', 'lamp'));
      assert.equal(off.state.properties['lamp.on'], false);
      assert.equal(off.state.properties['lamp.fuel'], 1);
      const fill = resolveProposal(a, turn.state, op('refill', 'reservoir'));
      assert.equal(fill.state.properties['lamp.fuel'], 19);
      assert.match(fill.reply, /one mark below full/);
    }
  }
});

test('an unambiguous east shortcut and the equivalent tool call settle the same step', async () => {
  const before = await run(lit);
  let requests = 0;
  const shortcut = await play(cave, before, 'east', {
    async converse() { requests++; return ''; },
    async narrate() { requests++; return { outcome: 'succeeded', line: 'Travel.' }; },
  });
  assert.equal(requests, 0);
  const called = await play(cave, before, 'Walk east please', operations(op('move', 'east')));
  assert.deepEqual(shortcut.state, called.state);
  assert.deepEqual(shortcut.event, called.event);
  assert.equal(shortcut.state.properties['lamp.fuel'], 18);
});
