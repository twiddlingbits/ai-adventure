import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { engineId } from "../../adventure/listing.ts";
import { projectRoot, sourceFile } from "../../adventure/files.mjs";

// Local development only. A missing sibling is fine, a broken checkout is not.
export const catalogRoot = resolve(process.env.AI_ADVENTURE_CATALOG || join(projectRoot, "..", "lantern-games"));

export function hasCatalog(directory = catalogRoot) {
  const info = lstatSync(directory, {throwIfNoEntry:false});
  if (!info && !process.env.AI_ADVENTURE_CATALOG) return false;
  if (!info?.isDirectory() || !lstatSync(join(directory,"package.json"), {throwIfNoEntry:false})?.isFile())
    throw Error("Expected a lantern-games checkout with package.json at " + directory);
  return true;
}

// Resolve the reviewed publisher's data without importing any package code.
// A selector, its folder and the game's public ID are independent.
export function thinkingFolders(root = catalogRoot) {
  if (!hasCatalog(root)) return new Map();
  const listings = JSON.parse(sourceFile(root,"package.json")).uai?.listings;
  if (!listings || typeof listings !== "object" || Array.isArray(listings))
    throw Error("Expected uai.listings in the lantern-games package.json");
  const folders = new Map();
  for (const [selector,relative] of Object.entries(listings)) {
    if (typeof relative !== "string" || !/^\.\/([a-z0-9][a-z0-9-]*\/)+listing\.json$/.test(relative))
      throw Error("Invalid publisher listing path");
    const directory = join(root,relative,"..");
    if (!lstatSync(directory).isDirectory() || realpathSync(directory) !== directory)
      throw Error("Expected a catalog folder: "+directory);
    const listing = JSON.parse(sourceFile(directory,"listing.json"));
    if (listing.engine === engineId) folders.set(selector,directory);
  }
  if (!folders.size) throw Error("No Thinking games in the publisher package");
  return folders;
}

export function catalogFolder(selector) {
  const directory = thinkingFolders().get(selector);
  if (!directory) throw Error("Missing Thinking selector: "+selector);
  return directory;
}

export function catalogJSON(file) {
  const [selector,...parts] = file.split("/");
  return JSON.parse(sourceFile(catalogFolder(selector),parts.join("/")));
}

export function catalogFolders(engine) {
  if (engine !== "thinking") throw Error("Unknown engine");
  return [...thinkingFolders().values()];
}

// Local previews add explicitly listed tests and author templates.
export function localFolders(engine) {
  const menu = JSON.parse(readFileSync(join(projectRoot,"examples/local-menu.json"),"utf8"));
  return [...catalogFolders(engine),...menu[engine].map(path => join(projectRoot,path))];
}
