import type { Action, Briefing, GameMaster, Proposal } from './contract.ts';

// Small, deterministic vocabulary for offline play and fixtures. Live interpretation
// uses the same visible objects and action signatures, without these patterns.
const commands: [RegExp, string][] = [
  [/^(look around|look|l)$/, 'look'],
  [/^(examine|inspect|read|check|look (at|under)|study|x)\b/, 'examine'],
  [/^(take|pick up|grab|get|collect|fish|retrieve|recover)\b/, 'take'],
  [/^(drop|put down|set down)\b|^(put|set|place)\b.*\b(down|floor|ground)\b/, 'drop'],
  [/^(go|head|walk|step|return|move|proceed|enter)\b/, 'move'],
];

export function normalized(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/^(?:okay|ok|funny)[,.!]\s*/, '')
    .replace(/^(?:try to)\s+/, '')
    .replace(/[.!?]+$/, '')
    .replace(/^(please|i want to|i'll|i will)\s+/, '');
}

export function mentions(words: string, alias: string): boolean {
  const escaped = alias.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'u').test(words);
}

function namedObjects(words: string, briefing: Briefing) {
  return briefing.objects.filter((object) => [object.name, ...object.aliases].some((alias) => mentions(words, alias)));
}

function command(text: string, briefing: Briefing): Action | undefined {
  const route = briefing.routes.find((r) => r.aliases.some((alias) => mentions(text, alias)));
  const standard = commands.find(([pattern]) => pattern.test(text))?.[1];
  const local = briefing.actions.find((a) => a.aliases.some((alias) => text === alias || text.startsWith(alias + ' ')));
  const verb =
    standard === 'drop'
      ? standard
      : (local?.id ?? standard ?? (route?.aliases.some((alias) => alias.toLowerCase() === text) ? 'move' : undefined));
  if (!verb) return;
  const action: Action = { kind: 'action', verb };
  if (verb === 'look') return action;
  if (verb === 'move') return route ? { ...action, target: route.id } : action;
  const named = namedObjects(text, briefing);
  const reference = /\b(it|that|this)\b/.test(text) ? briefing.objects.find((o) => o.id === briefing.focus) : undefined;
  const target =
    (verb === 'take' || verb === 'drop' ? named.find((o) => o.portable) : undefined) ?? named[0] ?? reference;
  if (!local || verb !== local.id) {
    const held = briefing.objects.filter((o) => briefing.scene.inventory.includes(o.name));
    const object = target ?? (verb === 'drop' && held.length === 1 && /\bit\b/.test(text) ? held[0] : undefined);
    return object ? { ...action, target: object.id } : action;
  }
  if (local.target) action.target = local.target;
  if (local.argument === 'item') {
    const offered = named.find((o) => o.portable) ?? (reference?.portable ? reference : undefined);
    const other = named.find((o) => o.id !== local.target && o.id !== offered?.id);
    if (offered) action.item = offered.id;
    else if (other) action.item = other.id;
    else if (/\b(with|using|by|into|inside|in)\b/.test(text)) return;
    if (other && offered) action.target = other.id;
  } else {
    if (named[0]) action.target = named[0].id;
    if (local.argument === 'count') {
      const numeral = text.match(/(?:^|\s)(-?\d+(?:\.\d+)?)(?:\s|$)/)?.[1];
      const counts = [['zero'], ['once', 'one'], ['twice', 'two'], ['thrice', 'three'], ['four'], ['five']];
      const index = counts.findIndex((aliases) => aliases.some((alias) => mentions(text, alias)));
      const count = numeral ? Number(numeral) : index < 0 ? undefined : index;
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
  const words = normalized(text);
  if (/^(cancel|never ?mind|forget it|neither)$/.test(words)) return { kind: 'cancel' };

  if (text.trim().endsWith('?') || /^(could|can|would|does|do|am|is|if|how|what|which|where|when|why)\b/.test(words)) {
    const target = namedObjects(words, briefing)[0]?.id;
    const topic = /\b(read|say|says|written|look like|examine|inspect)\b/.test(words) ? 'inspect' : 'possibility';
    return { kind: 'question', topic, ...(target && { target }) };
  }
  if (/^(i (say|said|already|have|own|paid|rang|boarded|shout)|ignore|pretend)\b/.test(words))
    return { kind: 'unsupported' };

  const parts = words.split(/\s+(?:and then|then|and)\s+|\s*;\s*/);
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
