import type { Route } from '../format/adventure.ts';
import type { Action, Briefing } from '../gm/contract.ts';

// Only a whole direction with a single public meaning is a shortcut. Resolve
// the alias again after travel, since route IDs are local to each location.
export function direction(text: string, briefing: Briefing): Action | undefined {
  const word = text.toLowerCase();
  if (!/^(?:north|south|east|west|up|down|[nsewud])$/.test(word)) return;
  const matches = (entry: { aliases: string[] }) => entry.aliases.some((a) => a.toLowerCase() === word);
  const routes = briefing.routes.filter(matches);
  if (briefing.dark && !routes.length && !briefing.actions.some(matches) && !briefing.objects.some(matches))
    return { kind: 'action', verb: 'move' };
  if (routes.length === 1 && !briefing.actions.some(matches) && !briefing.objects.some(matches))
    return { kind: 'action', verb: 'move', target: routes[0].id };
}

const bearings = ['north', 'south', 'east', 'west', 'up', 'down'];
function bearingsOf(route: Pick<Route, 'aliases'>) {
  return bearings.filter((word) => route.aliases.some((alias) => [word, word[0]].includes(alias.toLowerCase())));
}

// Room-local IDs and labels like “shaft” may point in opposite directions.
// Only a unique shared bearing can carry a planned move into the next location.
export function continuingMove(action: Action, before: Briefing, now: Briefing): Action {
  const original = before.routes.find((r) => r.id === action.target);
  const from = original && bearingsOf(original);
  const matches = from?.length === 1 ? now.routes.filter((r) => bearingsOf(r).includes(from[0])) : [];
  return { ...action, target: matches.length === 1 ? matches[0].id : undefined };
}

// Several routes can lead to the same destination. Only learn the way back
// when the topology identifies it unambiguously.
export function returnRoute(inbound: Route, candidates: Route[]) {
  if (candidates.length <= 1) return candidates[0];
  const reverse: Record<string, string> = {
    north: 'south',
    south: 'north',
    east: 'west',
    west: 'east',
    up: 'down',
    down: 'up',
  };
  const from = bearingsOf(inbound);
  const matches = from.length === 1 ? candidates.filter((r) => bearingsOf(r).includes(reverse[from[0]])) : [];
  if (matches.length === 1) return matches[0];
}
