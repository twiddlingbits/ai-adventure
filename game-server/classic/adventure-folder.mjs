import { existsSync } from "node:fs";
import { join } from "node:path";
import { validateAdventure } from "../../engine/classic/format/adventure.ts";
import { coverFor, listingFor, sourceFile } from "../shared/adventure-folder.mjs";

export function readClassicFolder(directory) {
  // The authoring guide's starter is also playable in the local menu.
  const file = existsSync(join(directory,"starter.json")) && !existsSync(join(directory,"adventure.json"))
    ? "starter.json" : "adventure.json";
  const adventure = JSON.parse(sourceFile(directory,file));
  validateAdventure(adventure);
  return {adventure,...listingFor(directory),...coverFor(directory,"classic",adventure.id)};
}
