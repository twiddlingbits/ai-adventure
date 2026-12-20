import starter from '../../authoring/templates/starter.json' with { type: 'json' };
import type { Adventure } from '../index.ts';

export const exactRiddle = 'I sound like one, but I mean victory. Three letters.';
export const conceptRiddle = 'I have a mouth but cannot speak. I run without legs. What am I?';
export const offer = { kind: 'action', verb: 'answer', target: 'gate' };
export const wrong = 'The plaque stays dark. Try another answer.';
export const unclear = 'Give the plaque one answer.';

export function puzzle(mode: 'exact' | 'concept', accepted: string[], riddle: string): Adventure {
  const a = structuredClone(starter) as Adventure;
  const gate = a.objects.find((object) => object.id === 'gate')!;
  gate.aliases = ['gate', 'plaque'];
  a.locations[0].details![0].text = 'A plaque on the gate awaits an answer.';
  gate.examination = 'A plaque is set into the gate.';
  gate.discovery = [{ text: riddle, verbatim: true }];
  const old = a.interactions[0];
  a.interactions[0] = {
    ...old,
    verb: 'answer',
    aliases: ['answer', 'enter code'],
    choiceText: 'answer the plaque',
    gmActionMeaning: 'Offer a single answer to the plaque on the gate.',
    parameters: {
      answer: { type: 'string', source: 'player', match: mode, required: true,
        gmInputGuidance: 'Copy the answer exactly as the player gave it.', missing: unclear },
    },
    blockers: [...(old.blockers ?? []), { if: { 'parameters.answer': { notIn: accepted } }, text: wrong }],
    onSuccess: 'The plaque glows and the gate opens.',
    effect: {
      type: 'set',
      property: 'open',
      value: true,
    },
  };
  a.locations[0].routes.push({ id: 'east', to: 'shelter', aliases: ['east'], label: 'East to the shelter' });
  a.locations.push({
    id: 'shelter',
    name: 'Shelter',
    description: 'The wind drops around the bend.',
    details: [],
    routes: [{ id: 'west', to: 'dunes', aliases: ['west'], label: 'West to the dunes' }],
  });
  a.hints = [{
    id: 'plaque',
    topic: 'plaque',
    location: 'dunes',
    attempt: 'answer',
    if: [{ 'gate.open': false }],
    nudge: 'Read the whole inscription.',
    clue: mode === 'concept' ? 'Think of flowing water.' : riddle === exactRiddle
      ? 'Listen for a word with the same sound.' : 'Keep every digit, including leading zeros.',
    solution: 'The answer is ' + accepted[0] + '.',
  }];
  return a;
}
