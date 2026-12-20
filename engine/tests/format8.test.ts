import assert from 'node:assert/strict';
import test from 'node:test';
import { briefing, initialState, resolveProposal, type Adventure } from '../index.ts';
import { conditionList } from '../format/adventure.ts';
import { action } from './operations.ts';

function workshop(): Adventure {
  return {
    formatVersion: 21, contentVersion: 1, id: 'workshop', title: 'Workshop', mode: 'Classic',
    premise: 'Make a print.', gmVoice: 'Brief.', startingLocation: 'shop',
    objectives: [{ id: 'card', text: 'Print the card.', won: 'Done.' }],
    locations: [{
      id: 'shop', name: 'Shop', description: 'Ink hangs in the air.',
      routes: [{
        id: 'out', to: 'street', label: 'Out', aliases: [],
        blockers: [
          { if: { notCarrying: 'card' }, text: 'Print the card first.' },
          { if: { 'press.printCount': { lt: 'threshold' } }, text: 'Print the card first.' },
        ],
      }],
    }, { id: 'street', name: 'Street', description: 'Daylight.', routes: [] }],
    objects: [{
      id: 'press', name: 'Press', startingLocation: 'shop', aliases: [], examination: 'Brass rollers.',
      properties: { open: true, printCount: { initial: 0, threshold: 1 }, otherCount: 0 },
      container: { reveal: 'open', access: 'open' },
      discovery: [{ text: 'A worn handle.' }, { text: 'PULL', verbatim: true }],
    }, {
      id: 'card', name: 'Card', inside: 'press', portable: true, aliases: [], examination: 'Thick paper.',
      take: { blockers: [
        { if: { 'press.open': false }, text: 'Check the rollers first.' },
        { if: { notKnown: 'press' }, text: 'Check the rollers first.' },
      ] },
    }],
    interactions: [{
      verb: 'pull', targetId: 'press', choiceText: 'Pull the handle', gmActionMeaning: 'Print a card.',
      blockers: [
        { if: { 'press.open': false }, text: 'Check the rollers.', failureEvent: 'Click.' },
        { if: { notKnown: 'press' }, text: 'Check the rollers.', failureEvent: 'Click.' },
        { if: [{ item: 'card', inside: 'press' }], text: 'Remove the sample card.' },
        { if: { 'press.printCount': { gte: 'threshold' } }, text: 'The card is already printed.' },
      ],
      effect: { type: 'increment', property: 'printCount' },
      onSuccess: [{ if: { 'press.printCount': { crosses: 'threshold' } }, text: 'Printed.' }, { text: 'Only ink remains.' }],
    }, {
      verb: 'listen', targetId: 'press', choiceText: 'Listen', gmActionMeaning: 'Listen to the press.',
      effect: { type: 'discover', text: 'A hiss.', gmNarrationGuidance: 'Softly.' },
    }],
  };
}

test('only public location details can be linked to a fixed local object', () => {
  const a = workshop();
  const [shop, street] = a.locations;
  for (const about of ['card', 'missing']) {
    shop.details = [{ about, text: 'A mark.' }];
    assert.throws(() => initialState(a), /shop.details\[0\].about/);
  }
  shop.details = [];
  street.details = [{ about: 'press', text: 'Wrong room.' }];
  assert.throws(() => initialState(a), /street.details\[0\].about/);
  street.details = [];
  a.objects[0].status = [Object.assign({ text: 'Private.' }, { about: 'press' })];
  assert.throws(() => initialState(a), /press.status\[0\].about/);
});

test('examination includes all matching fixture details in order and none in the dark', () => {
  const a = workshop();
  const shop = a.locations[0];
  shop.details = [
    { text: 'Dust hangs in the air.' },
    { about: 'press', text: 'Blue paint.' },
    { about: 'press', if: [{ 'press.open': true }], text: 'Brass catches the light.' },
  ];
  a.objects[0].touch = 'Cold iron.';
  const inspect = () => resolveProposal(a, initialState(a), action('examine', 'press'));
  const read = inspect();
  assert.match(read.reply, /Blue paint.*Brass catches the light/);
  assert.doesNotMatch(read.reply, /Dust/);
  assert.equal(read.literal, 'PULL');
  assert.deepEqual(read.state.clues, ['press']);
  shop.dark = 'Darkness.';
  assert.equal(inspect().reply, 'Cold iron.');
  assert.doesNotMatch(briefing(a, initialState(a)).scene.description, /Blue paint|Brass/);
});

test('pickup, passage and interaction use the first matching blocker', () => {
  const a = workshop();
  const start = initialState(a);
  const pull = action('pull', 'press');
  const take = action('take', 'card');
  const exit = action('move', 'out');
  const blocked = resolveProposal(a, start, pull);
  assert.deepEqual(blocked.observations, ['Click.', 'Check the rollers.']);
  assert.deepEqual(blocked.event, { count: 0, description: 'Click.' });
  assert.equal(resolveProposal(a, start, take).reply, 'Check the rollers first.');

  const read = resolveProposal(a, start, action('examine', 'press'));
  assert.equal(read.literal, 'PULL');
  assert.equal(read.discovery?.observation, 'A worn handle.');
  const second = resolveProposal(a, read.state, pull);
  assert.equal(second.reply, 'Remove the sample card.');
  assert.equal(second.event, undefined);
  const ready = resolveProposal(a, read.state, take).state;
  const view = briefing(a, ready);
  const pullAction = view.actions.find(({ verb }) => verb === 'pull')!;
  assert.equal(pullAction.label, 'Pull the handle');
  assert.equal(pullAction.meaning, 'Print a card.');
  assert.equal(pullAction.available, true);
  assert.equal(view.routes[0].blocked, 'Print the card first.');
  assert.equal(resolveProposal(a, ready, exit).outcome, 'blocked');
  const printed = resolveProposal(a, ready, pull);
  assert.deepEqual(printed.observations, ['Printed.']);
  assert.deepEqual(printed.event, { count: 1 });
  assert.equal(resolveProposal(a, printed.state, exit).state.location, 'street');
  assert.equal(resolveProposal(a, printed.state, pull).outcome, 'blocked');
});

test('a blocker list of checks matches only when every check holds', () => {
  const a = workshop();
  a.interactions[0].blockers = [
    { if: [{ notCarrying: 'card' }, { notKnown: 'press' }], text: 'Check the press and bring the card.' },
    { if: { item: 'card', inside: 'press' }, text: 'Remove the sample card.' },
  ];
  const start = initialState(a);
  const pull = action('pull', 'press');
  assert.equal(resolveProposal(a, start, pull).reply, 'Check the press and bring the card.');
  const read = resolveProposal(a, start, action('examine', 'press'));
  assert.equal(resolveProposal(a, read.state, pull).reply, 'Remove the sample card.');
});

test('increment keeps counting without repeating the crossing observation', () => {
  const a = workshop();
  const pull = a.interactions[0];
  delete pull.blockers;
  assert.ok(pull.effect?.type === 'increment');
  const once = resolveProposal(a, initialState(a), action('pull', 'press'));
  const more = resolveProposal(a, once.state, action('pull', 'press', { parameters: { count: 2 } }));
  assert.deepEqual(once.observations, ['Printed.']);
  assert.equal(more.state.properties['press.printCount'], 3);
  assert.deepEqual(more.observations, ['Only ink remains.']);
  assert.deepEqual(more.event, { count: 2 });
});

test('field order is irrelevant but the first matching result wins', () => {
  const story = workshop();
  const press = story.interactions[0];
  delete press.blockers;
  const print = () => resolveProposal(story, initialState(story), action('pull', 'press'));
  const crossing = { if: { 'press.printCount': { crosses: 'threshold' } }, text: 'Fresh ink.' } as const;
  const complete = { if: { 'press.printCount': { gte: 'threshold' } }, text: 'Ink already dry.' } as const;
  const fallback = { text: 'Still working.' };
  press.onSuccess = [crossing, complete, fallback];
  const first = print();
  assert.deepEqual(first.observations, ['Fresh ink.']);
  press.onSuccess = [{ text: crossing.text, if: crossing.if }, complete, fallback];
  assert.deepEqual(print(), first);
  press.onSuccess = [complete, crossing, fallback];
  assert.deepEqual(print().observations, ['Ink already dry.']);
});

test('discoveries retain public wording and journal order across repeats', () => {
  for (const exact of [true, false]) {
    const a = workshop();
    if (exact) a.interactions[1].effect = { type: 'discover', text: 'A hiss.', verbatim: true };
    const read = resolveProposal(a, initialState(a), action('examine', 'press'));
    const listen = action('listen', 'press');
    const sound = resolveProposal(a, read.state, listen);
    assert.equal(sound.reply, 'A hiss.');
    assert.equal(sound.literal, exact ? 'A hiss.' : undefined);
    assert.deepEqual(sound.discovery, exact ? undefined : { observation: 'A hiss.', guidance: 'Softly.' });
    const again = resolveProposal(a, sound.state, listen);
    assert.deepEqual(briefing(a, again.state).knownClues, ['A worn handle.', 'PULL', 'A hiss.']);
  }
});

test('success definitions reject legacy wording, invalid defaults and misplaced completion checks', () => {
  const fallback = { text: 'The press settles.' };
  const cases: [unknown, RegExp][] = [
    [undefined, /interactions\.pull\.onSuccess:/],
    [' ', /interactions\.pull\.onSuccess:/],
    [[], /interactions\.pull\.onSuccess:/],
    [[{ if: { 'press.printCount': { gte: 'threshold' } }, text: 'Printed.' }], /interactions\.pull\.onSuccess/],
    [[fallback, { if: { 'press.printCount': { gte: 'threshold' } }, text: 'Printed.' }], /interactions\.pull\.onSuccess/],
    [[{ if: [], text: 'Empty test.' }, fallback], /interactions\.pull\.onSuccess\[0\]\.if:/],
    [[{ if: { 'press.otherCount': { crosses: 1 } }, text: 'Other count finished.' }, fallback],
      /interactions\.pull\.onSuccess\[0\]\.if/],
    [[{ text: 'Bad entry.', effect: { type: 'increment' } }], /interactions\.pull\.onSuccess\[0\]\.effect:/],
  ];
  for (const [onSuccess, path] of cases) {
    const a = workshop();
    Object.assign(a.interactions[0], { onSuccess });
    assert.throws(() => initialState(a), path);
  }

  const misplaced = workshop();
  misplaced.locations[0].details = [{ if: { 'press.printCount': { crosses: 'threshold' } }, text: 'New ink.' }];
  assert.throws(() => initialState(misplaced), /locations\.shop\.details\[0\]\.if/);
  const wrongEffect = workshop();
  wrongEffect.interactions.push({
    verb: 'shut', targetId: 'press', choiceText: 'Shut press', gmActionMeaning: 'Close the press.',
    effect: { type: 'set', property: 'open', value: false },
    onSuccess: [{ if: { 'press.printCount': { crosses: 'threshold' } }, text: 'Finished.' }, fallback],
  });
  assert.throws(() => initialState(wrongEffect), /interactions\.shut\.onSuccess\[0\]\.if/);
  const discovery = workshop();
  Object.assign(discovery.interactions[1], { onSuccess: 'Extra noise.' });
  assert.throws(() => initialState(discovery), /interactions\.listen\.onSuccess:/);
  const legacy = workshop();
  Object.assign(legacy.interactions[0].effect!, { success: 'Printed.' });
  assert.throws(() => initialState(legacy), /interactions\.pull\.effect\.success:/);
});

test('obsolete or misplaced fields fail even alongside valid replacements', () => {
  const old: [string, (a: Adventure) => object, string[]][] = [
    ['locations.shop', a => a.locations[0], ['approach', 'departed']],
    ['objects.press', a => a.objects[0], ['light', 'inventory']],
    ['interactions.pull', a => a.interactions[0], ['label', 'meaning', 'remote']],
    ['locations.shop.routes.out.blockers[0]', a => a.locations[0].routes[0].blockers![0], ['failureEvent']],
    ['objects.card.take.blockers[0]', a => a.objects[1].take!.blockers![0], ['failureEvent']],
    ['interactions.pull.blockers[0]', a => a.interactions[0].blockers![0], ['event']],
    ['interactions.pull.blockers[2].if[0]', a => conditionList(a.interactions[0].blockers![2].if)[0], ['container']],
    ['interactions.pull.effect', a => a.interactions[0].effect!, ['event', 'repeat', 'after']],
    ['interactions.listen.effect', a => a.interactions[1].effect!, ['observation', 'literal']],
  ];
  for (const [path, select, keys] of old) {
    for (const key of keys) {
      const a = workshop();
      Object.assign(select(a), { [key]: 'old' });
      assert.throws(() => initialState(a), { message: 'Invalid adventure at ' + path + '.' + key + ': unknown field.' });
    }
  }
});

test('format 8 rejects retired reach and refusal fields at their authored paths', () => {
  const old: [string, (a: Adventure) => void][] = [
    ['locations.shop.routes.out.requires', a => Object.assign(a.locations[0].routes[0], { requires: [] })],
    ['interactions.pull.requires', a => Object.assign(a.interactions[0], { requires: [] })],
    ['interactions.pull.outOfReach', a => Object.assign(a.interactions[0], { outOfReach: 'Go to the shop.' })],
    ['interactions.pull.blockers[0].otherwise', a => Object.assign(a.interactions[0].blockers![0], { otherwise: 'It stops.' })],
    ['objects.card.take', a => Object.assign(a.objects[1], { take: [] })],
    ['interactions.pull.blockers[0].if.near', a => Object.assign(a.interactions[0].blockers![0], { if: { near: 'press' } })],
    ['interactions.pull.blockers[0].if.notNear', a => Object.assign(a.interactions[0].blockers![0], { if: { notNear: 'press' } })],
  ];
  for (const [path, edit] of old) {
    const a = workshop();
    edit(a);
    assert.throws(() => initialState(a), (error: Error) => error.message.startsWith(`Invalid adventure at ${path}:`));
  }
});

test('malformed lists and discoveries identify their declaration and index', () => {
  const a = workshop();
  const previous = workshop();
  Object.assign(previous, { formatVersion: 4 });
  assert.throws(() => initialState(previous), /formatVersion: expected format 21/);
  for (const [path, rule] of [
    ['locations.shop.routes.out.blockers[0]', a.locations[0].routes[0].blockers![0]],
    ['objects.card.take.blockers[0]', a.objects[1].take!.blockers![0]],
    ['interactions.pull.blockers[0]', a.interactions[0].blockers![0]],
  ] as const) {
    const original = rule.if;
    const [first] = conditionList(original);
    for (const invalid of [null, 'missing', [first, { notCarrying: 'missing' }]]) {
      Object.assign(rule, { if: invalid });
      const suffix = Array.isArray(invalid) ? '.if[1].notCarrying:' : '.if:';
      assert.throws(() => initialState(a), (e: Error) => e.message.includes(path + suffix));
    }
    rule.if = original;
  }
  const singleton = workshop();
  Object.assign(singleton.objects[0], { discovery: { text: 'old' } });
  assert.throws(() => initialState(singleton), /objects.press.discovery: expected a list/);
  const repeat = workshop();
  Object.assign(repeat.interactions[0].effect!, { onRepeat: '' });
  assert.throws(() => initialState(repeat), /interactions\.pull\.effect\.onRepeat:/);
  Object.assign(a.interactions[1].effect!, { verbatim: 'true' });
  assert.throws(() => initialState(a), /interactions.listen.effect.verbatim: expected true or false/);
  Object.assign(a.interactions[1].effect!, { verbatim: true });
  assert.throws(() => initialState(a), /interactions.listen.effect.gmNarrationGuidance: only paraphrasable/);
});
