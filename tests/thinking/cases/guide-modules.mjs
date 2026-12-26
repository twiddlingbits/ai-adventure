import { readFileSync } from "node:fs";
import { parseModule } from "../../../game-server/thinking/folder.mjs";

// Rehearse the modules a reader can copy, without rewriting their directions.
function guideModule(page) {
  const url = new URL("../../../authoring/thinking/" + page + ".md", import.meta.url);
  const guide = readFileSync(url, "utf8").replaceAll("\r\n", "\n");
  const blocks = [...guide.matchAll(/^````markdown\n([\s\S]*?)\n````$/gm)];
  if (blocks.length !== 1) throw Error("Expected one complete module in " + page + ".md");
  return parseModule(blocks[0][1]).module;
}

export const classicFerry = guideModule("CLASSIC");
export const rpgFerry = guideModule("RPG");
