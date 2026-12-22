import { localFolders } from "../../backend/shared/adventure-folder.mjs";
import { readClassicFolder } from "../../backend/classic/adventure-folder.mjs";
import { testAdventure } from "../../backend/classic/tram.ts";

// These drafts are for local playtests only. Offline has one recorded route.
export function localLiveStories() {
  return localFolders("classic").map(dir=>readClassicFolder(dir).adventure);
}
export const rehearsalStories = [testAdventure];
