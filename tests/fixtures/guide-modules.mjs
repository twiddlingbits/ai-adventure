import { readFileSync } from "node:fs";
import { parseModule } from "../../adventure/read-folder.mjs";

// The starter is authoritative. The RPG guide prints a copy so readers can study it in place.
function guideModule(page) {
  const url = new URL("../../authoring/" + page + ".md", import.meta.url);
  const guide = readFileSync(url, "utf8").replaceAll("\r\n", "\n");
  const blocks = [...guide.matchAll(/^````markdown\n([\s\S]*?)\n````$/gm)];
  if (blocks.length !== 1) throw Error("Expected one complete module in " + page + ".md");
  const starter = new URL("../../templates/the-last-ferry/module.aak.md", import.meta.url);
  const source = readFileSync(starter, "utf8").replaceAll("\r\n", "\n").trimEnd();
  if (blocks[0][1] !== source) throw Error("Copy the updated starter module into the RPG guide.");
  return parseModule(source).module;
}

export const rpgFerry = guideModule("RPG");
