import type { Adventure, Route } from '../format/adventure.ts';

export function place(a: Adventure, id: string) {
  return a.locations.find(location => location.id === id)!;
}

// Validation permits a single parent. The player always occupies the exact position.
export function room(a: Adventure, id: string) {
  return place(a, id).parentLocation ?? id;
}

export function at(a: Adventure, position: string, id: string) {
  return position === id || room(a, position) === id;
}

export function surroundings(a: Adventure, id: string) {
  const current = place(a, id);
  return current.parentLocation ? [place(a, current.parentLocation), current] : [current];
}

export function exits(a: Adventure, id: string) {
  return surroundings(a, id).flatMap(location =>
    location.id === id ? location.routes : location.routes.filter(route => route.to !== id));
}

// Knowledge belongs to the declared route, including when taken from a child.
export function routeOwner(a: Adventure, id: string, route: Route) {
  const current = place(a, id);
  return current.parentLocation && !current.routes.includes(route) ? current.parentLocation : id;
}
