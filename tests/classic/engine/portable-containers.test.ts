import assert from 'node:assert/strict';
import test from 'node:test';
import { briefing, initialState, play, resolveProposal, scene, type Action, type Adventure, type Evidence, type GameState } from '../../../engine/classic/index.ts';
import { action, operations } from './operations.ts';

function gallery(): Adventure {
  return {
    formatVersion: 27,
    id: 'gallery', contentVersion: 1, title: 'The Gallery', mode: 'Classic',
    premise: 'Set up the display.', gmVoice: 'Be precise.',
    startingLocation: 'hall',
    locations: [
      { id: 'hall', name: 'Hall', description: 'A marble hall.',
        routes: [{ id: 'east', aliases: ['east'], label: 'East to the vault', to: 'vault' }] },
      { id: 'vault', name: 'Vault', description: 'A narrow vault.',
        routes: [{ id: 'west', aliases: ['west'], label: 'West to the hall', to: 'hall' }] },
    ],
    objectives: [{ id: 'display', text: 'Arrange the display', won: 'Complete' }],
    objects: [
      { id: 'box', name: 'Jewelry box', aliases: [], startingLocation: 'hall', portable: true,
        examination: 'A lacquered box.', properties: { open: false }, container: {} },
      { id: 'opal', name: 'Fire opal', aliases: ['sunstone'], inside: 'box', portable: true,
        examination: 'A flash of amber.' },
      { id: 'tray', name: 'Silver tray', aliases: [], startingLocation: 'hall', portable: true,
        examination: 'A shallow tray.', container: { access: 'always', capacity: 1 } },
      { id: 'slot', name: 'Return slot', aliases: [], startingLocation: 'hall',
        examination: 'A slot in the wall.', container: { access: 'depositOnly', capacity: 1 } },
    ],
    interactions: [],
  };
}

const take = (id: string) => action('take', id);
const drop = (id: string) => action('drop', id, { method: 'drop', destination: 'here' });
const put = (target: string, item = 'opal') => action('put', target, { parameters: { item } });
const inside = (container: string) => ({ kind: 'inside', container });
const secret = /opal|sunstone|amber/i;

function succeed(a: Adventure, state: GameState, ...steps: Action[]) {
  for (const step of steps) {
    const result = resolveProposal(a, state, step);
    assert.equal(result.outcome, 'succeeded', JSON.stringify(step) + ' → ' + result.reply);
    state = result.state;
  }
  return state;
}

function refused(a: Adventure, state: GameState, step: Action) {
  const result = resolveProposal(a, state, step);
  assert.equal(result.outcome, 'blocked', JSON.stringify(step));
  assert.deepEqual(result.state.positions, state.positions);
  return result;
}

async function inspectInventory(a: Adventure, state: GameState) {
  let items: Evidence['read'];
  await play(a, state, 'Check my belongings.', {
    async converse(_input, perform) {
      items = perform({ kind: 'inspect', subject: 'inventory' }).read;
      return 'Checked.';
    },
  });
  assert.ok(items?.complete);
  return items.items;
}

test('a closed box travels like an empty one, including stale focus, choices and guessed placements', async () => {
  const a = gallery();
  const empty = gallery();
  empty.objects.splice(1, 1);
  const carry = [take('box'), action('move', 'east')];
  const full = succeed(a, initialState(a), ...carry);
  const bare = succeed(empty, initialState(empty), ...carry);
  const stale = { ...full, focus: 'opal', pending: [take('opal'), put('box')] };
  assert.deepEqual(briefing(a, stale), briefing(empty, bare));
  assert.deepEqual(await inspectInventory(a, stale), await inspectInventory(empty, bare));
  for (const step of [action('examine', 'box'), drop('box')]) {
    assert.equal(resolveProposal(a, stale, step).reply, resolveProposal(empty, bare, step).reply);
  }
  for (const guess of [take('opal'), action('examine', 'opal'), put('box')]) {
    const attempt = resolveProposal(a, full, guess);
    assert.deepEqual(attempt.state.positions, full.positions);
    assert.doesNotMatch(attempt.reply, secret);
    await assert.rejects(play(a, full, 'Try it.', operations(guess)), { name: 'InvalidProposal' });
  }
  const exposed = succeed(a, full, action('open', 'box'));
  assert.match(resolveProposal(a, exposed, action('examine', 'box')).reply, /Fire opal/);
  assert.deepEqual(exposed.positions.opal, inside('box'));
});

test('closing a carried box withdraws the item even from a previously valid transfer in the same turn', async () => {
  const a = gallery();
  const open = succeed(a, initialState(a), take('box'), action('open', 'box'));
  const calls: Evidence[] = [];
  const turn = await play(a, open, 'Close it, then transfer the stone.', {
    async converse(_input, perform) {
      calls.push(perform(action('close', 'box')));
      calls.push(perform(put('tray')));
      return '';
    },
  });
  assert.equal(calls[0].result?.outcome, 'succeeded');
  assert.doesNotMatch(JSON.stringify(calls[0].briefing), secret);
  assert.equal(calls[1].stop, 'blocked');
  assert.doesNotMatch(JSON.stringify(calls[1]), secret);
  assert.deepEqual(turn.state.positions, open.positions);
  assert.equal(turn.state.properties['box.open'], false);
});

test('glass reveals the contents without granting access or direct possession', async () => {
  const a = gallery();
  a.objects[0].container = { reveal: 'always' };
  a.locations[0].details = [{ if: { carrying: 'opal' }, text: 'The stone rests in your palm.' }];
  a.interactions.push({
    verb: 'sell', targetId: 'slot', gmActionMeaning: 'Sell a stone.',
    parameters: { item: { type: 'object', required: true, inferFromInventory: ['opal'] } },
    effect: { type: 'moveObject', objectId: 'parameters.item', to: { system: 'offstage' } }, onSuccess: 'Sold.',
  });
  const glass = succeed(a, initialState(a), take('box'));
  const child = briefing(a, glass).objects.find(o => o.id === 'opal')!;
  assert.equal(child.inside, 'box');
  assert.ok(child.outOfReach && !child.held);
  assert.match(resolveProposal(a, glass, action('examine', 'opal')).reply, /flash of amber/);
  for (const step of [take('opal'), put('tray')]) refused(a, glass, step);

  const open = succeed(a, glass, action('open', 'box'));
  assert.doesNotMatch(scene(a, open).description, /palm/);
  assert.match(scene(a, open).inventory.join(' '), /Jewelry box.*Fire opal/i);
  assert.match((await play(a, open, 'inventory', operations())).reply, /Fire opal/i);
  assert.deepEqual((await inspectInventory(a, open)).map(o => o.id).sort(), ['box', 'opal']);
  const sell = action('sell', 'slot');
  for (const step of [drop('opal'), sell, action('sell', 'slot', { parameters: { item: 'opal' } })]) {
    refused(a, open, step);
  }
  const held = succeed(a, open, take('opal'));
  assert.equal(held.positions.opal.kind, 'held');
  assert.match(scene(a, held).description, /palm/);
  assert.equal(succeed(a, held, sell).positions.opal.kind, 'offstage');
  assert.deepEqual(succeed(a, held, put('box')).positions, open.positions);
});

test('a lidless tray carries one visible item across rooms and can be dropped, recovered and emptied', async () => {
  const a = gallery();
  const start = initialState(a);
  const verbs = briefing(a, start).actions.filter(row => row.targetId === 'tray').map(row => row.verb);
  assert.deepEqual(verbs, ['put']);
  assert.ok(!Object.hasOwn(start.properties, 'tray.open'));
  const open = succeed(a, start, action('open', 'box'));
  refused(a, open, put('tray'));
  const loaded = succeed(a, open, take('box'), put('tray'), take('tray'), action('move', 'east'));
  assert.deepEqual(loaded.positions.opal, inside('tray'));
  assert.match(scene(a, loaded).inventory.find(line => line.includes('Silver tray'))!, /Fire opal/i);
  assert.doesNotMatch(scene(a, loaded).description, secret);
  assert.match(resolveProposal(a, loaded, action('examine', 'tray')).reply, /Fire opal/i);
  const dropped = succeed(a, loaded, drop('tray'));
  assert.deepEqual(dropped.positions.tray, { kind: 'floor', location: 'vault' });
  assert.deepEqual(dropped.positions.opal, inside('tray'));
  assert.match(scene(a, dropped).description, /Fire opal/i);
  assert.doesNotMatch(JSON.stringify(await inspectInventory(a, dropped)), secret);
  refused(a, dropped, put('box'));
  const away = succeed(a, dropped, action('move', 'west'));
  assert.doesNotMatch(JSON.stringify(briefing(a, away)), secret);
  const recovered = succeed(a, away, action('move', 'east'), take('tray'), put('box'));
  assert.deepEqual(recovered.positions.opal, inside('box'));
  assert.match(resolveProposal(a, recovered, action('examine', 'tray')).reply, /empty/i);
});

test('a stored light stays inactive and invisible in the dark even in a carried open tray', async () => {
  const a = gallery();
  a.locations[1].dark = 'No light reaches the vault.';
  const stone = a.objects[1];
  stone.inside = 'tray';
  stone.properties = { charge: 6 };
  stone.givesLightIf = { 'opal.charge': { '>': 0 } };
  stone.onTurnStepEnd = [{ effect: { type: 'decrement', property: 'charge', amount: 1 } }];
  const held = succeed(a, initialState(a), take('tray'));
  assert.equal(held.properties['opal.charge'], 6);
  refused(a, held, action('move', 'east'));
  const lit = succeed(a, held, take('opal'), action('move', 'east'));
  assert.equal(lit.properties['opal.charge'], 4);
  assert.ok(!briefing(a, lit).dark);
  const dark = succeed(a, lit, put('tray'), action('wait'));
  assert.equal(dark.properties['opal.charge'], 4);
  assert.ok(briefing(a, dark).dark);
  assert.doesNotMatch(JSON.stringify(briefing(a, dark)), secret);
  assert.doesNotMatch(JSON.stringify(await inspectInventory(a, dark)), secret);
  assert.doesNotMatch(resolveProposal(a, dark, action('examine', 'tray')).reply, secret);
  refused(a, dark, take('opal'));
});

test('discarding a box removes the contents and a fresh box is closed and empty', () => {
  const a = gallery();
  a.interactions.push({
    verb: 'discard', targetId: 'slot', gmActionMeaning: 'Discard the box.',
    effect: { type: 'moveObject', objectId: 'box', to: { system: 'offstage' } }, onSuccess: 'Gone.',
  }, {
    verb: 'replace', targetId: 'slot', gmActionMeaning: 'Request a new box.',
    effect: { type: 'moveObject', objectId: 'box', from: { system: 'offstage' }, to: { system: 'inventory' } },
    onSuccess: 'A new box arrives.',
  });
  const open = succeed(a, initialState(a), take('box'), action('open', 'box'));
  const gone = succeed(a, open, action('discard', 'slot'));
  assert.deepEqual(gone.positions.box, { kind: 'offstage' });
  assert.deepEqual(gone.positions.opal, { kind: 'offstage' });
  assert.doesNotMatch(JSON.stringify(briefing(a, gone)), secret);
  for (const step of [take('box'), take('opal'), put('tray')]) refused(a, gone, step);
  const replacement = succeed(a, gone, action('replace', 'slot'));
  assert.deepEqual(replacement.positions.box, { kind: 'held' });
  assert.equal(replacement.properties['box.open'], false);
  const reopened = succeed(a, replacement, action('open', 'box'));
  assert.deepEqual(reopened.positions.opal, { kind: 'offstage' });
  assert.doesNotMatch(JSON.stringify(briefing(a, reopened)), secret);
  refused(a, reopened, take('opal'));
  assert.deepEqual(open.positions.opal, inside('box'));
  assert.equal(open.properties['box.open'], true);
});

test('self-placement and nesting fail for generated and parameterized moves without partial effects', () => {
  const a = gallery();
  a.interactions.push({
    verb: 'pack', targetId: 'box', gmActionMeaning: 'Pack and close the box.',
    parameters: { item: { type: 'object', required: true } },
    effects: [
      { type: 'set', property: 'open', value: false },
      { type: 'moveObject', objectId: 'parameters.item', to: { inside: 'box' } },
    ],
    onSuccess: 'Packed.',
  });
  const held = succeed(a, initialState(a), take('tray'), take('box'), action('open', 'box'));
  for (const item of ['tray', 'box']) {
    refused(a, held, put('tray', item));
    const failure = refused(a, held, action('pack', 'box', { parameters: { item } }));
    assert.equal(failure.state.properties['box.open'], true);
  }
  const packed = succeed(a, held, take('opal'), action('pack', 'box', { parameters: { item: 'opal' } }));
  assert.equal(packed.properties['box.open'], false);
  assert.deepEqual(packed.positions.opal, inside('box'));
});

function fragileStone() {
  const a = gallery();
  delete a.objects[1].inside;
  a.objects[1].startingLocation = 'hall';
  a.objects[1].take = { into: 'tray' };
  return a;
}

test('take and the equivalent put share the carried receiver, its lid, capacity and capture limits', () => {
  const a = fragileStone();
  a.objects[2].container = { capacity: 1 };
  a.objects[2].properties = { open: false };
  a.objects.push({ id: 'tag', name: 'Tag', aliases: [], portable: true, startingLocation: 'hall', examination: 'A label.' });
  const start = initialState(a);
  const closed = succeed(a, start, take('tray'));
  const ready = succeed(a, closed, action('open', 'tray'));
  const full = succeed(a, ready, take('tag'), put('tray', 'tag'));
  const unheld = succeed(a, ready, drop('tray'));
  for (const step of [take('opal'), put('tray')]) {
    for (const state of [closed, full, unheld]) refused(a, state, step);
    const capture = resolveProposal(a, ready, step);
    assert.equal(capture.outcome, 'succeeded');
    assert.match(capture.reply, /tray/i);
    assert.deepEqual(capture.state.positions.opal, inside('tray'));
    for (const repeat of [take('opal'), put('tray')]) refused(a, capture.state, repeat);
  }
});

test('both pickup forms spend one step and impose a blocker consequence exactly once', () => {
  const a = fragileStone();
  a.player = {
    properties: { steps: { initial: 0, max: 10 }, scratches: { initial: 0, max: 10 } },
    onTurnStepEnd: [{ effect: { type: 'increment', property: 'steps', amount: 1 } }],
  };
  a.objects[1].take!.blockers = [{
    if: { 'player.scratches': 0 }, text: 'The sharp edge catches you.',
    effect: { type: 'increment', property: 'player.scratches', amount: 1 },
  }];
  const ready = succeed(a, initialState(a), take('tray'));
  for (const step of [take('opal'), put('tray')]) {
    const failed = refused(a, ready, step);
    assert.match(failed.reply, /sharp edge/);
    assert.equal(failed.state.properties['player.scratches'], 1);
    assert.equal(failed.state.properties['player.steps'], 2);
    const loaded = succeed(a, failed.state, step);
    assert.deepEqual(loaded.positions.opal, inside('tray'));
    assert.equal(loaded.properties['player.steps'], 3);
    const transferred = succeed(a, loaded, put('slot'));
    assert.deepEqual(transferred.positions.opal, inside('slot'));
    assert.equal(transferred.properties['player.steps'], 4);
    assert.equal(transferred.properties['player.scratches'], 1);
    for (const rescue of [take('opal'), put('tray')]) refused(a, transferred, rescue);
  }
});

test('a loose item cannot bypass its carrier and a direct transfer still honors pickup guards', () => {
  const a = fragileStone();
  a.objects[1].take!.blockers = [{ if: { item: 'opal', inside: 'tray' }, text: 'The stone is stuck.' }];
  a.interactions.push({
    verb: 'sweep', targetId: 'box', gmActionMeaning: 'Sweep one object into the box.',
    parameters: { item: { type: 'object', required: true } },
    effect: { type: 'moveObject', objectId: 'parameters.item', from: { system: 'reachable' }, to: { inside: 'box' } },
    onSuccess: 'Swept inside.',
  }, {
    verb: 'lift', targetId: 'box', gmActionMeaning: 'Lift an object by hand.',
    parameters: { item: { type: 'object', required: true } },
    effect: { type: 'moveObject', objectId: 'parameters.item', from: { system: 'reachable' }, to: { system: 'inventory' } },
    onSuccess: 'Lifted.',
  });
  const ready = succeed(a, initialState(a), action('open', 'box'), take('tray'));
  refused(a, ready, put('slot'));
  refused(a, ready, action('lift', 'box', { parameters: { item: 'opal' } }));
  refused(a, ready, action('sweep', 'box', { parameters: { item: 'opal' } }));
  const loaded = succeed(a, ready, take('opal'));
  assert.match(refused(a, loaded, put('slot')).reply, /stone is stuck/);
});

test('a designated receiver keeps its success observation and must travel with the player', () => {
  const a = fragileStone();
  a.objects[2].container!.onSuccess = 'The tray chimes.';
  const ready = succeed(a, initialState(a), take('tray'));
  for (const step of [take('opal'), put('tray')]) {
    const loaded = resolveProposal(a, ready, step);
    assert.match(loaded.reply, /tray chimes/);
    const left = succeed(a, loaded.state, drop('tray'));
    assert.match(refused(a, left, put('slot')).reply, /pick up the silver tray/i);
    assert.match(refused(a, left, take('opal')).reply, /pick up the container/i);
  }
});

test('a guarded item in a carried box has the same consequence on pickup and direct transfer', () => {
  const a = gallery();
  a.player = { properties: { scratches: { initial: 0, max: 5 } } };
  a.objects[1].take = { blockers: [{
    if: { 'player.scratches': 0 }, text: 'The sharp stone catches your hand.',
    effect: { type: 'increment', property: 'player.scratches', amount: 1 },
  }] };
  const ready = succeed(a, initialState(a), take('box'), action('open', 'box'));
  briefing(a, ready);
  assert.equal(ready.properties['player.scratches'], 0);
  for (const step of [take('opal'), put('tray')]) {
    const failure = refused(a, ready, step);
    assert.match(failure.reply, /sharp stone/);
    assert.equal(failure.state.properties['player.scratches'], 1);
    assert.deepEqual(failure.state.positions.opal, inside('box'));
  }
});

test('invalid carriers, competing deposit rules and nested storage point to the authored field', () => {
  const cases: [(a: Adventure) => void, RegExp][] = [
    [a => { a.objects[1].take!.into = 'missing'; }, /opal[.]take[.]into/],
    [a => { a.objects[2].portable = false; }, /opal[.]take[.]into/],
    [a => { a.objects[2].container!.access = 'depositOnly'; }, /opal[.]take[.]into/],
    [a => { a.objects[2].container!.reveal = 'always'; }, /tray[.]container[.]reveal/],
    [a => { a.objects[2].container!.accepts = ['opal', 'box']; }, /tray[.]container[.]accepts/],
    [a => { a.objects[0].inside = 'tray'; delete a.objects[0].startingLocation; }, /box[.]container/],
    [a => { a.interactions.push({
      verb: 'place', targetId: 'tray', gmActionMeaning: 'Arrange the display.',
      effect: { type: 'moveObject', objectId: 'opal', to: { inside: 'tray' } }, onSuccess: 'Done.',
    }); }, /opal[.]take[.]into/],
    [a => { a.interactions.push({
      verb: 'pack', targetId: 'box', gmActionMeaning: 'Pack the tray.',
      effect: { type: 'moveObject', objectId: 'tray', to: { inside: 'box' } }, onSuccess: 'Done.',
    }); }, /pack.*nested/],
  ];
  for (const [change, diagnostic] of cases) {
    const a = fragileStone();
    change(a);
    assert.throws(() => initialState(a), diagnostic);
  }
});
