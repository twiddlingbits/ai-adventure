import assert from 'node:assert/strict';
import test from 'node:test';
import { briefing, initialState, play, resolveProposal, scene, type Adventure } from '../../../engine/classic/index.ts';
import { action as op, operations, playTurn, turn as fixtureTurn } from './operations.ts';
import type { Interaction } from '../../../engine/classic/format/adventure.ts';

const chest = {
  id: 'chest',
  name: 'Customs chest',
  aliases: ['chest'],
  startingLocation: 'shed',
  properties: { open: false },
  container: { reveal: 'open', access: 'open' } as const,
  descriptions: [{ text: 'A chest stands beside the door.' }],
  examination: 'The lid has iron hinges.',
};
const gem = {
  id: 'concealed-ruby',
  name: 'Oval ruby',
  aliases: ['ruby', 'red jewel'],
  inside: 'chest',
  portable: true,
  examination: 'The oval stone has a chipped edge.',
  discovery: [{ text: 'The stone has a chipped edge.' }],
};
const opening: Interaction = {
  verb: 'open',
  targetId: chest.id,
  gmActionMeaning: 'Lift the lid.',
  blockers: [],
  onSuccess: 'You lift the lid.', effect: { type: 'set', property: 'open', value: true },
};
const close: Interaction = {
  ...opening,
  verb: 'close',
  gmActionMeaning: 'Lower the lid.',
  onSuccess: 'You lower the lid.', effect: { type: 'set', property: 'open', value: false },
};

function shed(): Adventure {
  return structuredClone({
    formatVersion: 27,
    id: 'private-shed',
    contentVersion: 1,
    title: 'Customs Shed',
    premise: 'Find the missing jewel.',
    gmVoice: 'Plain and observant.',
    mode: 'Classic',
    startingLocation: 'shed',
    locations: [
      {
        id: 'shed',
        name: 'Shed',
        description: 'The shed smells of salt.',
        details: [],
        routes: [{ id: 'west', aliases: ['west'], to: 'quay', label: 'West to the quay' }],
      },
      {
        id: 'quay',
        name: 'Quay',
        description: 'Waves tap the quay.',
        details: [],
        routes: [{ id: 'east', aliases: ['east'], to: 'shed', label: 'East to the shed' }],
      },
    ],
    objectives: [{ id: 'survey', text: 'Find the missing jewel', won: 'Finished' }],
    objects: [chest, gem],
    interactions: [opening, close],
  });
}

const action = (verb: string, target = chest.id) => ({ kind: 'action' as const, verb, target });

test('automatic container actions open, inspect, take, replace and close through a single checked turn', async () => {
  const a = shed();
  a.objects[0].container = {};
  a.interactions = [];
  const start = initialState(a);
  assert.ok(!briefing(a, start).objects.some(({ id }) => id === gem.id));
  const turn = await play(a, start, 'Open the chest, examine the ruby and put it back after taking it.', {
    async converse(_input, perform) {
      const opened = perform(op('open', chest.id));
      assert.ok(opened.briefing.objects.some(({ id }) => id === gem.id));
      assert.match(perform(op('examine', gem.id)).result!.observations.join(' '), /chipped edge/);
      assert.deepEqual(perform(op('take', gem.id)).briefing.scene.inventory, ['Oval ruby']);
      const replaced = perform(op('put', chest.id, { parameters: { item: gem.id } }));
      assert.deepEqual(replaced.briefing.scene.inventory, []);
      assert.match(replaced.briefing.scene.description, /Inside the customs chest.*Oval ruby/);
      assert.ok(!perform(op('close', chest.id)).briefing.objects.some(({ id }) => id === gem.id));
      return '';
    },
  });
  assert.equal(turn.state.properties['chest.open'], false);
  assert.deepEqual(turn.state.positions, start.positions);
  assert.deepEqual(turn.state.clues, [gem.id]);
});

test('two containers share verbs and concealed contents cannot be deposited or peeked at', async () => {
  const a = shed();
  a.interactions = [];
  a.objects[0].container = {};
  a.objects.push(
    { ...chest, id: 'coffer', name: 'Coffer', aliases: ['coffer'], container: {} },
    { ...gem, id: 'hidden-pearl', name: 'White pearl', aliases: ['pearl'], inside: 'coffer' },
  );
  const start = initialState(a);
  const offered = briefing(a, start).actions;
  assert.ok(offered.every(action => !Object.hasOwn(action, 'aliases')));
  for (const name of ['open', 'close', 'put']) {
    const targets = offered.filter(({ verb }) => verb === name).map(({ targetId }) => targetId);
    assert.deepEqual(targets.sort(), [chest.id, 'coffer'], name);
  }
  const opened = resolveProposal(a, start, op('open', chest.id)).state;
  const view = briefing(a, opened);
  assert.ok(view.objects.some(({ id }) => id === gem.id));
  assert.doesNotMatch(JSON.stringify(view), /hidden-pearl|White pearl/);
  await assert.rejects(play(a, opened, 'Put the pearl in the chest.', operations(op('put', chest.id, { parameters: { item: 'hidden-pearl' } }))));
  const held = resolveProposal(a, opened, op('take', gem.id)).state;
  for (const badDeposit of [op('put', chest.id), op('put', 'coffer', { parameters: { item: gem.id } })]) {
    const result = resolveProposal(a, held, badDeposit);
    assert.notEqual(result.outcome, 'succeeded');
    assert.deepEqual(result.state.positions, held.positions);
  }
  assert.equal(resolveProposal(a, held, op('open', 'coffer')).state.properties['coffer.open'], true);
});

test('a blocked authored opening suppresses only the default for its target', () => {
  const a = shed();
  a.objects[0].container = {};
  a.objects[0].properties!.locked = true;
  a.objects.push({
    ...chest, id: 'coffer', name: 'Coffer', aliases: ['coffer'], container: { reveal: 'always', access: 'never' },
  }, {
    id: 'gate', name: 'Gate', aliases: [], startingLocation: 'shed', examination: 'An iron gate.', properties: { open: false },
  });
  a.interactions = [
    { ...opening, verb: 'unseal', blockers: [{ if: { 'chest.locked': true }, text: 'The chest is locked.' }] },
    { ...opening, targetId: 'gate' },
  ];
  const start = initialState(a);
  const view = briefing(a, start);
  assert.deepEqual(view.actions.filter(({ verb }) => verb === 'open').map(action => action.targetId), ['gate']);
  assert.ok(!view.actions.some(({ targetId }) => targetId === 'coffer'));
  const blocked = resolveProposal(a, start, op('unseal', chest.id));
  assert.equal(blocked.reply, 'The chest is locked.');
  assert.equal(blocked.state.properties['chest.open'], false);
  assert.deepEqual(blocked.state.positions, start.positions);

  a.interactions.shift();
  const collision = briefing(a, initialState(a));
  const openings = collision.actions.filter(({ verb }) => verb === 'open');
  assert.deepEqual(openings.map(({ targetId }) => targetId).sort(), [chest.id, 'gate']);
  const derivedOpen = openings.find(({ targetId }) => targetId === chest.id)!;
  assert.ok(!Object.hasOwn(derivedOpen, 'id'));
  assert.ok(!Object.hasOwn(derivedOpen, 'target'));
  assert.ok(!Object.hasOwn(derivedOpen, 'label'));
});

test('a warning cannot remove words from a discovery in the same turn', async () => {
  const a = shed();
  a.objects[0].discovery = [{ text: 'Beware! Low bridge.', verbatim: true }];
  const effect = a.interactions[0].effect;
  assert.equal(effect?.type, 'set');
  effect.firstUse = { text: 'Beware!', interrupt: true };
  const turn = await play(a, initialState(a), 'examine chest and open chest', operations(op("examine", "chest"), op("open", "chest")));
  assert.equal(turn.state.properties['chest.open'], true);
  assert.match(turn.reply, /Beware! Low bridge\..*Beware!$/);
});

test('opaque contents, their interactions, focus and choices stay private until the lid opens', async () => {
  const full = shed();
  const start = initialState(full);
  const empty = shed();
  empty.objects.pop();
  const emptyStart = initialState(empty);
  full.interactions.push({
    verb: 'weigh-secret-ruby',
    targetId: gem.id, gmActionMeaning: 'Weigh the oval ruby.',
    blockers: [{ if: { notReachable: gem.id }, text: 'The ruby is too far away.' }],
    effect: { type: 'discover', text: 'The scale settles.' },
  });
  const stale = { ...start, focus: gem.id, pending: [action('take', gem.id), action('examine', chest.id)] };
  assert.deepEqual(briefing(full, stale), briefing(empty, emptyStart));
  assert.deepEqual(scene(full, start), scene(empty, emptyStart));
  for (const command of ['take ruby', 'examine ruby', fixtureTurn('examine chest', op('examine', 'chest'))]) {
    assert.equal(
      (await playTurn(full, start, command)).reply,
      (await playTurn(empty, emptyStart, command)).reply,
      typeof command === 'string' ? command : command.text,
    );
  }
  const hiddenAction = resolveProposal(full, start, action('weigh-secret-ruby', gem.id));
  assert.equal(hiddenAction.outcome, 'blocked');
  assert.doesNotMatch(hiddenAction.reply, /ruby|jewel/i);

  const opened = await play(full, start, 'open chest', operations(op("open", "chest")));
  assert.match(opened.reply, /Oval ruby/);
  assert.deepEqual(opened.state.positions[gem.id], { kind: 'inside', container: chest.id });
  assert.ok(briefing(full, opened.state).objects.some(({ id }) => id === gem.id));
  assert.ok(briefing(full, opened.state).actions.some(({ verb }) => verb === 'weigh-secret-ruby'));
  assert.match((await play(full, opened.state, 'examine chest', operations(op("examine", "chest")))).reply, /Oval ruby/);
  assert.match((await play(empty, emptyStart, 'open chest', operations(op("open", "chest")))).reply, /empty/);
});

test('a renamed chest and two distinct contents share the same projection and ordinary pickup', async () => {
  const a = shed();
  const box = a.objects.find(({ id }) => id === chest.id)!;
  box.id = 'trunk';
  box.name = 'Travel trunk';
  box.aliases = ['trunk'];
  a.interactions.forEach((interaction) => {
    interaction.targetId = box.id;
  });
  a.objects[1].inside = box.id;
  a.objects.push({ ...gem, id: 'round-ruby', name: 'Round ruby', inside: box.id });
  const start = initialState(a);
  const opened = resolveProposal(a, start, action('open', box.id));
  assert.deepEqual(scene(a, start).locationItems, ['Travel trunk']);
  assert.deepEqual(scene(a, opened.state).locationItems, ['Travel trunk (Oval ruby, Round ruby)']);
  assert.match(opened.reply, /Inside the travel trunk — Oval ruby, Round ruby/);
  const oval = resolveProposal(a, opened.state, action('take', gem.id));
  assert.deepEqual(scene(a, oval.state).inventory, ['Oval ruby']);
  const shut = resolveProposal(a, oval.state, action('close', box.id));
  assert.deepEqual(scene(a, oval.state).locationItems, ['Travel trunk (Round ruby)']);
  assert.deepEqual(scene(a, shut.state).locationItems, ['Travel trunk']);
  const openAgain = resolveProposal(a, shut.state, action('open', box.id));
  assert.match(openAgain.reply, /Round ruby/);
  assert.doesNotMatch(openAgain.reply, /Oval ruby/);
  const round = resolveProposal(a, openAgain.state, action('take', 'round-ruby'));
  assert.deepEqual(scene(a, round.state).inventory, ['Oval ruby', 'Round ruby']);
  assert.match(scene(a, round.state).description, /travel trunk is empty/);
  const away = await play(a, round.state, 'west', operations());
  assert.equal(away.state.location, 'quay');
  assert.deepEqual(scene(a, away.state).inventory, ['Oval ruby', 'Round ruby']);
});

test('putting a reachable item back in its own container cannot claim another success', () => {
  const a = shed();
  a.interactions.push({
    verb: 'return', targetId: chest.id, gmActionMeaning: 'Replace the jewel.',
    parameters: { item: { type: 'object', required: true } },
    blockers: [{ if: { 'parameters.item': { '!=': gem.id } }, text: 'Wrong jewel.' }],
    effect: { type: 'moveObject', objectId: 'parameters.item', from: { system: 'reachable' }, to: { inside: chest.id } },
    onSuccess: [
      { if: { item: gem.id, inside: chest.id }, text: 'The jewel settles into its recess.' },
      { text: 'The jewel slides away.' },
    ],
  });
  const open = resolveProposal(a, initialState(a), action('open'));
  const held = resolveProposal(a, open.state, action('take', gem.id));
  const offer = op('return', chest.id, { parameters: { item: gem.id } });
  const placed = resolveProposal(a, held.state, offer);
  assert.deepEqual(placed.observations, ['The jewel settles into its recess.']);
  const repeat = resolveProposal(a, placed.state, offer);
  assert.equal(repeat.outcome, 'blocked');
  assert.match(repeat.reply, /already|inside|place|move/i);
  assert.deepEqual(repeat.state, placed.state);
});

test('visible glass contents can be examined while take and direct transfer both respect access', () => {
  const a = shed();
  a.objects[0].container = { reveal: 'always', access: 'open' };
  a.objects.push({
    id: 'plinth', name: 'Plinth', startingLocation: 'shed', aliases: [], examination: 'A stone stand.',
    container: { access: 'depositOnly', accepts: [gem.id] },
  });
  const offer: Interaction = {
    verb: 'display', targetId: 'plinth',
    gmActionMeaning: 'Place the ruby on the plinth.',
    parameters: { item: { type: 'object', required: true } },
    onSuccess: 'The jewel is displayed.',
    effect: { type: 'moveObject', objectId: 'parameters.item', from: { system: 'reachable' }, to: { inside: 'plinth' } },
  };
  a.interactions.push(offer);
  const start = initialState(a);
  const take = action('take', gem.id);
  const display = op(offer.verb, offer.targetId, { parameters: { item: gem.id } });
  assert.match(briefing(a, start).objects.find((o) => o.id === gem.id)!.status!, /out of reach/);
  assert.doesNotMatch(JSON.stringify(briefing(a, start).actions), /"from":|"system":"reachable"/);
  const examined = resolveProposal(a, start, action('examine', gem.id));
  assert.match(examined.reply, /chipped edge/);
  for (const blocked of [take, display]) {
    const turn = resolveProposal(a, examined.state, blocked);
    assert.equal(turn.outcome, 'blocked');
    assert.match(turn.reply, /out of reach/);
    assert.deepEqual(turn.state.positions, start.positions);
  }
  const open = resolveProposal(a, examined.state, action('open'));
  const placed = resolveProposal(a, open.state, display);
  assert.equal(placed.outcome, 'succeeded');
  assert.deepEqual(placed.state.positions[gem.id], { kind: 'inside', container: 'plinth' });
  assert.equal(resolveProposal(a, placed.state, take).reply, 'You cannot reach that from here.');
  assert.ok(!briefing(a, placed.state).objects.some(({ id }) => id === gem.id));
  assert.deepEqual(briefing(a, placed.state).knownClues, [gem.discovery[0].text]);

  a.objects[0].container.access = 'never';
  const sealed = resolveProposal(a, initialState(a), action('open'));
  assert.equal(resolveProposal(a, sealed.state, take).outcome, 'blocked');
});

test('explicit unlocking leaves the lid shut and a failed attempt leaves the alarm armed', async () => {
  const a = shed();
  a.objects.push(
    { id: 'key', name: 'Key', startingLocation: 'shed', aliases: [], portable: true, examination: 'A small key.' },
    { id: 'lock', name: 'Lock', startingLocation: 'shed', aliases: [], properties: { locked: true }, examination: 'An iron lock.' },
  );
  const open = a.interactions[0];
  open.blockers = [{ if: [{ 'lock.locked': true }], text: 'The chest is locked.' }];
  assert.equal(open.effect?.type, 'set');
  open.effect.firstUse = { text: 'A brass alarm rings.' };
  a.interactions.push({
    verb: 'unlock', targetId: 'lock',
    gmActionMeaning: 'Unlock the chest with the key.',
    blockers: [{ if: [{ notCarrying: 'key' }], text: 'You need the key.' }],
    onSuccess: 'The lock clicks.', effect: { type: 'set', property: 'locked', value: false },
  });
  const start = initialState(a);
  const locked = resolveProposal(a, start, action('open'));
  assert.equal(locked.reply, 'The chest is locked.');
  assert.equal(locked.state.usedSetInteractions, undefined);
  const unlock = action('unlock', 'lock');
  assert.equal(resolveProposal(a, locked.state, unlock).outcome, 'blocked');
  const key = await play(a, locked.state, 'take key', operations(op("take", "key")));
  const unlocked = resolveProposal(a, key.state, unlock);
  assert.equal(unlocked.state.properties['lock.locked'], false);
  assert.equal(unlocked.state.properties['chest.open'], false);
  assert.ok(!briefing(a, unlocked.state).objects.some(({ id }) => id === gem.id));

  const opened = resolveProposal(a, unlocked.state, action('open'));
  assert.equal(opened.state.properties['chest.open'], true);
  assert.deepEqual(opened.state.usedSetInteractions, ['open']);
  assert.equal(opened.interrupted, true);
  assert.deepEqual(opened.warnings, ['A brass alarm rings.']);
  const shut = resolveProposal(a, opened.state, action('close'));
  assert.deepEqual(shut.state.usedSetInteractions, ['open']);
  const reopened = resolveProposal(a, shut.state, action('open'));
  assert.equal(reopened.interrupted, false);
  assert.deepEqual(reopened.warnings, []);
  assert.deepEqual(unlocked.state.usedSetInteractions, undefined);
  assert.equal(resolveProposal(a, unlocked.state, action('open')).interrupted, true);
});

test('a first-use advisory only fires on that interaction’s first successful property change', () => {
  const a = shed();
  a.objects.push({ id: 'sign', name: 'Sign', startingLocation: 'shed', aliases: [], properties: { on: true }, examination: 'A signal sign.' });
  a.interactions.push(
    {
      ...opening,
      verb: 'enable',
      targetId: 'sign',
      onSuccess: 'The sign glows.', effect: { type: 'set', property: 'on', value: true, firstUse: {
        text: 'A small indicator flashes.', interrupt: false,
      } },
    },
    {
      ...close,
      verb: 'disable',
      targetId: 'sign',
      onSuccess: 'The sign goes dark.', effect: { type: 'set', property: 'on', value: false, firstUse: {
        text: 'The relay ticks.', interrupt: false,
      } },
    },
  );
  const start = initialState(a);
  const alreadyOn = resolveProposal(a, start, action('enable', 'sign'));
  assert.equal(alreadyOn.state.usedSetInteractions, undefined);
  const off = resolveProposal(a, alreadyOn.state, action('disable', 'sign'));
  assert.deepEqual(off.notices, ['The relay ticks.']);
  const on = resolveProposal(a, off.state, action('enable', 'sign'));
  assert.deepEqual(on.notices, ['A small indicator flashes.']);
  assert.equal(on.interrupted, false);
  const offAgain = resolveProposal(a, on.state, action('disable', 'sign'));
  assert.equal(offAgain.notices, undefined);
  assert.deepEqual(offAgain.state.usedSetInteractions, ['disable', 'enable']);
});

test('darkness hides open contents without reporting emptiness', () => {
  const full = shed();
  full.locations[0].dark = 'The shed is dark.';
  full.objects[0].touch = 'You can feel the chest beside the door.';
  const empty = structuredClone(full);
  empty.objects.pop();
  const opened = resolveProposal(full, initialState(full), action('open'));
  const nothing = resolveProposal(empty, initialState(empty), action('open'));
  assert.equal(opened.state.properties['chest.open'], true);
  assert.equal(opened.reply, nothing.reply);
  assert.doesNotMatch(opened.reply, /oval|ruby|empty/i);
  assert.deepEqual(briefing(full, opened.state), briefing(empty, nothing.state));
  assert.equal(resolveProposal(full, opened.state, action('take', gem.id)).outcome, 'blocked');
});

test('one opening that also lights a room describes the contents once', () => {
  const a = shed();
  a.locations[0].dark = 'The shed is dark.';
  a.objects[0].touch = 'You can feel the chest beside the door.';
  a.objects[0].givesLightIf = [{ 'chest.open': true }];
  const opened = resolveProposal(a, initialState(a), action('open'));
  const contents = 'Inside the customs chest — Oval ruby.';
  assert.equal(opened.reply.split(contents).length, 2);
  assert.equal(opened.observations.filter((line) => line === contents).length, 1);
  assert.match(opened.reply, /The shed smells of salt/);
});

test('adventure validation requires a single placement and a matching container access policy', () => {
  const cases: [string, (a: Adventure) => void, RegExp][] = [
    ['two placements', (a) => { a.objects[1].startingLocation = 'shed'; }, /one initial placement/],
    ['missing container', (a) => { a.objects[1].inside = 'unknown'; }, /container at a location/],
    ['inside itself', (a) => { delete a.objects[0].startingLocation; a.objects[0].inside = 'chest'; }, /container at a location/],
    ['lidless container with open', (a) => { a.objects[0].container!.access = 'always'; }, /chest\.properties\.open/],
    ['no open property', (a) => { delete a.objects[0].properties; }, /chest\.properties\.open:/],
    ['invalid reveal', (a) => { Object.assign(a.objects[0].container!, { reveal: 'sometimes' }); }, /open or always/],
    ['invalid warning', (a) => { Object.assign(a.interactions[0].effect!, { firstUse: { text: '' } }); }, /firstUse.text/],
  ];
  for (const [name, change, diagnostic] of cases) {
    const a = shed();
    change(a);
    assert.throws(() => initialState(a), diagnostic, name);
  }
});

test('inside conditions can refer to a declared initial placement without a storage action', () => {
  const a = shed();
  const close = a.interactions[1];
  close.blockers = [{ if: [{ item: gem.id, notInside: chest.id }], text: 'Leave the empty chest open.' }];
  const opened = resolveProposal(a, initialState(a), action('open'));
  assert.equal(resolveProposal(a, opened.state, action('close')).outcome, 'succeeded');
  const taken = resolveProposal(a, opened.state, action('take', gem.id));
  assert.equal(resolveProposal(a, taken.state, action('close')).reply, 'Leave the empty chest open.');
});

test('an explicit removal from an opted-in container still checks the item’s ordinary pickup guard', () => {
  const a = shed();
  a.objects.push({ id: 'mitt', name: 'Mitt', startingLocation: 'shed', aliases: [], portable: true, examination: 'A mitt.' });
  a.objects[1].take = { blockers: [{ if: [{ notCarrying: 'mitt' }], text: 'Put on the protective mitt first.' }] };
  a.interactions.push({
    verb: 'lift', targetId: chest.id,
    gmActionMeaning: 'Remove the stone.',
    blockers: [{ if: { notCarrying: 'mitt' }, text: 'Put on the protective mitt first.' }],
    onSuccess: 'You lift it.', effect: { type: 'moveObject', objectId: gem.id, from: { inside: chest.id }, to: { system: 'inventory' } },
  });
  const opened = resolveProposal(a, initialState(a), action('open'));
  for (const attempted of [action('take', gem.id), action('lift')]) {
    const turn = resolveProposal(a, opened.state, attempted);
    assert.equal(turn.reply, 'Put on the protective mitt first.');
    assert.deepEqual(turn.state.positions[gem.id], { kind: 'inside', container: chest.id });
  }
  const protectedHand = resolveProposal(a, opened.state, action('take', 'mitt'));
  const removed = resolveProposal(a, protectedHand.state, action('lift'));
  assert.equal(removed.outcome, 'succeeded');
  assert.equal(removed.state.positions[gem.id].kind, 'held');
});

test('storage cannot use an initially contained item as another container', () => {
  const a = shed();
  a.objects.push({ id: 'tag', name: 'Tag', startingLocation: 'shed', aliases: [], portable: true, examination: 'A tag.' });
  a.interactions.push({
    verb: 'nest', targetId: gem.id,
    gmActionMeaning: 'Put the tag inside the jewel.', blockers: [],
    onSuccess: 'Stored.',
    effect: { type: 'moveObject', objectId: 'tag', to: { inside: gem.id } },
  });
  assert.throws(() => initialState(a), /nest\.effect\.to/);
});

test('an explicitly rejected item stays held after a successful transfer in the same turn', async () => {
  const a = shed();
  delete a.objects[1].inside;
  a.objects[1].startingLocation = 'shed';
  a.objects.push({ id: 'tag', name: 'Tag', startingLocation: 'shed', aliases: [], portable: true, examination: 'A tag.' });
  a.interactions.push({
    verb: 'stash', targetId: chest.id,
    gmActionMeaning: 'Put the ruby inside the chest.',
    parameters: { item: { type: 'object', required: true } },
    blockers: [
      { if: { notKnown: gem.id }, text: 'Check the ruby first.' },
      { if: { 'chest.open': false }, text: 'You cannot reach inside.' },
      { if: { 'parameters.item': { '!=': gem.id } }, text: 'Only the ruby fits.' },
      { if: { notCarrying: gem.id }, text: 'You need the ruby.' },
    ],
    onSuccess: 'The ruby rests inside the chest.',
    effect: { type: 'moveObject', objectId: 'parameters.item', to: { inside: chest.id } },
  });
  const stash = op('stash', chest.id, { parameters: { item: gem.id } });
  const wrong = op('stash', chest.id, { parameters: { item: 'tag' } });
  const holdingTag = resolveProposal(a, initialState(a), action('take', 'tag')).state;
  const away = await play(a, holdingTag, 'west', operations());
  assert.match(resolveProposal(a, away.state, wrong).reply, /from here/);
  assert.match(resolveProposal(a, holdingTag, wrong).reply, /Check the ruby first/);

  const checked = resolveProposal(a, holdingTag, action('examine', gem.id)).state;
  assert.match(resolveProposal(a, checked, wrong).reply, /cannot reach inside/);
  const opened = resolveProposal(a, checked, action('open')).state;
  assert.ok(!briefing(a, opened).actions.some(({ verb }) => verb === 'put'));
  assert.equal(resolveProposal(a, opened, stash).reply, 'You need the ruby.');
  assert.equal(resolveProposal(a, opened, wrong).reply, 'Only the ruby fits. You still have the tag.');

  const ready = resolveProposal(a, opened, action('take', gem.id)).state;
  const turn = await play(a, ready, 'Stash the ruby, then the tag', operations(stash, wrong));
  assert.equal(turn.reply, 'The ruby rests inside the chest. Only the ruby fits. You still have the tag.');
  assert.deepEqual(turn.state.positions[gem.id], { kind: 'inside', container: chest.id });
  assert.equal(turn.state.positions.tag.kind, 'held');
});

test('a private inference list leaves the eligible held item usable and conceals unoffered IDs', async () => {
  const a = shed();
  a.objects.push(
    { id: 'key', name: 'Key', startingLocation: 'shed', aliases: [], portable: true, examination: 'A marked key.' },
    { id: 'tray', name: 'Tray', startingLocation: 'shed', aliases: [], examination: 'A wooden tray.',
      container: { access: 'depositOnly', accepts: ['key', gem.id] } },
  );
  a.interactions.push({
    verb: 'deposit', targetId: 'tray', gmActionMeaning: 'Leave an item on the tray.',
    parameters: { item: { type: 'object', required: true, inferFromInventory: ['key', gem.id], missing: 'Nothing to deposit.' } },
    onSuccess: 'The item rests on the tray.',
    effect: { type: 'moveObject', objectId: 'parameters.item', to: { inside: 'tray' } },
  });
  const holding = resolveProposal(a, initialState(a), op('take', 'key')).state;
  const view = briefing(a, holding);
  assert.ok(view.actions.some(({ verb }) => verb === 'deposit'));
  assert.doesNotMatch(JSON.stringify(view), /inferFromInventory|concealed-ruby|Oval ruby/);
  await assert.rejects(play(a, holding, 'Deposit the ruby', operations(op('deposit', 'tray', { parameters: { item: gem.id } }))));
  const placed = await play(a, holding, 'Deposit the key', operations(op('deposit', 'tray')));
  assert.deepEqual(placed.state.positions.key, { kind: 'inside', container: 'tray' });
  assert.deepEqual(placed.state.positions[gem.id], holding.positions[gem.id]);
});

test('an ordinary inventory transfer names only a visible item and does not count as a puzzle guess', async () => {
  const a = shed();
  a.objectives[0].gmSolution = ['Open the chest and take the ruby.'];
  a.interactions.push({
    verb: 'offer', targetId: chest.id, gmActionMeaning: 'Offer an item to customs.',
    parameters: { item: { type: 'object', required: true } },
    effect: { type: 'moveObject', objectId: 'parameters.item', to: { system: 'offstage' } },
    onSuccess: 'The item is accepted.',
  });
  const offer = op('offer', chest.id, { parameters: { item: gem.id } });
  const start = initialState(a);
  const guessed = resolveProposal(a, start, offer);
  assert.equal(guessed.outcome, 'blocked');
  assert.doesNotMatch(guessed.reply, /ruby/i);
  assert.deepEqual(guessed.state, start);

  const opened = resolveProposal(a, start, action('open')).state;
  const refusal = await play(a, opened, 'Offer the ruby', operations(offer));
  assert.match(refusal.reply, /need the oval ruby in hand/i);
  assert.doesNotMatch(refusal.reply, /concealed-ruby/);
  assert.deepEqual(refusal.state.positions, opened.positions);
  assert.equal(refusal.state.attempts, undefined);
});

test('a side prize can start out of sight in a fixed container in the side room', async () => {
  const a = shed();
  a.startingLocation = 'quay';
  // Require a return to the quay. Merely starting there is not a survey.
  a.locations[0].properties = { visited: false };
  a.locations[0].onEnter = [{ effect: { type: 'set', property: 'shed.visited', value: true }, text: 'Survey begun.' }];
  a.endings = [
    { outcome: 'win', if: [{ at: 'quay' }, { carrying: gem.id }], points: 8, text: 'Cargo recovered.' },
    { outcome: 'win', if: [{ at: 'quay' }, { 'shed.visited': true }], points: 5, text: 'Survey complete.' },
  ];
  const cargo = 'Recover the cargo';
  a.objectives.push({
    id: 'cargo', optional: true, text: cargo, revealIf: { at: 'shed' },
    completedIf: [{ at: 'quay' }, { carrying: gem.id }],
  });
  const start = initialState(a);
  assert.equal(scene(a, start).optionalObjectives, undefined);
  const enter = (await play(a, start, 'east', operations())).state;
  assert.deepEqual(enter.revealedObjectives, ['cargo']);
  assert.deepEqual(scene(a, enter).optionalObjectives, [{ text: cargo, completed: false }]);
  assert.doesNotMatch(JSON.stringify([scene(a, enter), briefing(a, enter)]), /ruby/i);
  const basic = (await play(a, enter, 'west', operations())).state;
  assert.equal(basic.score, 5);
  assert.deepEqual(scene(a, basic).optionalObjectives, [{ text: cargo, completed: false }]);
  const open = (await play(a, enter, 'open chest', operations(op("open", "chest")))).state;
  const take = (await play(a, open, 'take ruby', operations(op("take", "concealed-ruby")))).state;
  const bonus = (await play(a, take, 'west', operations())).state;
  assert.equal(bonus.score, 8);
  assert.deepEqual(scene(a, bonus).optionalObjectives, [{ text: cargo, completed: true }]);
  a.objects[0].container!.access = 'never';
  const inaccessible = (await play(a, initialState(a), 'east', operations())).state;
  const unlocked = (await play(a, inaccessible, 'open chest', operations(op('open', 'chest')))).state;
  const blocked = resolveProposal(a, unlocked, op('take', gem.id));
  assert.equal(blocked.outcome, 'blocked');
  assert.equal((await play(a, blocked.state, 'west', operations())).state.score, 5);
});

test('grouped opening and an authored deposit suppress the corresponding automatic actions', () => {
  const a = shed();
  a.interactions = [{
    verb: 'raise', targetId: chest.id, gmActionMeaning: 'Raise the lid.',
    blockers: [{ if: { 'chest.open': false }, text: 'A chain holds the lid shut.' }],
    effects: [{ type: 'set', property: 'open', value: true }], onSuccess: 'The lid rises.',
  }, {
    verb: 'deposit', targetId: chest.id, gmActionMeaning: 'Deposit the jewel.',
    parameters: { item: { type: 'object', required: true } },
    blockers: [{ if: { 'chest.open': true }, text: 'The deposit is blocked.' }],
    onSuccess: 'The jewel settles inside.',
    effects: [{ type: 'moveObject', objectId: 'parameters.item', to: { inside: chest.id } }],
  }];
  const start = initialState(a);
  assert.deepEqual(briefing(a, start).actions.map(i => i.verb), ['raise', 'deposit', 'close']);
  assert.equal(resolveProposal(a, start, action('raise')).outcome, 'blocked');
  delete a.interactions[0].blockers;
  const opened = resolveProposal(a, start, action('raise'));
  assert.match(opened.reply, /Oval ruby/);
  const holding = resolveProposal(a, opened.state, op('take', gem.id)).state;
  assert.ok(!briefing(a, holding).actions.some(i => i.verb === 'put'));
  const refused = resolveProposal(a, holding, op('deposit', chest.id, { parameters: { item: gem.id } }));
  assert.equal(refused.reason, 'The deposit is blocked.');
  assert.deepEqual(refused.state.positions, holding.positions);
});

test('automatic deposits count for placement, retrieval and concealed alternatives', () => {
  const a = shed();
  a.objects.push({ ...gem, id: 'coin', name: 'Coin', inside: undefined, startingLocation: 'shed' });
  a.interactions.push({
    verb: 'recover', targetId: chest.id, gmActionMeaning: 'Retrieve the coin.',
    blockers: [{ if: { item: 'coin', notInside: chest.id }, text: 'No coin inside.' }],
    onSuccess: 'Coin recovered.', effect: { type: 'moveObject', objectId: 'coin', from: { inside: chest.id }, to: { system: 'inventory' } },
  });
  let s = initialState(a);
  for (const request of [op('take', 'coin'), op('open', chest.id), op('put', chest.id, { parameters: { item: 'coin' } })])
    s = resolveProposal(a, s, request).state;
  const recovered = resolveProposal(a, s, op('recover', chest.id)).state;
  const closed = resolveProposal(a, recovered, op('close', chest.id)).state;
  a.interactions.push({
    verb: 'spend', targetId: chest.id, gmActionMeaning: 'Spend an item.',
    parameters: { item: { type: 'object', required: true, inferFromInventory: ['coin', gem.id] } },
    effect: { type: 'moveObject', objectId: 'parameters.item', to: { system: 'offstage' } }, onSuccess: 'Spent.',
  });
  assert.doesNotMatch(JSON.stringify(briefing(a, closed)), /concealed-ruby|inferFromInventory/);
  const spent = resolveProposal(a, closed, op('spend', chest.id)).state;
  assert.equal(spent.positions.coin.kind, 'offstage');
  assert.deepEqual(spent.positions[gem.id], { kind: 'inside', container: chest.id });
});

test('generated put applies acceptance and capacity and a deposit-only container stays closed to extraction', () => {
  const a = shed();
  a.interactions = [];
  a.objects.push(
    { id: 'basket', name: 'Basket', aliases: [], startingLocation: 'shed', examination: 'A one-way basket.',
      container: { access: 'depositOnly', accepts: ['tag', 'key'], capacity: 1, onSuccess: 'The basket takes it.' } },
    ...['tag', 'key', 'pin'].map(id => ({ id, name: id, aliases: [], portable: true, startingLocation: 'shed', examination: 'A small object.' })),
  );
  const put = (item: string) => op('put', 'basket', { parameters: { item } });
  const start = ['tag', 'key', 'pin'].reduce((state, id) => resolveProposal(a, state, op('take', id)).state, initialState(a));
  const actions = briefing(a, start).actions.filter(({ targetId }) => targetId === 'basket');
  assert.deepEqual(actions.map(({ verb }) => verb), ['put']);
  assert.equal(actions[0].parameters?.item.type, 'object');
  assert.deepEqual(resolveProposal(a, start, put('pin')).state.positions, start.positions);
  const placed = resolveProposal(a, start, put('tag'));
  assert.match(placed.reply, /basket takes it/);
  assert.deepEqual(placed.state.positions.tag, { kind: 'inside', container: 'basket' });
  for (const attempt of [put('key'), put('tag'), op('take', 'tag')]) {
    const refused = resolveProposal(a, placed.state, attempt);
    assert.notEqual(refused.outcome, 'succeeded');
    assert.deepEqual(refused.state.positions, placed.state.positions);
  }
});

test('grouped transfers check capacity on final positions and reject a duplicate resolved item', () => {
  const a = shed();
  a.objects[0].container = { capacity: 1 };
  a.objects[0].properties!.open = true;
  a.objects.push(
    { ...chest, id: 'coffer', name: 'Coffer', container: { capacity: 1 }, properties: { open: true } },
    { ...chest, id: 'tray', name: 'Tray', container: { capacity: 1 }, properties: { open: true } },
    { ...gem, id: 'pearl', name: 'Pearl', inside: 'coffer' },
    { ...gem, id: 'tag', name: 'Tag', inside: undefined, startingLocation: 'shed' },
  );
  const swap: Interaction = {
    verb: 'swap', targetId: chest.id, gmActionMeaning: 'Exchange the contents.',
    effects: [
      { type: 'moveObject', objectId: gem.id, from: { inside: chest.id }, to: { inside: 'coffer' } },
      { type: 'moveObject', objectId: 'pearl', from: { inside: 'coffer' }, to: { inside: chest.id } },
    ],
    onSuccess: 'The jewel and pearl trade places.',
  };
  a.interactions.push(swap, {
    verb: 'load', targetId: 'tray', gmActionMeaning: 'Load two selected objects.',
    parameters: { first: { type: 'object', required: true }, second: { type: 'object', required: true } },
    effects: [
      { type: 'moveObject', objectId: 'parameters.first', to: { inside: 'tray' } },
      { type: 'moveObject', objectId: 'parameters.second', to: { inside: 'tray' } },
    ],
    onSuccess: 'Loaded.',
  });
  let initial = initialState(a);
  for (let pass = 0; pass < 2; pass++) {
    const shifted = resolveProposal(a, initial, op('swap', chest.id));
    assert.equal(shifted.outcome, 'succeeded', shifted.reply);
    assert.deepEqual(shifted.state.positions[gem.id], { kind: 'inside', container: 'coffer' });
    assert.deepEqual(shifted.state.positions.pearl, { kind: 'inside', container: chest.id });
    swap.effects!.reverse();
    initial = initialState(a);
  }
  const held = [gem.id, 'tag'].reduce((state, id) => resolveProposal(a, state, op('take', id)).state, initial);
  assert.equal(held.positions[gem.id].kind, 'held');
  assert.equal(held.positions.tag.kind, 'held');
  for (const second of ['tag', gem.id]) {
    const failed = resolveProposal(a, held, op('load', 'tray', { parameters: { first: gem.id, second } }));
    assert.equal(failed.outcome, 'blocked');
    assert.deepEqual(failed.state.positions, held.positions);
  }
});
