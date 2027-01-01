import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { projectRoot, sourceFile } from "../../adventure/files.mjs";

// Local development only. A missing sibling is fine, a broken checkout is not.
export const catalogRoot = resolve(process.env.AI_ADVENTURE_CATALOG || join(projectRoot, "..", "universal-adventure-catalog"));

export function hasCatalog(directory = catalogRoot) {
  const info = lstatSync(directory, {throwIfNoEntry:false});
  if (!info && !process.env.AI_ADVENTURE_CATALOG) return false;
  if (!info?.isDirectory() || !lstatSync(join(directory,"catalog.json"), {throwIfNoEntry:false})?.isFile())
    throw Error("Expected a universal-adventure-catalog checkout with catalog.json at " + directory);
  return true;
}

export function catalogJSON(file) {
  if (!hasCatalog()) throw Error("Clone universal-adventure-catalog beside the engine to run this check.");
  return JSON.parse(sourceFile(catalogRoot, file));
}

// Catalog names are single directories. A release can never name a test path.
export function catalogFolders(engine, selection) {
  if (engine !== "thinking") throw Error("Unknown engine");
  if (selection === undefined) {
    if (!hasCatalog()) return [];
    selection = catalogJSON("catalog.json");
  }
  return selection[engine].map(name => {
    if (typeof name !== "string" || !/^[a-z][a-z0-9-]{0,39}-thinking$/.test(name))
      throw Error("Invalid catalog folder name");
    const directory = join(catalogRoot,name);
    if (!lstatSync(directory).isDirectory() || realpathSync(directory) !== directory)
      throw Error("Expected a catalog folder: "+directory);
    return directory;
  });
}

// Local previews add explicitly listed tests and author templates.
export function localFolders(engine) {
  const menu = JSON.parse(readFileSync(join(projectRoot,"examples/local-menu.json"),"utf8"));
  return [...catalogFolders(engine),...menu[engine].map(path => join(projectRoot,path))];
}
