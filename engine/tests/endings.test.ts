import assert from 'node:assert/strict';
import test from 'node:test';
import kite from '../../authoring/templates/starter.json' with { type: 'json' };
import tram from '../../adventures/test/the-last-tram/adventure.json' with { type: 'json' };
import { briefing, initialState, play, resolveProposal, type Adventure } from '../index.ts';
import { action, operations } from './operations.ts';

const draft = () => structuredClone(kite) as Adventure;
const open = action('open', 'gate');
const take = action('take', 'kite');
const south = action('move', 'south');

test('the garden can be reached first and a later pickup wins, even after a narration failure', async () => {
  const a = draft();
  a.objects[0].startingLocation = 'garden';
  const start = initialState(a);
  const receipts = [];
  const result = await play(a, start, 'Open, go south and take it', {
    async converse(_, perform) {
      receipts.push(perform(open), perform(south), perform(take));
      throw new Error('reply lost');
    },
  });
  assert.equal(result.state.won, true);
  assert.deepEqual(receipts.map(r => r.stop), [undefined, undefined, 'finished']);
  assert.match(result.reply, /You take the kite.*small hand/);
  assert.equal(start.won, false);
  assert.equal(result.state.positions.kite.kind, 'held');
});

test('a property can win anywhere, with one score and no private alternatives in the briefing', async () => {
  for (const place of ['dunes', 'garden']) {
    const a = draft();
    a.objects.push({ id: 'troll', name: 'Troll', startingLocation: place, properties: { dead: false },
      aliases: [], examination: 'A very large troll.' });
    a.interactions.push({ verb: 'defeat', targetId: 'troll', choiceText: 'defeat the troll',
      actionDescription: 'Challenge the troll.', onSuccess: 'The troll falls.', effect: { type: 'set', property: 'dead', value: true } });
    a.endings = [
      { outcome: 'win', if: [{ 'troll.dead': true }, { notAt: 'garden' }], text: 'The coast is safe.', points: 5 },
      { outcome: 'win', if: { 'troll.dead': true }, text: 'The garden is safe.', points: 2 },
    ];
    const state = initialState(a);
    assert.doesNotMatch(JSON.stringify(briefing(a, state)), /coast is safe|garden is safe|troll.dead/);
    const steps = place === 'garden' ? [open, south] : [];
    const result = await play(a, state, 'Confront the troll', operations(...steps, action('defeat', 'troll'), action('wait')));
    assert.equal(result.state.score, place === 'garden' ? 2 : 5);
    assert.equal(result.state.won, true);
    assert.match(result.reply, /The troll falls. The (coast|garden) is safe/);
    assert.doesNotMatch(result.reply, /moment passes/);
  }
});

test('after is scoped to this success, checks the resulting world and never runs on a blocked board', () => {
  const a = draft();
  a.endings = [{ outcome: 'win', after: 'open', if: { carrying: 'kite' }, text: 'Ready.' }];
  const step = (s: ReturnType<typeof initialState>, request: typeof open) => resolveProposal(a, s, request).state;
  const start = initialState(a);
  const opened = step(start, open);
  const held = step(opened, take);
  assert.equal(held.won, false);
  assert.equal(step(held, open).won, false);
  assert.equal(step(step(start, take), open).won, true);
  a.endings![0].if = { 'gate.open': true };
  assert.equal(step(initialState(a), open).won, true);
  const t = tram as Adventure;
  const blocked = resolveProposal(t, initialState(t), action('board', 'tram'));
  assert.equal(blocked.outcome, 'blocked');
  assert.equal(blocked.state.won, false);
});

test('learning a fact and completing a free discover both end play on the observed step', async () => {
  for (const interaction of [false, true]) {
    const a = draft();
    a.objects[1].discovery = [{ text: 'Blue ink.' }];
    a.interactions.push({ verb: 'read', targetId: 'gate', actionDescription: 'Read the note.', choiceText: 'read',
      cost: 0, effect: { type: 'discover', text: 'Blue ink.' } });
    const trigger = interaction ? { after: 'read' } : { if: { known: 'gate' } };
    a.endings = [{ outcome: 'win', ...trigger, text: 'Case closed.' }];
    const result = await play(a, initialState(a), 'Read the gate', operations(
      action('look'), action(interaction ? 'read' : 'examine', 'gate'), take));
    assert.equal(result.state.won, true);
    assert.equal(result.state.positions.kite.kind, 'initial');
    assert.equal(result.event?.meaningful, true);
    assert.ok(result.event?.changed.includes('Case closed.'));
    assert.match(result.reply, /Blue ink.*Case closed/);
    const frozen = resolveProposal(a, result.state, { kind: 'hint' });
    assert.deepEqual(frozen.state, result.state);
    assert.equal(frozen.outcome, 'blocked');
  }
});

test('a blocked action can spend the last tick without satisfying its own after rule', async () => {
  const a = draft();
  a.objects.push({ id: 'clock', name: 'Clock', aliases: [], startingLocation: 'dunes', examination: 'Tick.',
    properties: { on: true, time: { initial: 1, max: 1, label: 'time' } },
    onStep: [{ locations: ['dunes'], effect: { type: 'decrement', property: 'time' } }],
    onChange: [{ if: { 'clock.time': { becomes: 0 } }, text: 'Time up.', effect: { type: 'set', property: 'on', value: false } }],
  });
  const gate = a.interactions[0];
  gate.cost = 1;
  gate.blockers = [{ if: { notCarrying: 'kite' }, text: 'No kite.', failureEvent: 'Click.' }];
  a.endings = [
    { after: 'open', outcome: 'win', text: 'Free.' },
    { if: { 'clock.on': false }, outcome: 'lose', text: 'Too late.' },
  ];
  const result = await play(a, initialState(a), 'Look and try', operations(action('look'), open, take));
  assert.equal(result.state.won, false);
  assert.equal(result.state.lost, true);
  assert.equal(result.state.properties['clock.time'], 0);
  assert.ok(result.event?.changed.includes('Too late.'));
  assert.match(result.reply, /No kite.*Too late/);
});

test('bad triggers, impossible scores and shadowed action endings have precise diagnostics', () => {
  const base = { outcome: 'win', text: 'Done.' };
  for (const [fields, path] of [
    [{}, ''], [{ if: [] }, '.if'], [{ after: 'take' }, '.after'], [{ after: 'encounter:caught' }, '.after'],
    [{ if: { notAt: 'missing' } }, '.if.notAt'], [{ if: { at: 'gate' } }, '.if.at'],
    [{ after: 'open', points: 0 }, '.points'], [{ after: 'open', outcome: 'lose', points: 1 }, '.points'],
    [{ after: 'open', outcome: 'maybe' }, '.outcome'], [{ if: { at: 'garden' }, text: '' }, '.text'],
  ] as const) {
    const a = Object.assign(draft(), { endings: [{ ...base, ...fields }] });
    assert.throws(() => initialState(a), (e: Error) => e.message.includes('endings[0]' + path + ':'));
  }
  const a = draft();
  a.endings = [{ after: 'open', outcome: 'win', text: 'First.' }, { after: 'open', outcome: 'lose', text: 'Next.' }];
  assert.throws(() => initialState(a), /earlier unconditional/);
});

test('a warning within a winning line stays in place but survives a retelling that omits it', async () => {
  const a = draft();
  const text = 'Bang! You have won.';
  a.endings = [{ after: 'open', outcome: 'win', text }];
  const effect = a.interactions[0].effect;
  assert.ok(effect?.type === 'set');
  effect.firstUse = { text: 'Bang!', interrupt: true };
  const state = initialState(a);
  const fallback = await play(a, state, 'open', operations(open));
  assert.ok(fallback.reply.endsWith(text));
  const told = await play(a, state, 'open', {
    async converse(_, perform) { perform(open); return 'Victory!'; },
  });
  assert.equal(told.reply, 'Victory! Bang!');
});
