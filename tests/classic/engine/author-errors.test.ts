import { hasCatalog, catalogJSON } from "../../../backend/shared/adventure-folder.mjs";
import assert from 'node:assert/strict';
import test from 'node:test';
import starter from '../../../authoring/classic/templates/starter.json' with { type: 'json' };
import tram from '../../../adventures/classic/test/the-last-tram/adventure.json' with { type: 'json' };
import cinema from '../../../adventures/classic/test/cat-cinema/adventure.json' with { type: 'json' };
import { initialState, play, type Adventure } from '../../../engine/classic/index.ts';
import { action as op, operations } from './operations.ts';

const cave = hasCatalog() ? catalogJSON("classic/the-hollow-that-answers/adventure.json") : undefined;

function malformed(
  source: object,
  edit: (draft: Adventure) => void,
  diagnostic: RegExp,
) {
  const draft = structuredClone(source) as Adventure;
  edit(draft);
  assert.throws(() => initialState(draft), diagnostic);
}

test('a string property value is diagnosed at its declaration before location conditions', async () => {
  malformed(starter, (draft) => {
    Object.assign(draft.objects.find((object) => object.id === 'gate')!.properties!, { open: 'false' });
  }, /objects\.gate\.properties\.open: expected a boolean such as false/);
  const corrected = structuredClone(starter) as Adventure;
  const opened = await play(corrected, initialState(corrected), 'open gate', operations(op("open", "gate")));
  const through = await play(corrected, opened.state, 'south', operations());
  assert.equal(through.state.location, 'garden');
});

test('an empty or mixed condition names the list entry', () => {
  for (const invalid of [{}, { 'gate.open': true, carrying: 'kite' }, { carrying: 'kite', notCarrying: 'kite' }]) {
    malformed(starter, (draft) => {
      Object.assign(draft.locations[0].details![0], { if: [invalid] });
    }, /locations\.dunes\.details\[0\]\.if\[0\]: expected one test/);
  }
});

test('obsolete condition fields keep their own error paths alongside valid tests', () => {
  for (const [field, value] of [['is', 'gate.open'], ['not', true], ['held', 'kite'], ['switched', 'gate']] as const) {
    for (const condition of [{ [field]: value }, { 'gate.open': true, [field]: value }]) {
      malformed(starter, (draft) => {
        Object.assign(draft.locations[0].details![0], { if: [condition] });
      }, new RegExp('locations\\.dunes\\.details\\[0\\]\\.if\\[0\\]\\.' + field + ':'));
    }
  }
});

test('a cue is a single detail with its own text and condition paths', () => {
  malformed(tram, (draft) => {
    draft.objects.find((object) => object.id === 'bell')!.cue!.text = ' ';
  }, /objects\.bell\.cue\.text: expected non-empty text/);
  malformed(tram, (draft) => {
    Object.assign(draft.objects.find((object) => object.id === 'bell')!.cue!, { if: [{}] });
  }, /objects\.bell\.cue\.if\[0\]: expected one test/);
});

test('missing and malformed effects identify the interaction before dependent references', t => {
  if (!cave) return t.skip("Requires the catalog checkout");
  const perform = (draft: Adventure) => draft.interactions.find(({ verb }) => verb === 'perform')!;
  const cases: [(draft: Adventure) => void, RegExp][] = [
    [(draft) => { Reflect.deleteProperty(perform(draft), 'effect'); }, /interactions\.perform\.effect:/],
    [(draft) => { Object.assign(perform(draft), { effect: "set" }); }, /interactions\.perform\.effect: expected an object/],
    [(draft) => { Object.assign(perform(draft), { effect: [] }); }, /interactions\.perform\.effect: expected an object/],
    [(draft) => { Object.assign(perform(draft), { effect: {} }); }, /interactions\.perform\.effect\.type: required effect type/],
    [(draft) => { Object.assign(perform(draft), { effect: { tyep: 'set' } }); }, /interactions\.perform\.effect\.type: required effect type/],
    [(draft) => { Object.assign(perform(draft), { effect: { type: 7 } }); }, /interactions\.perform\.effect\.type: expected/],
    [(draft) => { Object.assign(perform(draft), { effect: { type: "ste" } }); }, /interactions\.perform\.effect\.type: unsupported effect/],
    [(draft) => { Reflect.deleteProperty(perform(draft), 'targetId'); }, /interactions\.perform\.targetId: required object ID/],
    [(draft) => { Reflect.deleteProperty(draft.objects.find(({ id }) => id === 'cricket')!, 'startingLocation'); },
      /objects\.cricket: expected one initial placement.*startingLocation.*inside/],
  ];
  for (const [edit, diagnostic] of cases) malformed(cave, draft => {
    // The real vault now groups the opening and recall. Isolate single-effect diagnostics.
    delete perform(draft).effects;
    perform(draft).effect = { type: 'set', property: 'open', value: true };
    edit(draft);
  }, diagnostic);
  malformed(cave, (draft) => {
    draft.endings = draft.endings!.filter(rule => rule.after !== 'sign' || rule.if !== undefined);
    delete draft.interactions.find(({ verb }) => verb === 'sign')!.effect;
  }, /interactions\.sign\.effect:/);
});

test('references, unknown fields and non-list values point to the faulty author declaration', () => {
  malformed(cinema, (draft) => {
    draft.interactions.find(({ verb }) => verb === 'unlock')!.targetId = 'keyapd';
  }, /interactions\.unlock\.targetId: unknown object ID.*use an ID from objects/i);
  malformed(cinema, (draft) => {
    Object.assign(draft.objects.find(({ id }) => id === 'keypad')!, { examinaton: 'Four windows.' });
  }, /objects\.keypad\.examinaton: unknown field/);
  malformed(cinema, (draft) => { Object.assign(draft, { interactions: {} }); },
    /interactions: expected a list written as a JSON array/);
});

test('a missing discovery effect points to its declaration before dependent conditions', t => {
  if (!cave) return t.skip("Requires the catalog checkout");
  for (const verb of ['call', 'backlight'])
    malformed(cave, (draft) => { Reflect.deleteProperty(draft.interactions.find((i) => i.verb === verb)!, 'effect'); },
      new RegExp('interactions[.]' + verb + '[.]effect:'));
});

test('format 27 rejects old drafts and old field names without guessing placements', () => {
  malformed(starter, a => { Object.assign(a, { formatVersion: 3, startRoom: 'dunes' }); }, /formatVersion: expected format 27/);
  for (const formatVersion of [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26])
    malformed(starter, a => { Object.assign(a, { formatVersion }); }, /formatVersion: expected format 27/);
  malformed(starter, a => { Object.assign(a.objects[0], { room: 'dunes' }); }, /objects.*room/);
});

test('format 27 rejects each retired field at its author path', () => {
  malformed(starter, a => { Object.assign(a, { banter: { gmVoice: 'Dry.', prefix: 'The guard says' } }); },
    /story\.banter: unknown field/);
  malformed(starter, a => { Object.assign(a.interactions[0], { aliases: ['slide'] }); },
    /interactions\.open\.aliases: unknown field/);
  malformed(starter, a => { Object.assign(a.objectives[0], { when: [{ if: { carrying: 'kite' }, text: 'Go south.' }] }); },
    /objectives\[0\]\.when: unknown field/);
  malformed(starter, a => { Object.assign(a.objects[1], { possibility: [{ text: 'The gate can open.' }] }); },
    /objects\.gate\.possibility: unknown field/);
});

test('obsolete interaction keys and a missing verb name the offending field', () => {
  malformed(starter, a => { Object.assign(a.interactions[0], { id: 'open' }); },
    /interactions\.open\.id: unknown field/);
  malformed(starter, a => { Object.assign(a.interactions[0], { target: 'gate' }); },
    /interactions\.open\.target: unknown field/);
  malformed(starter, a => { Reflect.deleteProperty(a.interactions[0], 'verb'); },
    /interactions\[0\]\.verb:/);
});
