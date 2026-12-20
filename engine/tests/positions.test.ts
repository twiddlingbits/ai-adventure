import assert from 'node:assert/strict';
import test from 'node:test';
import { briefing, initialState, play, resolveProposal, scene, standardVerbs, type Adventure, type GameState } from '../index.ts';
import { action, operations } from './operations.ts';
import { bridge } from './bridge.ts';

const route = (id: string, to: string) => ({ id, to, aliases: [id], label: id });
const move = (id: string) => action('move', id);
const travel = (a: Adventure, s: GameState, id: string) => resolveProposal(a, s, move(id)).state;

function lair(): Adventure {
  return {
    formatVersion: 23, id: 'lair', contentVersion: 1, title: 'Frost', mode: 'Classic',
    premise: 'Find the dragon.', gmVoice: 'Quiet.', startingLocation: 'cavern',
    objectives: [{ id: 'find', text: 'Find the dragon.' }],
    locations: [
      { id: 'cavern', name: 'Lair', description: 'A glacier fills the cave.', routes: [
        route('north', 'perch'), route('south', 'tail'), route('west', 'road'),
      ] },
      { id: 'tail', name: 'South end', parentLocation: 'cavern', description: 'A scaly tail.',
        details: [{ about: 'ice', text: 'A claw mark in the ice points down.' }],
        routes: [route('return', 'cavern')] },
      { id: 'perch', name: 'North end', parentLocation: 'cavern', description: 'A vaulted roof.',
        routes: [route('return', 'cavern')] },
      { id: 'road', name: 'Road', description: 'A stony path.', routes: [route('east', 'cavern')] },
    ],
    objects: [
      { id: 'ice', name: 'Ice', aliases: [], startingLocation: 'cavern', examination: 'Blue ice.' },
      { id: 'scale', name: 'Scale', aliases: [], startingLocation: 'tail', portable: true, examination: 'A scale.' },
    ],
    interactions: [],
  };
}

test('the lair shares scenery and loose items while keeping extra reach and evidence local', () => {
  const a = lair();
  const start = initialState(a);
  const south = travel(a, start, 'south');
  const north = travel(a, south, 'north');
  for (const s of [start, north]) {
    assert.doesNotMatch(JSON.stringify(briefing(a, s)), /claw mark|scale/i);
    assert.equal(resolveProposal(a, s, action('take', 'scale')).outcome, 'blocked');
    assert.doesNotMatch(resolveProposal(a, s, action('examine', 'ice')).reply, /claw mark/);
  }
  assert.match(resolveProposal(a, south, action('examine', 'ice')).reply, /claw mark/);
  assert.deepEqual(briefing(a, south).routes.map(r => r.id), ['north', 'west', 'return']);
  const held = resolveProposal(a, south, action('take', 'scale')).state;
  const dropped = resolveProposal(a, held, action('drop', 'scale', { method: 'drop', destination: 'here' })).state;
  const away = travel(a, dropped, 'north');
  assert.match(scene(a, away).description, /South end.*scale/i);
  assert.equal(resolveProposal(a, away, action('take', 'scale')).outcome, 'succeeded');
  const outside = travel(a, away, 'west');
  assert.deepEqual(outside.positions.scale, { kind: 'floor', location: 'tail' });
  assert.doesNotMatch(JSON.stringify(briefing(a, outside)), /scale/i);
  assert.equal(travel(a, outside, 'east').location, 'cavern');
});

test('entering a driver position exposes its controls within the same order', async () => {
  const a = lair();
  a.locations[1].name = 'Driver position';
  a.objects.push({ id: 'ignition', name: 'Ignition', aliases: [], startingLocation: 'tail',
    examination: 'A tiny key.', properties: { running: false } });
  a.interactions.push({ verb: 'start', targetId: 'ignition',
    gmActionMeaning: 'Start the engine.', aliases: ['turn key'],
    effect: { type: 'set', property: 'running', value: true }, onSuccess: 'The motor starts.' });
  const start = initialState(a);
  assert.doesNotMatch(JSON.stringify(briefing(a, start)), /ignition/);
  const result = await play(a, start, 'Take the controls, turn the key, and step back.',
    operations(move('south'), action('start', 'ignition'), move('return')));
  assert.equal(result.state.properties['ignition.running'], true);
  assert.equal(result.state.location, 'cavern');
  assert.doesNotMatch(JSON.stringify(briefing(a, result.state)), /ignition/);
});

test('a dark room shares light and remembers travel by the location declaring the route', () => {
  const a = lair();
  for (const l of [a.locations[0], a.locations[3]]) l.dark = 'Black night.';
  a.objects.push({ id: 'torch', name: 'Torch', aliases: [], startingLocation: 'cavern', portable: true,
    examination: 'A glass torch.', properties: { lit: true }, givesLightIf: { 'torch.lit': true } });
  const held = resolveProposal(a, initialState(a), action('take', 'torch')).state;
  const south = travel(a, held, 'south');
  const dark = { ...south, properties: { 'torch.lit': false } };
  assert.doesNotMatch(scene(a, dark).description, /scaly|glacier|claw/);
  assert.equal(travel(a, dark, 'west').location, 'tail');
  const road = travel(a, south, 'west');
  const night = { ...road, properties: { 'torch.lit': false } };
  assert.equal(travel(a, night, 'east').location, 'cavern');
  assert.equal(road.paths?.cavern.west, 'traveled');
  assert.equal(road.paths?.tail?.west, undefined);
  a.locations[3].routes[0].visibleIf = { at: 'tail' };
  assert.equal(travel(a, south, 'west').paths?.road?.east, undefined);
});

test('players share typed effects and step rules but never enter the object vocabulary', () => {
  const a = lair();
  a.player = {
    description: 'A scout.', properties: { energy: { initial: 2, max: 3, label: 'energy' }, exhausted: false, privateFact: true },
    status: [{ if: { 'player.exhausted': true }, text: 'Your legs ache.' }],
    onTurnStepEnd: [{ if: { at: 'cavern' }, effect: { type: 'decrement', property: 'energy' } }],
    onPropertyChange: [{ if: { 'player.energy': { becomes: 0 } }, text: 'Rest now.',
      effect: { type: 'set', property: 'exhausted', value: true } }],
  };
  const start = initialState(a);
  assert.equal(start.positions.player, undefined);
  assert.doesNotMatch(JSON.stringify(briefing(a, start)), /privateFact|player.energy/);
  const south = travel(a, start, 'south');
  assert.equal(south.properties['player.energy'], 1);
  const second = resolveProposal(a, south, move('north'));
  assert.match(second.reply, /Rest now/);
  assert.match(scene(a, second.state).description, /Your legs ache/);
  assert.equal(start.properties['player.energy'], 2);
  assert.equal(second.state.properties['player.exhausted'], true);
});

test('a typed player setting and grouped adjustment use the same bounds as object effects', () => {
  const a = lair();
  a.player = { properties: { energy: { initial: 1, max: 5 }, tired: true } };
  const base = { targetId: 'ice', gmActionMeaning: 'Rest.', aliases: ['pause'], onSuccess: 'Rested.' };
  a.interactions.push({ ...base, verb: 'rest', parameters: { amount: { type: 'integer', min: 0, max: 5, required: true } },
    effect: { type: 'set', property: 'player.energy', valueFrom: 'parameters.amount' } },
    { ...base, verb: 'recover', effects: [
      { type: 'set', property: 'player.tired', value: false },
      { type: 'increment', property: 'player.energy', amount: 1 },
    ] });
  const start = initialState(a);
  const rest = (amount: number) => resolveProposal(a, start, action('rest', 'ice', { parameters: { amount } })).state;
  assert.equal(rest(3).properties['player.energy'], 3);
  const recover = action('recover', 'ice');
  const full = rest(5);
  assert.equal(resolveProposal(a, full, recover).outcome, 'blocked');
  assert.deepEqual(resolveProposal(a, full, recover).state.properties, full.properties);
  assert.equal(resolveProposal(a, start, recover).state.properties['player.energy'], 2);
});

test('the bottle and its drinker can have independent histories', () => {
  const a = bridge();
  const start = initialState(a);
  const weak = { ...start, location: 'bridge', properties: { ...start.properties, 'potion.drunk': true } };
  assert.equal(resolveProposal(a, weak, action('take', 'boulder')).outcome, 'blocked');
  const strong = { ...weak, properties: { ...weak.properties, 'potion.drunk': false, 'player.strength': 2 } };
  assert.equal(resolveProposal(a, strong, action('take', 'boulder')).outcome, 'succeeded');
});

test('bad map and player data fail at load rather than during play', () => {
  assert.equal(standardVerbs.some(verb => ['sit', 'stand'].includes(verb)), false);
  const invalid: [(a: Adventure) => void, RegExp][] = [
    [a => a.locations[1].parentLocation = 'missing', /parentLocation/],
    [a => a.locations[1].parentLocation = 'tail', /parentLocation/],
    [a => a.locations[1].parentLocation = 'perch', /parentLocation/],
    [a => a.locations[1].dark = 'Night.', /dark/],
    [a => a.locations[1].routes.push(route('west', 'road')), /routes/],
    [a => a.objects[1].id = 'player', /player/],
    [a => a.player = { properties: { energy: { initial: 8, max: 5 } } }, /energy/],
    [a => a.player = { status: [{ if: { 'player.unknown': true }, text: 'Hidden.' }] }, /player/],
    [a => Object.assign(a.objects[0], { seat: true }), /seat/],
  ];
  for (const [change, expected] of invalid) {
    const a = lair();
    change(a);
    assert.throws(() => initialState(a), expected);
  }
});

test('darkness preserves the exact position of a touchable drop and the player', () => {
  const a = lair();
  a.locations[0].dark = 'It is dark.';
  a.objects[1].touch = 'A sharp edge grazes your hand.';
  const south = { ...initialState(a), location: 'tail' };
  const held = resolveProposal(a, south, action('take', 'scale')).state;
  const dropped = resolveProposal(a, held, action('drop', 'scale', { method: 'drop', destination: 'here' })).state;
  const north = { ...dropped, location: 'perch' };
  assert.match(scene(a, north).description, /South end.*Scale/);
  assert.doesNotMatch(scene(a, north).description, /at your feet|vaulted|scaly/);
  const where = resolveProposal(a, north, { kind: 'question', topic: 'location' });
  assert.match(where.reply, /Lair.*North end/);
});

test('a shared item cannot skip a pickup cost that applies at the destination position', () => {
  const a = lair();
  a.objects.push({ id: 'lamp', name: 'Lamp', aliases: [], portable: true, startingLocation: 'cavern',
    examination: 'A silver lamp.', properties: { fuel: 1 },
    onTurnStepEnd: [{ if: [{ at: 'tail' }, { carrying: 'lamp' }], effect: { type: 'decrement', property: 'fuel' } }],
    onPropertyChange: [{ if: { 'lamp.fuel': { becomes: 0 } }, text: 'The lamp goes out.', interrupt: true }] });
  const effect = { type: 'moveObject' as const, objectId: 'parameters.item', from: 'reachable' as const, to: 'lost' as const };
  a.interactions.push({ verb: 'throw', targetId: 'ice', aliases: ['throw'],
    gmActionMeaning: 'Throw the lamp.', parameters: { item: { type: 'object', required: true } },
    blockers: [{ if: { 'parameters.item': { '!=': 'lamp' } }, text: 'Wrong item.' }],
    effect, onSuccess: 'It falls.' });
  const start = initialState(a);
  const held = resolveProposal(a, start, action('take', 'lamp')).state;
  for (const from of [held, travel(a, held, 'north')]) {
    const dropped = resolveProposal(a, from, action('drop', 'lamp', { method: 'drop', destination: 'here' })).state;
    const south = travel(a, dropped, 'south');
    assert.equal(south.properties['lamp.fuel'], 1);
    const attempt = resolveProposal(a, south, action('throw', 'ice', { parameters: { item: 'lamp' } }));
    assert.equal(attempt.outcome, 'blocked');
    assert.deepEqual(attempt.state.positions.lamp, dropped.positions.lamp);
    assert.doesNotMatch(JSON.stringify(briefing(a, south).actions), /inferFromInventory|"from":"reachable"/);
    const take = resolveProposal(a, south, action('take', 'lamp'));
    assert.equal(take.state.properties['lamp.fuel'], 0);
    assert.equal(take.interrupted, true);
    assert.match(scene(a, south).description, from === held ? /Lair.*Lamp/ : /North end.*Lamp/);
  }
  Object.assign(effect, { to: { location: 'tail' } });
  assert.throws(() => initialState(a), /effect\.to/);
});

test('a distant light illuminates a position without allowing remote pickup, removal or touch', () => {
  const a = lair();
  a.locations[0].dark = 'No light.';
  a.locations[2].parentObjects = 'visibleOnly';
  a.objects[0].properties = { lit: true };
  a.objects[0].givesLightIf = { 'ice.lit': true };
  a.objects[0].touch = 'Cold under your hand.';
  a.objects.push(
    { id: 'box', name: 'Box', aliases: [], startingLocation: 'cavern', examination: 'An open box.',
      properties: { open: true }, container: {} },
    { id: 'pearl', name: 'Pearl', aliases: [], inside: 'box', portable: true, examination: 'A round pearl.' },
  );
  const s = travel(a, initialState(a), 'north');
  assert.match(scene(a, s).description, /Inside the box.*Pearl/i);
  assert.match(resolveProposal(a, s, action('examine', 'box')).reply, /open box/i);
  assert.equal(resolveProposal(a, s, action('take', 'pearl')).outcome, 'blocked');
  s.positions.scale = { kind: 'floor', location: 'tail' };
  assert.equal(resolveProposal(a, s, action('take', 'scale')).outcome, 'blocked');
  s.properties['ice.lit'] = false;
  assert.doesNotMatch(JSON.stringify(briefing(a, s)), /Cold under|Pearl|A scale/);
});

test('a child can redirect a drop without changing pickup access', () => {
  const a = lair();
  a.locations[1].dropsTo = 'cavern';
  const atTail = travel(a, initialState(a), 'south');
  const held = resolveProposal(a, atTail, action('take', 'scale')).state;
  const s = resolveProposal(a, held, action('drop', 'scale', { method: 'drop', destination: 'here' })).state;
  assert.deepEqual(s.positions.scale, { kind: 'floor', location: 'cavern' });
  assert.equal(resolveProposal(a, s, action('take', 'scale')).outcome, 'succeeded');
});
