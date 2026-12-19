export type Verb = 'look' | 'examine' | 'take' | 'drop' | 'move' | 'insert' | 'ring' | 'board';

export interface Route {
  id: string;
  to: string;
  label: string;
  aliases: string[];
}

export interface Room {
  id: string;
  name: string;
  description: string;
  view?: { distant: string; docked: string; departed: string };
  details?: string;
  approach?: string;
  routes: Route[];
}

export interface AdventureObject {
  id: string;
  name: string;
  aliases: string[];
  room: string;
  actions: Verb[];
  examination: string;
  clue?: string;
  fact?: string;
}

export interface Adventure {
  title: string;
  premise: string;
  voice: string;
  banter?: { voice: string; prefix: string; fallback: string };
  mode: 'Classic';
  startRoom: string;
  rooms: Room[];
  objects: AdventureObject[];
  fare: { item: string; slot: string; initialDescription: string; accepted: string; fit: string; paidDetail: string };
  signal: { object: string; threshold: number; unpaid: string; partial: string; arrived: string };
  departure: { object: string; early: string; ending: string };
  objectives: { start: string; arrived: string; won: string };
}

export function validateAdventure(adventure: Adventure): void {
  const { rooms, objects, fare, signal, departure } = adventure;
  const roomIds = new Set(rooms.map(room => room.id));
  const objectsById = new Map(objects.map(object => [object.id, object]));
  if (adventure.mode !== 'Classic' || roomIds.size !== rooms.length || objectsById.size !== objects.length ||
      !roomIds.has(adventure.startRoom) || !Number.isSafeInteger(signal.threshold) || signal.threshold < 1) {
    throw new Error('Invalid adventure rooms, objects, mode or signal threshold.');
  }
  for (const room of rooms) {
    if (new Set(room.routes.map(route => route.id)).size !== room.routes.length ||
        room.routes.some(route => !roomIds.has(route.to))) {
      throw new Error(`Invalid routes for room ${room.id}.`);
    }
  }
  const roles = [[fare.item, 'take'], [fare.slot, 'insert'], [signal.object, 'ring'], [departure.object, 'board']] as const;
  if (new Set(roles.map(([id]) => id)).size !== roles.length ||
      roles.some(([id, verb]) => !objectsById.get(id)?.actions.includes(verb)) ||
      !objectsById.get(fare.item)?.actions.includes('drop') ||
      objects.some(object => !roomIds.has(object.room)) ||
      objectsById.get(fare.slot)?.room !== objectsById.get(signal.object)?.room ||
      objectsById.get(signal.object)?.room !== objectsById.get(departure.object)?.room) {
    throw new Error('Invalid adventure fare, signal or departure configuration.');
  }
}
