import assert from 'node:assert/strict';
import test from 'node:test';
import shed from '../../adventures/test/the-customs-shed/adventure.json' with { type: 'json' };
import starter from '../../authoring/templates/starter.json' with { type: 'json' };
import { briefing, initialState, resolveProposal, scene, type Adventure, type GameState } from '../index.ts';
import { action } from './operations.ts';

const object = (id: string, properties: Record<string, boolean>): Adventure['objects'][number] => ({
  id, name: id, aliases: [], startingLocation: 'shed', examination: 'A sturdy fixture.', properties,
});
const set = (verb: string, targetId: string, property: string, value: boolean): Adventure['interactions'][number] => ({
  verb, targetId, choiceText: verb.replaceAll('-', ' '), actionDescription: 'Adjust the fixture.',
  onSuccess: 'The fitting clicks.', effect: { type: 'set', property, value },
});
const attempt = (story: Adventure, state: GameState, verb: string, target?: string) =>
  resolveProposal(story, state, action(verb, target));

function lockedChest() {
  const story = structuredClone(shed) as Adventure;
  const chest = story.objects[0];
  chest.properties = { ...chest.properties, locked: true, polished: false };
  story.objects.push(object('gate', { open: false }), { ...object('key', {}), portable: true });
  const open = set('open-chest', 'chest', 'open', true);
  open.aliases = ['open'];
  open.blockers = [{ if: { 'chest.locked': true }, text: 'The chest is locked.' }];
  story.interactions.push(open);
  assert.equal(open.effect?.type, 'set');
  open.effect.firstUse = { text: 'The alarm rings.' };
  story.interactions.push(
    { ...set('open-gate', 'gate', 'open', true), aliases: ['open'] },
    { ...set('unlock-chest', 'chest', 'locked', false),
      blockers: [{ if: [{ notCarrying: 'key' }], text: 'You need the key.' }] },
    set('polish-chest', 'chest', 'polished', true),
  );
  return story;
}

test('isolates property changes, shared aliases, first-use warnings and fresh runs', () => {
  const story = lockedChest();
  const start = initialState(story);
  const separate = initialState(story);
  assert.notStrictEqual(start.properties, separate.properties);
  assert.equal(attempt(story, start, 'open-chest', 'chest').reply, 'The chest is locked.');
  assert.equal(attempt(story, start, 'unlock-chest', 'chest').reply, 'You need the key.');

  const gateOpen = attempt(story, start, 'open-gate', 'gate').state;
  assert.deepEqual(gateOpen.properties, { ...start.properties, 'gate.open': true });
  const keyHeld = attempt(story, gateOpen, 'take', 'key').state;
  const unlocked = attempt(story, keyHeld, 'unlock-chest', 'chest').state;
  assert.deepEqual(unlocked.properties, { ...gateOpen.properties, 'chest.locked': false });
  const closedView = briefing(story, unlocked);
  assert.ok(!closedView.objects.some(({ id }) => id === 'ruby'));
  assert.doesNotMatch(JSON.stringify(closedView), /chest\.(?:open|locked|polished)|gate\.open/);

  const opened = attempt(story, unlocked, 'open-chest', 'chest');
  assert.deepEqual(opened.state.properties, { ...unlocked.properties, 'chest.open': true });
  assert.deepEqual(opened.warnings, ['The alarm rings.']);
  assert.equal(opened.interrupted, true);
  assert.deepEqual(opened.state.usedSetInteractions, ['open-chest']);
  assert.match(opened.reply, /Inside the chest.*Ruby/);
  const polished = attempt(story, opened.state, 'polish-chest', 'chest');
  assert.deepEqual(polished.state.properties, { ...opened.state.properties, 'chest.polished': true });
  assert.doesNotMatch(polished.reply, /Inside the chest|Ruby/);

  const closed = attempt(story, polished.state, 'close', 'chest').state;
  assert.equal(closed.properties['chest.locked'], false);
  assert.equal(closed.properties['chest.open'], false);
  assert.ok(!briefing(story, closed).objects.some(({ id }) => id === 'ruby'));
  assert.equal(attempt(story, closed, 'take', 'ruby').outcome, 'blocked');
  const reopened = attempt(story, closed, 'open-chest', 'chest');
  assert.deepEqual(reopened.warnings, []);
  assert.deepEqual(attempt(story, reopened.state, 'take', 'ruby').state.positions.ruby, { kind: 'held' });
  assert.deepEqual(attempt(story, unlocked, 'open-chest', 'chest').warnings, opened.warnings);
  assert.deepEqual(separate.properties, {
    'chest.open': false, 'chest.locked': true, 'chest.polished': false, 'gate.open': false,
  });
  assert.deepEqual(start.properties, separate.properties);
});

test('light can reveal a sealed display without making its contents reachable', () => {
  const story = lockedChest();
  story.locations[0].dark = 'The shed is dark.';
  const chest = story.objects[0];
  chest.touch = 'You feel the glass.';
  chest.container = { reveal: 'always', access: 'never' };
  chest.givesLightIf = [{ 'chest.polished': true }];
  const start = initialState(story);
  assert.ok(!briefing(story, start).objects.some(({ id }) => id === 'ruby'));

  const polished = attempt(story, start, 'polish-chest', 'chest');
  assert.equal(polished.state.properties['chest.open'], false);
  assert.match(polished.reply, /Inside the chest.*Ruby/);
  assert.equal(attempt(story, polished.state, 'take', 'ruby').reply, 'That is out of reach.');
});

function oilLamp() {
  const story = structuredClone(shed) as Adventure;
  story.objects.push({
    ...object('lamp', {}),
    properties: { on: false, clean: false, fuel: { initial: 0, max: 2, label: 'fuel' } },
    onTurnStepEnd: [{ if: [{ 'lamp.on': true }, { at: 'shed' }], effect: { type: 'decrement', property: 'fuel' } }],
    onPropertyChange: [{
      if: { 'lamp.fuel': { becomes: 0 } }, text: 'Out of oil.', effect: { type: 'set', property: 'on', value: false },
    }],
  }, object('flask', { spent: false, capped: false }));
  story.interactions.push(
    { ...set('light-lamp', 'lamp', 'on', true), blockers: [{ if: { 'lamp.fuel': 0 }, text: 'Out of oil.' }] },
    set('clean-lamp', 'lamp', 'clean', true),
    set('cap-flask', 'flask', 'capped', true),
    { verb: 'refill-lamp', targetId: 'flask', choiceText: 'refill lamp', actionDescription: 'Pour in the oil.',
      blockers: [
        { if: { notReachable: 'lamp' }, text: 'Bring the lamp closer.' },
        { if: { 'flask.spent': true }, text: 'The flask is empty.' },
        { if: { 'lamp.fuel': { eq: 'max' } }, text: 'The lamp is already full.' },
      ],
      effects: [
        { type: 'increment', property: 'lamp.fuel', amount: 2 },
        { type: 'set', property: 'spent', value: true },
      ],
      onSuccess: 'The oil fills the lamp.' },
  );
  return story;
}

test('keeps the on, spent and unrelated properties independent of fuel', () => {
  const story = oilLamp();
  const start = initialState(story);
  assert.equal(attempt(story, start, 'light-lamp', 'lamp').reply, 'Out of oil.');
  const clean = attempt(story, start, 'clean-lamp', 'lamp').state;
  assert.deepEqual(clean.properties, { ...start.properties, 'lamp.clean': true });
  assert.equal(clean.properties['lamp.fuel'], 0);

  const filled = attempt(story, clean, 'refill-lamp', 'flask').state;
  assert.deepEqual(filled.properties, { ...clean.properties, 'flask.spent': true, 'lamp.fuel': 2 });
  const lit = attempt(story, filled, 'light-lamp', 'lamp').state;
  assert.equal(lit.properties['lamp.fuel'], 1);
  const exhausted = attempt(story, lit, 'wait').state;
  assert.deepEqual(exhausted.properties, { ...lit.properties, 'lamp.on': false, 'lamp.fuel': 0 });
  const capped = attempt(story, exhausted, 'cap-flask', 'flask').state;
  assert.deepEqual(capped.properties, { ...exhausted.properties, 'flask.capped': true });
  const spent = attempt(story, capped, 'refill-lamp', 'flask');
  assert.equal(spent.outcome, 'blocked');
  assert.equal(spent.state.properties['lamp.fuel'], 0);
});

test('keeps hidden exits, passage requirements and carrying on arrival separate', () => {
  const story = structuredClone(starter) as Adventure;
  story.objects.find(({ id }) => id === 'gate')!.properties!.locked = true;
  story.locations[0].routes[0].blockers = [{ if: [{ 'gate.locked': true }], text: 'The gate is locked.' }];
  story.interactions.push(set('unlock-gate', 'gate', 'locked', false));
  const start = initialState(story);
  assert.deepEqual(scene(story, start).exits, []);
  const open = attempt(story, start, 'open', 'gate').state;
  assert.match(scene(story, open).exits[0], /blocked/);
  assert.equal(attempt(story, open, 'move', 'south').reply, 'The gate is locked.');
  const unlocked = attempt(story, open, 'unlock-gate', 'gate').state;
  assert.equal(attempt(story, unlocked, 'move', 'south').state.won, false);
  const carrying = attempt(story, unlocked, 'take', 'kite').state;
  assert.equal(attempt(story, carrying, 'move', 'south').state.won, true);
});

test('rejects obsolete forms, malformed keys and undeclared reads and writes', () => {
  const invalid = (edit: (story: Adventure) => void, message: RegExp) => {
    const story = lockedChest();
    edit(story);
    assert.throws(() => initialState(story), message);
  };
  invalid(story => Object.assign(story, { formatVersion: 10 }), /formatVersion.*expected format 19/);
  invalid(story => Object.assign(story.objects[0], { switch: false }), /chest\.switch.*use properties/);
  invalid(story => { story.objects[0].properties!['lid.open'] = false; }, /chest\.properties\.lid\.open.*invalid ID/);
  invalid(story => Object.assign(story.objects[0].properties!, { locked: 'true' }), /chest\.properties\.locked.*boolean/);
  invalid(story => { story.objects[0].properties = Object.create({ open: false }); }, /chest\.properties.*own/);
  invalid(story => Object.defineProperty(story.objects[0].properties!, 'open', { enumerable: false }),
    /chest\.properties\.open.*enumerable/);
  invalid(story => { delete story.objects[0].properties!.open; story.objects[0].status = []; },
    /chest\.properties\.open.*declare/);
  invalid(story => { story.objects[0].properties!.open = 0; story.objects[0].status = []; },
    /chest\.properties\.open:/);
  invalid(story => Object.assign(story.locations[0].routes[0], { if: [] }), /routes\.west\.if.*visibleIf/);
  for (const key of ['chest.locked.extra', 'chest.constructor', 'chest.__proto__', 'chest.missing', 'absent.open']) {
    invalid(story => Object.assign(story.locations[0].routes[0], { visibleIf: [{ [key]: true }] }),
      new RegExp('routes\\.west\\.visibleIf\\[0\\]\\.' + key.replaceAll('.', '\\.') + ':'));
  }
  invalid(story => Object.assign(story.interactions[0].effect!, { type: 'switch' }), /effect\.type.*use set/);
  invalid(story => Object.assign(story.interactions[0].effect!, { property: 'gate.open' }), /effect\.property.*invalid ID/);
  invalid(story => Object.assign(story.interactions[0], { targetId: 'key' }), /effect\.property.*objects\.key\.properties/);
});

test('authored guards use declared booleans and allow an explicit flask reset', () => {
  const invalid = (edit: (story: Adventure) => void, message: RegExp) => {
    const story = oilLamp();
    edit(story);
    assert.throws(() => initialState(story), message);
  };
  invalid(story => { delete story.objects[2].properties!.on; }, /lamp\.on|lamp\.properties\.on/);
  invalid(story => { story.objects[2].properties!.on = 0; }, /lamp\.on|lamp\.properties\.on/);
  invalid(story => { delete story.objects[3].properties!.spent; }, /flask\.spent|flask\.properties\.spent/);
  invalid(story => { story.objects[3].properties!.spent = 0; }, /flask\.spent|flask\.properties\.spent/);

  const story = oilLamp();
  story.objects[3].properties!.spent = true;
  story.interactions.push({
    verb: 'reset-flask', targetId: 'flask', choiceText: 'reset', actionDescription: 'Reset the flask.',
    effects: [{ type: 'set', property: 'spent', value: false }], onSuccess: 'Reset.',
  });
  const start = initialState(story);
  assert.equal(attempt(story, start, 'refill-lamp', 'flask').reply, 'The flask is empty.');
  const reset = attempt(story, start, 'reset-flask', 'flask').state;
  assert.equal(reset.properties['flask.spent'], false);
  const refilled = attempt(story, reset, 'refill-lamp', 'flask').state;
  assert.equal(refilled.properties['flask.spent'], true);
  assert.equal(refilled.properties['lamp.fuel'], 2);

  story.objects[2].properties!.on = true;
  const empty = initialState(story);
  const waited = attempt(story, empty, 'wait');
  assert.equal(waited.state.properties['lamp.on'], true);
  assert.equal(waited.state.properties['lamp.fuel'], 0);
  assert.doesNotMatch(waited.reply, /Out of oil/);
});

test('grouped property changes preserve authored guards and roll back at an arithmetic bound', () => {
  const story = oilLamp();
  const light = story.interactions.find(i => i.verb === 'light-lamp')!;
  delete light.effect;
  light.onSuccess = [
    { if: [{ 'lamp.clean': true }, { 'lamp.on': true }], text: 'The glass gleams in the lamplight.' },
    { text: 'The dim glass is unchanged.' },
  ];
  light.effects = [
    { type: 'set', property: 'clean', value: true },
    { type: 'set', property: 'on', value: true },
  ];
  const start = initialState(story);
  const refused = attempt(story, start, light.verb);
  assert.equal(refused.outcome, 'blocked');
  assert.deepEqual(refused.state, start);
  assert.doesNotMatch(refused.reply, /gleams|dim glass/);
  const full = attempt(story, start, 'refill-lamp').state;
  const lit = attempt(story, full, light.verb);
  assert.equal(lit.state.properties['lamp.clean'], true);
  assert.equal(lit.state.properties['lamp.on'], true);
  assert.deepEqual(lit.observations, ['The glass gleams in the lamplight.']);
  const repeated = attempt(story, lit.state, light.verb);
  assert.equal(repeated.outcome, 'observed');
  assert.doesNotMatch(repeated.reply, /gleams|dim glass/);
  const refill = story.interactions.find(i => i.verb === 'refill-lamp')!;
  refill.blockers!.pop();
  refill.effects!.reverse();
  const atCapacity = { ...start, properties: { ...start.properties, 'lamp.fuel': 2 } };
  const capped = attempt(story, atCapacity, refill.verb, 'flask');
  assert.equal(capped.outcome, 'blocked');
  assert.deepEqual(capped.state, atCapacity);
  assert.doesNotMatch(capped.reply, /oil fills/);
});

test('result selection sees the last unit of fuel and keeps warnings and the ending', () => {
  const story = oilLamp();
  const clean = story.interactions.find(({ verb }) => verb === 'clean-lamp')!;
  clean.onSuccess = [
    { if: { 'lamp.on': false }, text: 'The lamp goes dark while you polish it.' },
    { if: { 'lamp.clean': true }, text: 'The clean lamp shines.' },
    { text: 'You rub the lamp.' },
  ];
  story.endings = [{
    outcome: 'win', after: clean.verb, if: { 'lamp.on': false }, text: 'You finish the work by touch.',
  }];
  const filled = attempt(story, initialState(story), 'refill-lamp').state;
  const lit = attempt(story, filled, 'light-lamp').state;
  assert.equal(lit.properties['lamp.fuel'], 1);
  const final = attempt(story, lit, clean.verb);
  assert.equal(final.state.properties['lamp.fuel'], 0);
  assert.equal(final.state.properties['lamp.on'], false);
  assert.equal(final.state.properties['lamp.clean'], true);
  assert.equal(final.state.won, true);
  assert.deepEqual(final.observations, ['The lamp goes dark while you polish it.', 'You finish the work by touch.']);
  assert.match(final.reply, /Out of oil/);
  assert.doesNotMatch(final.reply, /clean lamp shines|rub the lamp/);
});
