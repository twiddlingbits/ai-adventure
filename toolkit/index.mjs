import { resolve } from "node:path";
import { buildAdventure as build } from "../scripts/shared/build-adventure.mjs";
export { prepare } from "../scripts/shared/build-adventure.mjs";
export function buildAdventure(directory, root = resolve(directory, "..", "dist")) {
  return build(directory, root);
}
export { readClassicFolder } from "../game-server/classic/adventure-folder.mjs";
export { readThinkingFolder } from "../game-server/thinking/folder.mjs";
export { replay } from "../scripts/classic/replay.mjs";
export { startPreviewServer } from "./preview.mjs";
export { playtestHistory } from "./playtest-history.mjs";
export { openSpeech } from "./voice.mjs";
