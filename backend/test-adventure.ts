import type { Adventure } from "../engine/index.ts";
import tram from "../adventures/test/the-last-tram/adventure.json" with { type: "json" };

// Explicit selection for local play and private development only.
export const testAdventure = tram as Adventure;
