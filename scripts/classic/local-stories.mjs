import { localFolders } from "../../game-server/shared/adventure-folder.mjs";
import { readClassicFolder } from "../../game-server/classic/adventure-folder.mjs";
import demo from "../../examples/classic/the-last-tram/tests/demo.case.json" with { type: "json" };
import { browserRehearsal } from "./rehearsal.mjs";
import { testAdventure } from "../../game-server/classic/tram.ts";

// These drafts are for local playtests only. Offline has one recorded route.
export function localLiveStories(entries = localFolders("classic").map(readClassicFolder)) {
  return {
    adventures: entries.map(item => item.adventure),
    listings: Object.fromEntries(entries.map(item => [item.adventure.id, item])),
  };
}
export const rehearsal = browserRehearsal(demo);
export const rehearsalStories = [testAdventure];
