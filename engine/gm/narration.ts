import type { Adventure } from '../format/adventure.ts';
import type { GameMaster, NarrationInput } from './contract.ts';

export async function narrate(adventure: Adventure, gm: GameMaster, input: NarrationInput): Promise<string> {
  if (!gm.narrate) return input.consequence;
  const { consequence } = input;
  try {
    const candidate = await gm.narrate(input);
    if (typeof candidate === 'string' && candidate.startsWith(`${consequence} `)) {
      const addition = candidate.slice(consequence.length + 1);
      if (isAtmosphere(adventure, addition)) return candidate;
    }
  } catch {
    return consequence;
  }
  return consequence;
}

function isAtmosphere(adventure: Adventure, addition: string): boolean {
  if (adventure.accents.includes(addition)) return true;
  if (!/^\p{L}[^.!?\r\n\d<>]{0,119}[.!?]$/u.test(addition)) return false;
  // Established facts come from the consequence. Free prose may supply a short sensory detail.
  if (!/\b(air|cold|wind|echo|voice|sky|stone|ravine|valley|mist|shadow|quiet|silence|mountain)\b/i.test(addition)) return false;
  const stateWords = /\b(add|arriv\w*|board\w*|collect\w*|coins?|credit|depart\w*|deposit\w*|ding\w*|doors?|drop\w*|enter\w*|exits?|fare|found|free|gives?|hidden|hold\w*|insert\w*|inventor\w*|left|open\w*|own\w*|pay\w*|retriev\w*|ride\w*|ring\w*|seller|slots?|spend\w*|take\w*|ticke\w*|trip\w*|win(?:s|ning|ner)?|won|your bag)\b/i;
  if (stateWords.test(addition)) return false;
  const protectedTerms = adventure.objects.flatMap(object => [object.name, ...object.aliases, object.clue ?? ''])
    .concat(adventure.rooms.flatMap(room => [room.name, ...room.routes.flatMap(route => route.aliases)]));
  return protectedTerms.filter(term => term.length > 1).every(term => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return !new RegExp(`\\b${escaped}\\b`, 'i').test(addition);
  });
}
