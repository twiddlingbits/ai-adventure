import { resolve } from "node:path";
import { buildAdventure as build } from "../adventure/build.mjs";
export { prepare } from "../adventure/build.mjs";
export function buildAdventure(directory, root = resolve(directory, "..", "dist")) {
  return build(directory, root);
}
export { readThinkingFolder } from "../adventure/read-folder.mjs";
export { startPreviewServer } from "../game-server/preview-server.mjs";
export { playtestHistory } from "../cli/playtest-history.mjs";
export { openSpeech } from "../cli/voice.mjs";
