import type { Verb } from '../format/adventure.ts';
import type { Action, Briefing, GameMaster, Proposal } from './contract.ts';

const commands: [RegExp, Verb][] = [
  [/^(look around|look|l)$/, 'look'],
  [/^(examine|inspect|read|check|look (at|under)|study|x)\b/, 'examine'],
  [/^(board|hop aboard|climb aboard|climb on|get (on|aboard|in)|step (aboard|onto)|embark)\b/, 'board'],
  [/^(take|pick up|grab|get|collect|fish|retrieve|recover)\b/, 'take'],
  [/^(drop|put down|set down)\b|^(put|set|place)\b.*\b(down|floor|ground)\b/, 'drop'],
  [/^(pay|insert|deposit|feed|slot|slide)\b|^put\b.*\b(in|into|inside)\b/, 'insert'],
  [/^(ring|ding|sound)\b|^give\b.*\bdings?\b/, 'ring'],
  [/^(go|head|walk|step|return|move|proceed|enter)\b/, 'move'],
];

function normalized(text: string): string {
  return text.toLowerCase().trim().replace(/[.!?]+$/, '').replace(/^(please|i want to|i'll|i will)\s+/, '');
}

export function mentions(words: string, alias: string): boolean {
  const escaped = alias.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'u').test(words);
}

function namedObjects(words: string, briefing: Briefing) {
  return briefing.objects.filter(object => [object.name, ...object.aliases].some(alias => mentions(words, alias)));
}

function command(text: string, briefing: Briefing): Action | undefined {
  const route = briefing.routes.find(candidate => candidate.aliases.some(alias => mentions(text, alias)));
  const verb = commands.find(([pattern]) => pattern.test(text))?.[1] ??
    (route?.aliases.some(alias => alias.toLowerCase() === text) ? 'move' : undefined);
  if (!verb) return undefined;
  let target: string | undefined;
  let item: string | undefined;
  let count: number | undefined;
  if (verb === 'move') {
    target = route?.id;
  } else if (verb !== 'look') {
    const named = namedObjects(text, briefing);
    const defaultObject = briefing.objects.find(object => object.actions.includes(verb));
    const reference = /\b(it|that|this)\b/.test(text) ? briefing.objects.find(object => object.id === briefing.focus) : undefined;
    const implicit = ['insert', 'ring', 'board'].includes(verb) || (verb === 'drop' && /\bit\b/.test(text)) ? defaultObject : undefined;
    target = (named.find(object => object.actions.includes(verb)) ?? reference ?? named[0] ?? implicit)?.id;
    if (verb === 'insert') {
      const fare = named.find(object => object.actions.includes('take')) ?? (reference?.actions.includes('take') ? reference : undefined);
      if (/^pay\b/.test(text) || (fare && target === fare.id && !/\b(in(to)?|inside)\b/.test(text))) {
        target = defaultObject?.id;
      }
      item = fare?.id ?? named.find(object => object.id !== target)?.id;
      if (/\b(with|using)\b/.test(text) && !item) return undefined;
    }
    if (verb === 'ring') {
      const numeral = text.match(/(?:^|\s)(-?\d+(?:\.\d+)?)(?:\s|$)/)?.[1];
      const counts = [['zero'], ['once', 'one'], ['twice', 'two'], ['thrice', 'three'], ['four'], ['five']];
      const index = counts.findIndex(aliases => aliases.some(alias => mentions(text, alias)));
      count = numeral ? Number(numeral) : index < 0 ? undefined : index;
      if (count !== undefined && (!Number.isSafeInteger(count) || count < 1)) return undefined;
    }
  }
  return { kind: 'action', verb, ...(target && { target }), ...(item && { item }), ...(count !== undefined && { count }) };
}

export function clarifyUse(text: string, briefing: Briefing): Proposal | undefined {
  if (!/^use (it|that|this)$/.test(normalized(text))) return;
  const options = briefing.objects.flatMap(object => object.actions.filter(verb => verb === 'insert' || verb === 'ring')
    .map((verb): Action => ({ kind: 'action', verb, target: object.id })));
  if (options.length === 2 || options.length === 3) return { kind: 'clarify', options };
}

function interpret(text: string, briefing: Briefing): Proposal {
  const words = normalized(text);
  if (/^(cancel|never ?mind|forget it|neither)$/.test(words)) return { kind: 'cancel' };

  if (text.trim().endsWith('?') || /^(could|can|would|does|do|am|is|if|how|what|which|where|when|why)\b/.test(words)) {
    const target = namedObjects(words, briefing)[0]?.id;
    const topic = /\b(read|say|says|written|inscription|emblem|see|look like)\b/.test(words) ? 'inspect' : 'possibility';
    return { kind: 'question', topic, ...(target && { target }) };
  }
  if (/^(i (say|said|already|have|own|paid|rang|boarded|shout)|ignore|pretend)\b/.test(words)) return { kind: 'unsupported' };

  const parts = words.split(/\s+(?:and then|then|and)\s+|\s*;\s*/);
  if (parts.length > 1) {
    const options = parts.map(part => command(part, briefing)).filter((action): action is Action => action !== undefined);
    const distinct = options.filter((action, index) => options.findIndex(other => JSON.stringify(other) === JSON.stringify(action)) === index);
    return distinct.length >= 2 && distinct.length <= 3 ? { kind: 'clarify', options: distinct } : { kind: 'unsupported' };
  }
  return command(words, briefing) ?? { kind: 'unsupported' };
}

export const scriptedGM: GameMaster = {
  async interpret({ text, briefing }) {
    return interpret(text, briefing);
  },
};
