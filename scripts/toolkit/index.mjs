import { resolve } from "node:path";
import { buildAdventure as build } from "../shared/build-adventure.mjs";
export { prepare } from "../shared/build-adventure.mjs";
export function buildAdventure(directory, root = resolve(directory, "..", "dist")) {
  return build(directory, root);
}
export { readClassicFolder } from "../../backend/classic/adventure-folder.mjs";
export { readThinkingFolder } from "../../backend/thinking/folder.mjs";
export { replay } from "../classic/replay.mjs";
export { startPreview } from "./preview.mjs";
