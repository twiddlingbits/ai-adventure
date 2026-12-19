import type { Beat } from '../format/adventure.ts';
import type { Action, Briefing, GameMaster, Proposal } from './contract.ts';

// Small, deterministic vocabulary for offline play and fixtures. Live interpretation
// uses the same visible objects and action signatures, without these patterns.
const commands: [RegExp, string][] = [
  [/^(look around|look|l)$/, 'look'],
  [/^wait(?: for .+)?$/, 'wait'],
  [/^(examine|inspect|read|check|look (at|under|into|inside|down|up|through|along)|study|x)\b/, 'examine'],
  [/^(sit|settle|take a seat)\b/, 'sit'],
  [/^(stand|rise|get up)\b/, 'stand'],
  [/^(drop|put down|set down|throw|toss|hurl|fling|send)\b|^(put|set|place)\b.*\b(down|floor|ground)\b/, 'drop'],
  [/^(take|pick up|grab|get|collect|fish|retrieve|recover)\b/, 'take'],
  [/^(go|head|walk|step|return|move|proceed|enter|climb|ascend|descend)\b/, 'move'],
];

const courtesy = /^(?:okay|ok|funny)[,.!]\s*/i;

export function normalized(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(courtesy, '')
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

export function namedObjects(words: string, briefing: Briefing) {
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

export function clauses(text: string) {
  const prefix = text.match(courtesy)?.[0] ?? '';
  const parts = text
    .slice(prefix.length)
    .split(/(?:\s*[,;]\s*|\s+)(?:and(?: then)?|then|or)\s+|\s*[,;]\s*|[.!]\s+(?=[a-z])/i);
  parts[0] = prefix + parts[0];
  return parts;
}

export function referred(briefing: Briefing) {
  if (briefing.focus) return briefing.objects.find((o) => o.id === briefing.focus);
  const held = briefing.objects.filter((o) => o.held);
  return held.length === 1 ? held[0] : undefined;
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

// The last few lines of dialogue may no longer mention how the player arrived.
export function retreat(text: string, briefing: Briefing): Action | undefined {
  if (!/^(?:retreat|(?:go|head|turn|walk|move|step) back(?: the way i came)?|back|retrace my steps)$/.test(text))
    return;
  const route = briefing.routes.find((r) => r.wayBack);
  if (route) return { kind: 'action', verb: 'move', target: route.id };
}

// Only a whole direction with a single public meaning is a shortcut. Resolve
// the alias again after travel, since route IDs are local to each room.
export function direction(text: string, briefing: Briefing): Action | undefined {
  const word = text.toLowerCase();
  if (!/^(?:north|south|east|west|up|down|[nsewud])$/.test(word)) return;
  const matches = (entry: { aliases: string[] }) => entry.aliases.some((a) => a.toLowerCase() === word);
  const routes = briefing.routes.filter(matches);
  if (routes.length === 1 && !briefing.actions.some(matches) && !briefing.objects.some(matches))
    return { kind: 'action', verb: 'move', target: routes[0].id };
}

export function directions(text: string, briefing: Briefing): Proposal | undefined {
  if (/\bor\b/i.test(text)) return;
  const parts = clauses(text);
  if (parts.length === 1) return direction(text, briefing);
  if (parts.length > 3) return;
  const steps = parts.map((part) => ({ text: part, action: direction(part, briefing) }));
  if (steps.every((step) => step.action)) return { kind: 'sequence', steps };
}

function command(text: string, briefing: Briefing): Action | undefined {
  const back = retreat(text, briefing);
  if (back) return back;
  const shorthand = text.replace(/\b(?:two|three|four|five|\d+) (\w+)s\b/, 'a $1');
  const route = briefing.routes.find((r) => r.aliases.some((alias) => mentions(text, alias)));
  const standard = commands.find(([pattern]) => pattern.test(text))?.[1];
  const exact = briefing.actions.find((a) => a.aliases.includes(text));
  const local =
    exact ??
    briefing.actions.find(
      (a) =>
        !briefing.exactAliases?.includes(a.id) &&
        a.aliases.some((alias) => shorthand === alias || text.startsWith(alias + ' ')),
    );
  const verb =
    standard === 'drop' && !(exact && briefing.exactAliases?.includes(exact.id))
      ? standard
      : (local?.id ?? standard ?? (route?.aliases.some((alias) => alias.toLowerCase() === text) ? 'move' : undefined));
  if (!verb) return;
  const action: Action = { kind: 'action', verb };
  if (verb === 'look' || verb === 'stand' || verb === 'wait') return action;
  if (verb === 'move') return route ? { ...action, target: route.id } : action;
  const named = namedObjects(text, briefing);
  const reference = /\b(it|that|this)\b/.test(text) ? referred(briefing) : undefined;
  const target =
    (verb === 'take' || verb === 'drop' ? named.find((o) => o.portable) : undefined) ?? named[0] ?? reference;
  if (!local || verb !== local.id) {
    const object = target;
    if (verb === 'drop' && object) Object.assign(action, transferIntent(text, object.id, briefing));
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
    else if (!/\b(it|that|this)\b/.test(text) && /\b(with|using|by|into|inside|in)\b/.test(text))
      action.description = text.slice(0, 80);
    if (other && offered) action.target = other.id;
  } else {
    // Broad verbs need an object or a complete authored phrase.
    const addressed = named.some((o) => o.id === local.target);
    if (/^(hold|raise|shine|pull|tug|yank)\b/.test(text)) {
      if (!addressed && !(reference && reference.id === local.target) && !(exact && text.includes(' '))) return;
    } else if (!exact && !addressed && named[0]) {
      // In “pack it in the case” the named tool is not the subject.
      action.target = reference && /\b(it|this|that) (in|with|using)\b/.test(text) ? reference.id : named[0].id;
    }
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

export function clarifyUse(text: string, briefing: Briefing): Extract<Proposal, { kind: 'clarify' }> | undefined {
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

  const parts = instructions(text, briefing);
  if (parts.length < 2) return single(text, briefing) ?? { kind: 'unsupported' };
  if (parts.length > 3 || parts.some((part) => !part.trim())) return { kind: 'unsupported' };
  const options: (Action | undefined)[] = [];
  const alternatives = /\bor\b/i.test(text);
  let focus = briefing.focus;
  for (const part of parts) {
    const action = single(part, { ...briefing, focus });
    options.push(action);
    if (!alternatives) focus = action?.verb === 'move' ? null : (action?.target ?? null);
  }
  if (alternatives) {
    const choices = options.filter((a): a is Action => !!a);
    return choices.length === parts.length && new Set(choices.map((a) => JSON.stringify(a))).size === choices.length
      ? { kind: 'clarify', options: choices }
      : { kind: 'unsupported' };
  }
  const steps = parts.map((text, i) => {
    // Bare "use it" offers a candidate, never authority to choose. The engine
    // checks the available options again when it reaches this excerpt.
    const action = options[i] ?? clarifyUse(text, briefing)?.options[0];
    if (
      i === parts.length - 1 &&
      options[i - 1]?.verb === 'move' &&
      (!action || (!action.target && ['take', 'examine', 'drop'].includes(action.verb)))
    )
      return { text };
    return { text, action };
  });
  if (steps.some((step) => 'action' in step && !step.action)) return { kind: 'unsupported' };
  return { kind: 'sequence', steps };
}

// A duration following another beat is part of the performance, not a new move.
export function instructions(text: string, briefing: Briefing) {
  const parts: string[] = [];
  if (/\bor\b/i.test(text)) return clauses(text);
  let end = 0;
  for (const part of clauses(text)) {
    const start = text.indexOf(part, end);
    const prev = parts.at(-1);
    const beat = prev && durations(normalized(part)).length ? single(prev, briefing) : undefined;
    const next = beat?.beats && command(normalized(part), briefing);
    if (beat?.beats && (!next || next.verb === beat.verb)) parts[parts.length - 1] += text.slice(end, start) + part;
    else parts.push(part);
    end = start + part.length;
  }
  return parts;
}

// A comma alone may just separate a greeting or an aside. Do not discard a
// single live interpretation unless there is evidence of another instruction.
export function incomplete(text: string, briefing: Briefing) {
  const parts = instructions(text, briefing);
  return (
    parts.length > 1 &&
    (/\b(?:and|then|or)\b|;|[.!]\s+/i.test(text) ||
      parts.filter((part) => command(normalized(part), briefing)).length > 1)
  );
}

function single(text: string, briefing: Briefing): Action | undefined {
  const words = normalized(text).replace(/^use .+? to /, '');
  const rhythms = briefing.actions.filter((a) => a.argument === 'beats');
  const symbols = text.trim().replaceAll(/\s/g, '');
  if (rhythms.length === 1 && /^[.\-–—]{1,32}$/.test(symbols) && text.trim() !== '...') {
    const { id, target } = rhythms[0];
    return { kind: 'action', verb: id, target, beats: [...symbols].map((s) => (s === '.' ? 'short' : 'long')) };
  }
  const list =
    /\b(short|quick|slow|long)\b/.test(words) &&
    words
      .split(/[,\s]+/)
      .every((word) => /^(\d+|one|two|three|four|five|a|and|then|short|quick|slow|long|beats?|notes?)$/.test(word));
  const performance =
    rhythms.length === 1 && list ? rhythms[0] : rhythms.find((a) => a.aliases.some((alias) => mentions(words, alias)));
  // A complete command like "strike a light" takes priority over a shared performance verb.
  if (
    performance &&
    !briefing.actions.some((a) => a.argument !== 'beats' && a.aliases.includes(words)) &&
    !/^(look|examine|read|inspect|solve|tell)\b/.test(words)
  ) {
    const beats = durations(words);
    return { kind: 'action', verb: performance.id, target: performance.target, ...(beats.length && { beats }) };
  }
  return command(words, briefing);
}

export const scriptedGM: GameMaster = {
  async interpret({ text, briefing }) {
    return interpret(text, briefing);
  },
};
