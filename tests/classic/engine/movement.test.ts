import assert from 'node:assert/strict';
import test from 'node:test';
import { briefing, initialState, play, resolveProposal, scene, type Adventure, type Evidence } from '../../../engine/classic/index.ts';
import { action, operations } from './operations.ts';

const route = (id: string, to: string) => ({ id, to, aliases: [id], label: id });
const send = action('send', 'panel');
const ride = action('ride', 'panel', { parameters: { item: 'pass' } });
const take = action('take', 'pass');
const climb = action('move', 'up');

function yard(): Adventure {
  return {
    formatVersion: 27, contentVersion: 1, id: 'yard', title: 'Night Shift', mode: 'Classic',
    premise: 'Start the crane.', gmVoice: 'Brisk.', startingLocation: 'yard',
    objectives: [{ id: 'start', text: 'Start the crane.' }],
    player: {
      properties: { power: 9, awake: false },
      onTurnStepEnd: [{ effect: { type: 'decrement', property: 'power' } }],
      onPropertyChange: [{ if: { 'player.power': { becomes: 4 } }, text: 'Four bars left.' }],
    },
    locations: [
      { id: 'yard', name: 'Yard', description: 'A loading yard.', routes: [route('up', 'cab')] },
      { id: 'bay', name: 'Bay', description: 'Rails gleam.', routes: [route('out', 'yard'), route('in', 'cab')],
        onEnter: [
          { if: { at: 'bay' }, effect: { type: 'set', property: 'player.power', value: 5 }, text: 'Power drops.' },
          { effect: { type: 'set', property: 'player.power', value: 0 }, text: 'Power fails.' },
        ] },
      { id: 'cab', parentLocation: 'bay', name: 'Cab', description: 'A swivel seat.', routes: [route('down', 'bay')],
        onEnter: [{ if: { 'player.power': 5 }, effect: { type: 'set', property: 'player.awake', value: true },
          text: 'A buzzer wakes you.', interrupt: true }] },
    ],
    objects: [
      { id: 'panel', name: 'Panel', aliases: [], startingLocation: 'yard', examination: 'Two buttons.',
        properties: { strikes: { initial: 0, max: 2 }, locked: false } },
      { id: 'crane', name: 'Crane', aliases: [], startingLocation: 'yard', examination: 'A steel hook.' },
      { id: 'pass', name: 'Pass', aliases: [], portable: true, startingLocation: 'yard', examination: 'One ride.' },
    ],
    interactions: [
      { verb: 'send', targetId: 'panel', gmActionMeaning: 'Send the crane.',
        effect: { type: 'moveObject', objectId: 'crane', to: { location: 'bay' } }, onSuccess: 'The crane rolls away.' },
      { verb: 'ride', targetId: 'panel', gmActionMeaning: 'Spend a pass to ride.',
        parameters: { item: { type: 'object', required: true } },
        blockers: [
          { if: { 'parameters.item': { '!=': 'pass' } }, text: 'Wrong pass.' },
          { if: { notCarrying: 'pass' }, text: 'No pass.' },
        ],
        effects: [{ type: 'movePlayer', to: 'bay' }, { type: 'moveObject', objectId: 'crane', to: { location: 'bay' } },
          { type: 'moveObject', objectId: 'parameters.item', to: { system: 'offstage' } }],
        onSuccess: [{ if: { 'player.power': 5 }, text: 'Ride complete.' }, { text: 'Other reading.' }] },
    ],
  };
}

test('the crane moves once and a paid ride commits all placements together without teaching a route', () => {
  const a = yard();
  const start = initialState(a);
  for (const incomplete of [action('send'), action('send', 'crane')])
    assert.deepEqual(resolveProposal(a, start, incomplete).state, start);
  assert.deepEqual(resolveProposal(a, start, ride).state, { ...start, properties: { ...start.properties, 'player.power': 8 } });
  const sent = resolveProposal(a, start, send).state;
  assert.equal(sent.properties['player.power'], 8);
  assert.ok(!briefing(a, sent).objects.some(o => o.id === 'crane'));
  const again = resolveProposal(a, sent, send);
  assert.deepEqual(again.state.properties, { ...sent.properties, 'player.power': 7 });
  assert.doesNotMatch(again.reply, /rolls away/);
  for (const before of [start, sent]) {
    const held = resolveProposal(a, before, take).state;
    const trip = resolveProposal(a, held, ride);
    assert.equal(trip.outcome, 'succeeded');
    assert.equal(trip.state.location, 'bay');
    assert.equal(trip.state.visits.bay, 1);
    assert.equal(trip.state.focus, null);
    assert.deepEqual(trip.state.paths, start.paths);
    assert.equal(trip.state.positions.pass.kind, 'offstage');
    assert.equal(trip.state.properties['player.power'], 5);
    assert.match(trip.reply, /Ride complete/);
    assert.match(trip.reply, /Rails gleam/);
    assert.doesNotMatch(trip.reply, /Four bars left/);
    assert.equal(trip.interrupted, false);
    assert.doesNotMatch(scene(a, trip.state).description, /floor/i);
    assert.match(resolveProposal(a, trip.state, action('examine', 'crane')).reply, /steel hook/);
    assert.equal(held.positions.pass.kind, 'held');
  }
});

test('travel enters parent then child after step costs and only interrupts for a real change', async () => {
  const a = yard();
  const first = await play(a, initialState(a), 'climb up and down', operations(climb, action('move', 'down')));
  assert.equal(first.state.location, 'cab');
  assert.equal(first.state.properties['player.power'], 5);
  assert.equal(first.state.paths?.yard.up, 'traveled');
  assert.match(first.reply, /Power drops/);
  assert.match(first.reply, /buzzer/);
  assert.doesNotMatch(first.reply, /Power fails/);
  const bay = resolveProposal(a, first.state, action('move', 'down')).state;
  assert.equal(bay.properties['player.power'], 4);
  const outside = resolveProposal(a, bay, action('move', 'out')).state;
  const again = resolveProposal(a, outside, climb);
  assert.equal(again.state.properties['player.power'], 5);
  assert.equal(again.interrupted, false);
  assert.doesNotMatch(again.reply, /buzzer/);
  a.startingLocation = 'cab';
  assert.equal(resolveProposal(a, initialState(a), action('look')).state.properties['player.power'], 8);
});

test('relocation spends a step, runs entry and hides the unlit destination', () => {
  const a = yard();
  a.locations[1].dark = 'Pitch black.';
  a.objects[1].startingLocation = 'bay';
  a.objects[1].properties = { lit: true };
  a.objects[1].givesLightIf = { 'crane.lit': true };
  a.locations[1].onEnter = [{ effect: { type: 'set', property: 'crane.lit', value: false }, text: 'Lights out.' }];
  a.interactions[0].effect = { type: 'movePlayer', to: 'bay' };
  const trip = resolveProposal(a, initialState(a), send);
  assert.equal(trip.state.properties['player.power'], 8);
  assert.equal(trip.interrupted, true);
  assert.match(trip.reply, /Pitch black/);
  assert.doesNotMatch(trip.reply, /Rails gleam/);
  assert.deepEqual(briefing(a, trip.state).routes, []);
});

const strike = { if: { at: 'yard' }, text: 'A strike.', effect: { type: 'increment' as const, property: 'panel.strikes', amount: 1 } };

test('internal reads are free, look and a local refusal each spend one step', async () => {
  const a = yard();
  const rules = [strike, { ...strike, if: { 'panel.locked': false }, text: 'Another strike.' }];
  a.objects[2].take = { blockers: rules };
  a.locations[0].routes[0].blockers = rules;
  a.interactions[0].blockers = rules;
  a.endings = [
    { after: 'send', outcome: 'win', text: 'Crane sent.' },
    { if: { 'panel.strikes': 2 }, outcome: 'lose', text: 'Shift over.' },
  ];
  const start = initialState(a);
  const copy = structuredClone(start);
  const view = briefing(a, start);
  assert.equal(view.actions[0].available, false);
  assert.equal(view.routes[0].blocked, strike.text);
  assert.doesNotMatch(JSON.stringify(view), /strikes|Another strike/);
  const inspect = await play(a, start, 'check panel', operations({ kind: 'inspect', subject: 'scene' }, action('look')));
  assert.deepEqual(inspect.state, { ...copy, properties: { ...copy.properties, 'player.power': 8 } });
  for (const attempt of [climb, send, take]) {
    const first = await play(a, start, 'try twice', operations(attempt, attempt));
    assert.equal(first.event?.outcome, 'blocked');
    assert.equal(first.state.properties['panel.strikes'], 1);
    assert.equal(first.state.properties['player.power'], 8);
    assert.equal(first.state.location, 'yard');
    assert.deepEqual(first.state.positions, copy.positions);
    assert.match(first.reply, /A strike/);
    assert.doesNotMatch(first.reply, /Another strike|rolls away|Crane sent|Power drops/);
    assert.equal(resolveProposal(a, first.state, attempt).state.lost, true);
  }
  assert.deepEqual(start, copy);
});

test('an implicit transfer cannot pay a pickup penalty and a held pass cannot incur it again', () => {
  const a = yard();
  delete a.player!.onTurnStepEnd;
  a.interactions.push({ verb: 'toss', targetId: 'panel', gmActionMeaning: 'Toss a pass.',
    parameters: { item: { type: 'object', required: true } },
    blockers: [{ if: { 'parameters.item': { '!=': 'pass' } }, text: 'Wrong item.' }],
    effect: { type: 'moveObject', objectId: 'parameters.item', from: { system: 'reachable' }, to: { system: 'offstage' } }, onSuccess: 'Gone.' });
  a.objects[2].take = { blockers: [strike] };
  const start = initialState(a);
  assert.doesNotMatch(JSON.stringify(briefing(a, start).actions), /inferFromInventory|"from":|"system":"reachable"/);
  const transfer = resolveProposal(a, start, action('toss', 'panel', { parameters: { item: 'pass' } }));
  assert.equal(transfer.outcome, 'blocked');
  assert.deepEqual(transfer.state, start);
  const held = { ...start, positions: { ...start.positions, pass: { kind: 'held' as const } } };
  assert.deepEqual(resolveProposal(a, held, take).state, held);
});

test('a mixed alternative counts only necessary guesses and respects the rest of the AND list', () => {
  const a = yard();
  const dispatch = a.interactions[0];
  dispatch.parameters = { code: { type: 'string', required: true, source: 'player', match: 'exact' } };
  dispatch.blockers = [{ ...strike, if: [{ 'panel.strikes': { '<': 2 } },
    { anyOf: [{ 'parameters.code': { '!=': 'NINE' } }, { 'panel.locked': true }] }] }];
  a.objectives[0].gmSolution = ['Use the code NINE on the dispatch panel.'];
  const start = initialState(a);
  const guess = (code: string) => action('send', 'panel', { parameters: { code } });
  assert.equal(briefing(a, start).actions[0].available, true);
  assert.doesNotMatch(JSON.stringify(briefing(a, start)), /NINE|strike|locked/i);
  assert.deepEqual(resolveProposal(a, start, send).state, start);
  assert.deepEqual(resolveProposal(a, start, guess('TEN'), 'look').state, start);
  assert.equal(resolveProposal(a, start, guess('NINE'), 'NINE').outcome, 'succeeded');
  const first = resolveProposal(a, start, guess('TEN'), 'TEN').state;
  assert.equal(first.attempts?.count, 1);
  assert.equal(first.properties['panel.strikes'], 1);
  assert.equal(first.properties['player.power'], 8);
  const second = resolveProposal(a, first, guess('TEN'), 'TEN').state;
  assert.equal(second.attempts?.count, 2);
  assert.equal(resolveProposal(a, second, guess('TEN'), 'TEN').outcome, 'succeeded');
  const locked = { ...start, properties: { ...start.properties, 'panel.locked': true } };
  for (const code of ['NINE', 'TEN']) {
    const result = resolveProposal(a, locked, guess(code), code);
    assert.equal(result.state.properties['panel.strikes'], 1);
    assert.equal(result.state.attempts, undefined);
  }
});

test('movement, consequences and alternatives reject unsafe drafts at load time', () => {
  const invalid: [(a: Adventure) => void, RegExp][] = [
    [a => Object.assign(a.interactions[0].effect!, { objectId: 'pass', from: { system: 'reachable' } }), /explicit object parameter/],
    [a => Object.assign(a.interactions[0].effect!, { objectId: 'player' }), /effect/],
    [a => Object.assign(a.interactions[0].effect!, { to: 'cab' }), /effect/],
    [a => a.interactions[0].effect = { type: 'movePlayer', to: 'missing' }, /effect/],
    [a => a.interactions[1].effects!.push({ type: 'moveObject', objectId: 'crane', to: { location: 'yard' } }), /effects/],
    [a => a.interactions[1].effects!.push({ type: 'movePlayer', to: 'yard' }), /effects/],
    [a => a.interactions[0].blockers = [{ ...strike, if: { notReachable: 'panel' } }], /blockers/],
    [a => Object.assign(a.locations[1].onEnter![0], { effect: { type: 'movePlayer', to: 'yard' } }), /onEnter/],
    [a => Object.assign(a.locations[1].onEnter![0], { effect: { type: 'decrement', property: 'player.power' } }), /onEnter/],
    [a => Object.assign(a.locations[1].onEnter![0].effect, { property: 'power' }), /onEnter/],
    [a => Object.assign(a.locations[1].onEnter![0].effect, { value: true }), /onEnter/],
    [a => Object.assign(a.locations[1].onEnter![0], { interrupt: 'yes' }), /onEnter/],
    [a => a.objects[0].givesLightIf = { anyOf: [{ at: 'bay' }, { reachable: 'crane' }] }, /givesLightIf/],
    [a => a.player!.onPropertyChange![0].if = { anyOf: [{ 'player.power': { becomes: 2 } }, { at: 'yard' }] }, /onPropertyChange/],
    [a => a.locations[0].routes[0].visibleIf = { anyOf: [{ at: 'bay' }] }, /anyOf/],
    [a => a.locations[0].routes[0].visibleIf = { anyOf: [{ at: 'bay' }, { 'parameters.code': 'X' }] }, /anyOf/],
    [a => Object.assign(a.locations[1].onEnter![0], { if: { anyOf: [strike.if, { anyOf: [strike.if, strike.if] }] } }), /anyOf/],
  ];
  for (const [change, expected] of invalid) {
    const a = yard();
    change(a);
    assert.throws(() => initialState(a), expected);
  }
});

test('walking a loop shows the location without running entry rules again', async () => {
  const a = yard();
  a.locations[0].routes.push(route('loop', 'yard'));
  a.locations[0].onEnter = [{ text: 'Alarm.', effect: { type: 'set', property: 'player.awake', value: true } }];
  const turn = await play(a, initialState(a), 'circle back', operations(action('move', 'loop')));
  assert.match(turn.reply, /loading yard/);
  assert.equal(turn.state.properties['player.awake'], false);
  assert.equal(turn.state.visits.yard, 2);
});

test('a missing or ungrounded input never charges a failure event through an alternative', () => {
  const a = yard();
  const dispatch = a.interactions[0];
  dispatch.parameters = { code: { type: 'string', required: true, source: 'player', match: 'exact' } };
  dispatch.blockers = [{ if: { anyOf: [{ 'parameters.code': { '!=': 'NINE' } }, { at: 'yard' }] },
    text: 'No.', failureEvent: 'The motor whirs.' }];
  const start = initialState(a);
  for (const input of [send, action('send', 'panel', { parameters: { code: 'TEN' } })]) {
    const turn = resolveProposal(a, start, input, 'send it');
    assert.equal(turn.outcome, 'clarify');
    assert.deepEqual(turn.state, start);
  }
});

test('an alternative transition fires once and cannot disguise a competing writer', () => {
  const a = yard();
  const player = a.player!;
  player.properties!.warned = false;
  const effect = { type: 'set' as const, property: 'warned', value: true };
  player.onPropertyChange = [{
    if: { anyOf: [{ 'player.power': { becomes: 4 } }, { 'player.awake': { becomes: true } }] },
    text: 'Watch the rails.', effect,
  }];
  const turn = resolveProposal(a, initialState(a), climb);
  assert.deepEqual(turn.notices, ['Power drops.', 'Watch the rails.']);
  assert.equal(turn.state.properties['player.warned'], true);
  player.onPropertyChange.push({ if: { 'player.awake': { becomes: true } }, effect: { ...effect, value: false } });
  assert.throws(() => initialState(a), /onPropertyChange/);
});

test('a rule that can write a private count keeps it out of the action vocabulary', () => {
  const a = yard();
  a.interactions.push({ verb: 'tap', targetId: 'panel', gmActionMeaning: 'Tap the panel.',
    effect: { type: 'increment', property: 'strikes' }, onSuccess: 'A ping.' });
  a.locations[0].routes[0].blockers = [strike];
  const failed = resolveProposal(a, initialState(a), climb);
  assert.equal(failed.state.properties['panel.strikes'], 1);
  assert.equal(briefing(a, failed.state).actions.find(x => x.verb === 'tap')!.observedCount, undefined);
});

test('a property written by the location is never advertised as a count of the player’s actions', () => {
  const a = yard();
  a.interactions.push({ verb: 'tap', targetId: 'panel', gmActionMeaning: 'Tap the panel.',
    effect: { type: 'increment', property: 'strikes' }, onSuccess: 'A ping.' });
  a.locations[0].onTurnStepEnd = [{effect: {type: 'increment', property: 'panel.strikes', amount: 1}}];
  const s = resolveProposal(a, initialState(a), action('look')).state;
  assert.equal(s.properties['panel.strikes'], 1);
  assert.equal(briefing(a, s).actions.find(x => x.verb === 'tap')!.observedCount, undefined);
});

test('the step-end batch sees post-action guards and cannot see sibling writes', () => {
  const a = yard();
  a.locations[0].onTurnStepEnd = [
    { if: { 'player.power': 9 }, effect: { type: 'set', property: 'player.awake', value: true },
      text: 'You stir.', gmNarrationGuidance: 'Only briefly.', interrupt: true },
    { effect: { type: 'set', property: 'player.power', value: 3 } },
  ];
  assert.throws(() => initialState(a), /duplicate step writer/);
  a.locations[0].onTurnStepEnd.pop();
  a.player!.onTurnStepEnd![0].if = { 'player.awake': false };
  const first = resolveProposal(a, initialState(a), action('wait'));
  assert.equal(first.state.properties['player.power'], 8);
  assert.equal(first.state.properties['player.awake'], true);
  assert.equal(first.interrupted, true);
  assert.ok(first.guidance.includes('Only briefly.'));
  const second = resolveProposal(a, first.state, action('wait'));
  assert.equal(second.state.properties['player.power'], 8);
  assert.doesNotMatch(second.reply, /stir/);
});

test('action travel wins, refusal falls, loops suppress a move, unchanged property consumes a match', () => {
  const a = yard();
  a.locations.push({ id: 'pit', name: 'Pit', description: 'Below.', routes: [] });
  const yardRoom = a.locations[0];
  yardRoom.routes.push(route('loop', 'yard'));
  yardRoom.onTurnStepEnd = [
    { effect: { type: 'movePlayer', to: 'pit' }, text: 'Falling!', interrupt: true, gmNarrationGuidance: 'Dramatic.' },
    { effect: { type: 'set', property: 'player.awake', value: true } },
  ];
  const start = initialState(a);
  const blocked = resolveProposal(a, start, ride);
  assert.equal(blocked.outcome, 'blocked');
  assert.equal(blocked.state.location, 'pit');
  assert.match(blocked.reply, /Falling!/);
  const held = { ...start, positions: { ...start.positions, pass: { kind: 'held' as const } } };
  for (const [step, where] of [[ride, 'bay'], [action('move','loop'), 'yard']] as const) {
    const trip = resolveProposal(a, held, step);
    assert.equal(trip.state.location, where);
    assert.equal(trip.state.properties['player.awake'], false);
    assert.equal(trip.interrupted, false);
    assert.doesNotMatch(trip.reply, /Falling/);
    assert.ok(!trip.guidance.includes('Dramatic.'));
  }
  a.interactions[1].effects![0] = { type: 'movePlayer', to: 'yard' };
  assert.equal(resolveProposal(a, held, ride).state.location, 'pit');
  yardRoom.onTurnStepEnd.unshift({ effect: { type: 'set', property: 'player.awake', value: false }, text: 'No change.', interrupt: true });
  const same = resolveProposal(a, initialState(a), action('wait'));
  assert.equal(same.state.location, 'yard');
  assert.equal(same.interrupted, false);
  assert.doesNotMatch(same.reply, /No change/);
});

test('entry text precedes the ending even when an entry warning interrupts the order', async () => {
  const a = yard();
  a.endings = [{if:{at:'cab'}, outcome:'win', text:'You made it.'}];
  const result = await play(a, initialState(a), 'up', operations());
  assert.equal(result.state.won, true);
  assert.match(result.reply, /Power drops.*buzzer.*You made it\.$/);
});

type GroupEffect = NonNullable<Adventure['interactions'][number]['effects']>[number];
const panel = action('operate', 'panel');

function operate(a: Adventure, change: GroupEffect, list: boolean) {
  const interaction = {
    verb: 'operate', targetId: 'panel', gmActionMeaning: 'Operate the panel.',
    ...(list ? { effects: [change] } : { effect: change }),
    onSuccess: 'The panel responds.',
  } satisfies Adventure['interactions'][number];
  a.interactions.push(interaction);
  return a.interactions.at(-1)!;
}

test('a single ineffective relocation spends one step and stops before pickup in either form', async () => {
  for (const list of [false, true]) {
    const a = yard();
    operate(a, { type: 'movePlayer', to: 'yard' }, list);
    a.endings = [{ outcome: 'win', after: 'operate', text: 'The panel ends the shift.' }];
    const start = initialState(a);
    const rulings: Evidence[] = [];
    const result = await play(a, start, 'Operate the panel, then take the pass.', {
      async converse(_input, perform) {
        const ruling = perform(panel);
        rulings.push(ruling);
        if (!ruling.stop) perform(take);
        return '';
      },
    });
    assert.equal(briefing(a, start).actions.find(({ verb }) => verb === 'operate')?.available, false);
    const [ruling] = rulings;
    assert.equal(ruling?.stop, 'blocked');
    assert.equal(ruling?.result?.outcome, 'blocked');
    assert.deepEqual(ruling?.result?.observations, ['You are already there.']);
    assert.equal(result.event?.meaningful, true);
    assert.equal(result.reply, 'You are already there.');
    assert.equal(result.state.properties['player.power'], 8);
    assert.deepEqual(result.state.positions, start.positions);
    assert.deepEqual(result.state.visits, start.visits);
    assert.equal(result.state.won, false);
  }
});

test('a consequential refusal still needs an effective relocation in either form', () => {
  for (const list of [false, true]) {
    for (const to of ['yard', 'bay']) {
      const a = yard();
      const interaction = operate(a, { type: 'movePlayer', to }, list);
      interaction.blockers = [{
        if: { 'panel.locked': false }, text: 'The switch jars the panel.',
        effect: { type: 'increment', property: 'panel.strikes', amount: 1 },
        failureEvent: 'A strike rings out.',
      }];
      const result = resolveProposal(a, initialState(a), panel);
      assert.equal(result.outcome, 'blocked');
      assert.equal(result.state.location, 'yard');
      assert.equal(result.state.properties['player.power'], 8);
      assert.equal(result.state.properties['panel.strikes'], to === 'yard' ? 0 : 1);
      assert.equal(result.event?.count, to === 'yard' ? undefined : 0);
      assert.equal(result.reply.includes('A strike rings out.'), to === 'bay');
    }
  }
});

test('an ineffective relocation in either form leaves automatic travel eligible', () => {
  for (const list of [false, true]) {
    const a = yard();
    operate(a, { type: 'movePlayer', to: 'yard' }, list);
    a.locations[0].onTurnStepEnd = [{ effect: { type: 'movePlayer', to: 'bay' }, text: 'The trolley rolls.' }];
    const result = resolveProposal(a, initialState(a), panel);
    assert.equal(result.outcome, 'blocked');
    assert.equal(result.state.location, 'bay');
    assert.match(result.reply, /already there.*trolley rolls/is);
    assert.equal(result.state.visits.bay, 1);
  }
});

test('equivalent singleton object moves, sets and fixed adjustments use the same ruling', () => {
  const cases: [GroupEffect, RegExp][] = [
    [{ type: 'moveObject', objectId: 'crane', to: { location: 'yard' } }, /already there/],
    [{ type: 'moveObject', objectId: 'crane', to: { location: 'bay' } }, /panel responds/],
    [{ type: 'moveObject', objectId: 'pass', from: { location: 'yard' }, to: { location: 'yard' } }, /already there/],
    [{ type: 'set', property: 'locked', value: false }, /panel is unlocked/],
    [{ type: 'set', property: 'locked', value: true }, /panel responds/],
    [{ type: 'increment', property: 'strikes', amount: 1 }, /panel responds/],
    [{ type: 'decrement', property: 'strikes', amount: 1 }, /already at its limit/],
  ];
  for (const [change, reply] of cases) {
    const [single, listed] = [false, true].map(list => {
      const a = yard();
      delete a.player!.onTurnStepEnd;
      a.objects[0].status = [{ text: 'The panel is unlocked.' }];
      operate(a, change, list);
      const state = initialState(a);
      const available = briefing(a, state).actions.find(({ verb }) => verb === 'operate')?.available;
      return { available, result: resolveProposal(a, state, panel) };
    });
    assert.match(single.result.reply, reply);
    assert.deepEqual(listed, single, JSON.stringify(change));
  }
});

test('a real move or another effective change can complete an after ending', () => {
  for (const [list, to, setLock] of [[false, 'bay', false], [true, 'bay', false], [true, 'yard', true]] as const) {
    const a = yard();
    const interaction = operate(a, { type: 'movePlayer', to }, list);
    if (setLock) interaction.effects!.push({ type: 'set', property: 'locked', value: true });
    a.endings = [{ outcome: 'win', after: 'operate', text: 'The shift ends.' }];
    const result = resolveProposal(a, initialState(a), panel);
    assert.equal(result.outcome, 'succeeded');
    assert.equal(result.state.location, to);
    assert.equal(result.state.properties['panel.locked'], setLock);
    assert.equal(result.state.won, true);
    assert.match(result.reply, /The shift ends\.$/);
  }
});
