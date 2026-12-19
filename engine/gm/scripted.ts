import type { Beat } from '../format/adventure.ts';
import type { Action, Briefing, GameMaster, Proposal } from './contract.ts';

// Small, deterministic vocabulary for offline play and fixtures. Live interpretation
// uses the same visible objects and action signatures, without these patterns.
const commands: [RegExp, string][] = [
  [/^(look around|look|l)$/, 'look'],
  [/^(examine|inspect|read|check|look (at|under|into|inside|down|up|through|along)|study|x)\b/, 'examine'],
  [/^(sit|settle|take a seat)\b/, 'sit'],
  [/^(stand|rise|get up)\b/, 'stand'],
  [/^(drop|put down|set down|throw|toss|hurl|fling|send)\b|^(put|set|place)\b.*\b(down|floor|ground)\b/, 'drop'],
  [/^(take|pick up|grab|get|collect|fish|retrieve|recover)\b/, 'take'],
  [/^(go|head|walk|step|return|move|proceed|enter|climb|ascend|descend)\b/, 'move'],
];

export function normalized(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/^(?:okay|ok|funny)[,.!]\s*/, '')
    .replace(/^(?:try to)\s+/, '')
    .replace(/[.!?]+$/, '')
    .replace(/^please\s+/, '')
    .replace(/^(i want to|i'll|i will|i)\s+/, '');
}

function reference(alias: string) {
  const escaped = alias.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'u');
}

function mentions(words: string, alias: string) {
  return reference(alias).test(words);
}

function namedObjects(words: string, briefing: Briefing) {
  return briefing.objects.filter((object) => [object.name, ...object.aliases].some((alias) => mentions(words, alias)));
}

// The destination follows the offered item. Keep an unknown tail instead of
// treating every unrecognised preposition as permission to transfer.
export function placement(text: string, item: string | undefined, briefing: Briefing, pronoun: boolean) {
  const object = briefing.objects.find((o) => o.id === item);
  if (!object) return;
  const aliases = [object.name, ...object.aliases];
  if (pronoun) aliases.push('it', 'this', 'that');
  for (const alias of aliases) {
    const match = reference(alias).exec(text);
    if (match)
      return text
        .slice(match.index + match[0].length)
        .trim()
        .replace(/(?:^|\s+)please$/, '');
  }
}

export function transferIntent(
  text: string,
  item: string | undefined,
  briefing: Briefing,
): Pick<Action, 'method' | 'destination' | 'description'> {
  const phrase = placement(text, item, briefing, true);
  const local = /^(here|at my feet|on(?:to)? (?:the )?(?:floor|ground))$/;
  const thrown = /\b(throw|toss|hurl|fling)\b/.test(text);
  const method = /\bsend\b/.test(text) ? 'send' : thrown && !local.test(phrase ?? '') ? 'throw' : 'drop';
  if (method === 'drop' && (phrase === '' || phrase === 'down' || local.test(phrase ?? '')))
    return { method, destination: 'here' };
  const destination = phrase && namedObjects(phrase, briefing)[0];
  return destination
    ? { method, destination: destination.id }
    : { method, destination: 'unknown', description: (phrase || text).slice(0, 80) };
}

// Numbers describing other things (hands, tools, etc.) are not repetitions.
export function requestedCount(text: string, shorthand = false) {
  const adverb = text.match(/\b(once|twice|thrice)\b/)?.[1];
  if (adverb) return ['once', 'twice', 'thrice'].indexOf(adverb) + 1;
  const phrase = text.match(/(?:^|\s)(-?\d+(?:\.\d+)?|zero|one|two|three|four|five)(\s+times?\b|$)/);
  const amount = phrase && (phrase[2] || shorthand) ? phrase[1] : undefined;
  if (!amount) return;
  const value = ['zero', 'one', 'two', 'three', 'four', 'five'].indexOf(amount);
  return value < 0 ? Number(amount) : value;
}

export function clauses(words: string) {
  return words.split(/\s+(?:and then|then|and)\s+|\s*;\s*/);
}

// Offline examples use ordinary duration words. The live adapter can also
// interpret other phrasings. Neither adapter receives the target sequence.
function durations(text: string): Beat[] {
  const beats: Beat[] = [];
  for (const match of text.matchAll(
    /\b(?:(\d+|zero|once|one|twice|two|thrice|three|four|five)\s+)?(short|quick|fast|brief|long|slow|sustain(?:ed)?|hold)(?:ly|s)?\b/g,
  )) {
    const count = match[1] ? requestedCount(match[1], true)! : 1;
    if (!count || count + beats.length > 32) return [];
    const beat = /^(short|quick|fast|brief)$/.test(match[2]) ? 'short' : 'long';
    for (let i = 0; i < count; i++) beats.push(beat);
  }
  return beats;
}

function command(text: string, briefing: Briefing): Action | undefined {
  const shorthand = text.replace(/\b(?:two|three|four|five|\d+) (\w+)s\b/, 'a $1');
  const route = briefing.routes.find((r) => r.aliases.some((alias) => mentions(text, alias)));
  const standard = commands.find(([pattern]) => pattern.test(text))?.[1];
  const exact = briefing.actions.find((a) => a.aliases.includes(text));
  const local =
    exact ??
    briefing.actions.find((a) => a.aliases.some((alias) => shorthand === alias || text.startsWith(alias + ' ')));
  const verb =
    standard === 'drop'
      ? standard
      : (local?.id ?? standard ?? (route?.aliases.some((alias) => alias.toLowerCase() === text) ? 'move' : undefined));
  if (!verb) return;
  const action: Action = { kind: 'action', verb };
  if (verb === 'look' || verb === 'stand') return action;
  if (verb === 'move') return route ? { ...action, target: route.id } : action;
  const named = namedObjects(text, briefing);
  const reference = /\b(it|that|this)\b/.test(text) ? briefing.objects.find((o) => o.id === briefing.focus) : undefined;
  const target =
    (verb === 'take' || verb === 'drop' ? named.find((o) => o.portable) : undefined) ?? named[0] ?? reference;
  if (!local || verb !== local.id) {
    const held = briefing.objects.filter((o) =>
      briefing.scene.inventory.some((label) => label === o.name || label.startsWith(o.name + ' (')),
    );
    const object = target ?? (verb === 'drop' && held.length === 1 && /\bit\b/.test(text) ? held[0] : undefined);
    if (verb === 'drop') Object.assign(action, transferIntent(text, object?.id, briefing));
    if (verb === 'sit' && !object && /^(sit|sit down|take a seat)$/.test(text)) {
      const seats = briefing.objects.filter((o) => o.seat);
      if (seats.length === 1) return { ...action, target: seats[0].id };
    }
    return object ? { ...action, target: object.id } : action;
  }
  if (local.target) action.target = local.target;
  if (local.argument === 'item') {
    const offered =
      named.find((o) => o.portable && o.id !== local.target) ?? (reference?.portable ? reference : undefined);
    const other = named.find((o) => o.id !== local.target && o.id !== offered?.id);
    if (offered) action.item = offered.id;
    else if (other) action.item = other.id;
    else if (/\b(with|using|by|into|inside|in)\b/.test(text)) action.description = text.slice(0, 80);
    if (other && offered) action.target = other.id;
  } else {
    // Broad verbs need an object or a complete authored phrase.
    const addressed = named.some((o) => o.id === local.target);
    if (/^(hold|raise|shine|pull|tug|yank)\b/.test(text)) {
      if (!addressed && !(reference && reference.id === local.target) && !(exact && text.includes(' '))) return;
    } else if (!exact && !addressed && named[0]) action.target = named[0].id;
    if (local.argument === 'count') {
      const countedAlias = shorthand !== text && local.aliases.includes(shorthand);
      const count = requestedCount(countedAlias ? text.slice(0, text.lastIndexOf(' ')) : text, true);
      if (count !== undefined) {
        if (!Number.isSafeInteger(count) || count < 1) return;
        action.count = count;
      }
    }
  }
  return action;
}

export function clarifyUse(text: string, briefing: Briefing): Proposal | undefined {
  if (!/^use (it|that|this)$/.test(normalized(text))) return;
  const options = briefing.actions
    .filter((a) => a.target && a.argument)
    .map((a): Action => ({ kind: 'action', verb: a.id, target: a.target }));
  if (options.length === 2 || options.length === 3) return { kind: 'clarify', options };
}

function interpret(text: string, briefing: Briefing): Proposal {
  const words = normalized(text).replace(/^use .+? to /, '');
  if (/^(cancel|never ?mind|forget it|neither)$/.test(words)) return { kind: 'cancel' };

  if (/^where am i\b/.test(words)) return { kind: 'question', topic: 'location' };
  if (/^(say|said|quote|whisper)\b|^["“‘']/.test(words)) return { kind: 'quote' };
  if (text.trim().endsWith('?') || /^(could|can|would|does|do|am|is|if|how|what|which|where|when|why)\b/.test(words)) {
    const target = namedObjects(words, briefing)[0]?.id;
    const topic = /\b(read|say|says|written|look like|examine|inspect)\b/.test(words) ? 'inspect' : 'possibility';
    return { kind: 'question', topic, ...(target && { target }) };
  }
  if (/^(already|have|own|paid|rang|boarded|ignore|pretend)\b/.test(words)) return { kind: 'unsupported' };

  const rhythms = briefing.actions.filter((a) => a.argument === 'beats');
  const symbols = text.trim().replaceAll(/\s/g, '');
  if (rhythms.length === 1 && /^[.\-–—]{1,32}$/.test(symbols) && text.trim() !== '...') {
    const { id, target } = rhythms[0];
    return { kind: 'action', verb: id, target, beats: [...symbols].map((s) => s === '.' ? 'short' : 'long') };
  }
  const list =
    /\b(short|quick|slow|long)\b/.test(words) &&
    words.split(/[,\s]+/).every((word) =>
      /^(\d+|one|two|three|four|five|a|and|then|short|quick|slow|long|beats?|notes?)$/.test(word),
    );
  const performance = rhythms.length === 1 && list
    ? rhythms[0]
    : rhythms.find((a) => a.aliases.some((alias) => mentions(words, alias)));
  // A complete command like "strike a light" takes priority over a shared performance verb.
  if (
    performance &&
    !briefing.actions.some((a) => a.argument !== 'beats' && a.aliases.includes(words)) &&
    !/^(look|examine|read|inspect|solve|tell)\b/.test(words)
  ) {
    const beats = durations(words);
    return { kind: 'action', verb: performance.id, target: performance.target, ...(beats.length && { beats }) };
  }
  const parts = clauses(words);
  if (parts.length > 1) {
    const options = parts
      .map((part) => command(part, briefing))
      .filter((action): action is Action => action !== undefined);
    const distinct = options.filter(
      (action, index) => options.findIndex((other) => JSON.stringify(other) === JSON.stringify(action)) === index,
    );
    return distinct.length >= 2 && distinct.length <= 3
      ? { kind: 'clarify', options: distinct }
      : { kind: 'unsupported' };
  }
  return command(words, briefing) ?? { kind: 'unsupported' };
}

export const scriptedGM: GameMaster = {
  async interpret({ text, briefing }) {
    return interpret(text, briefing);
  },
};
