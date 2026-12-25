import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkEstimates } from "../../engine/shared/listing.ts";

export const projectRoot = fileURLToPath(new URL("../../",import.meta.url));

// Local development only. A missing sibling is fine, a broken checkout is not.
export const catalogRoot = resolve(process.env.AI_ADVENTURE_CATALOG || join(projectRoot, "..", "ai-adventure-catalog"));

export function hasCatalog(directory = catalogRoot) {
  const info = lstatSync(directory, {throwIfNoEntry:false});
  if (!info && !process.env.AI_ADVENTURE_CATALOG) return false;
  if (!info?.isDirectory() || !lstatSync(join(directory,"catalog.json"), {throwIfNoEntry:false})?.isFile())
    throw Error("Expected an ai-adventure-catalog checkout with catalog.json at " + directory);
  return true;
}

export function catalogJSON(file) {
  if (!hasCatalog()) throw Error("Clone ai-adventure-catalog beside the engine to run this check.");
  return JSON.parse(sourceFile(catalogRoot, file));
}

// Catalog names are single directories. A release can never name a test path.
export function catalogFolders(engine, selection) {
  if (!["thinking","classic"].includes(engine)) throw Error("Unknown engine");
  if (selection === undefined) {
    if (!hasCatalog()) return [];
    selection = catalogJSON("catalog.json");
  }
  const folders = join(catalogRoot,engine);
  return selection[engine].map(name => {
    if (typeof name !== "string" || !/^[a-z0-9][a-z0-9_-]*$/.test(name))
      throw Error("Invalid catalog folder name");
    const directory = join(folders,name);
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

export function sourceFile(directory,name) {
  const path = join(directory,name);
  if (!lstatSync(path).isFile()) throw Error("Expected a regular file: "+path);
  return readFileSync(path);
}

// A standalone game needs no catalog entry. A supplied listing is public data.
export function listingFor(directory) {
  if (!lstatSync(join(directory,"listing.json"),{throwIfNoEntry:false})) return {};
  const entry = JSON.parse(sourceFile(directory,"listing.json"));
  const {description,difficulty,duration} = entry ?? {};
  if (typeof description !== "string" || !description.trim() || !difficulty || !duration ||
      Object.keys(entry).length !== 3)
    throw Error("Expected exactly description, difficulty and duration in listing.json");
  checkEstimates(difficulty,duration);
  return {description,difficulty,duration};
}

export function coverFor(directory,engine,id) {
  if (typeof id !== "string" || !/^[a-z0-9][a-z0-9_-]*$/i.test(id) ||
      /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(id)) throw Error("Invalid adventure folder id: "+id);
  const path = join(directory,"cover.webp");
  const info = lstatSync(path,{throwIfNoEntry:false});
  if (!info) return {};
  if (info.size > 4*1024*1024) throw Error("Cover exceeds 4 MiB: "+path);
  const coverBytes = sourceFile(directory,"cover.webp");
  if (coverBytes.length < 20 || coverBytes.toString("latin1",0,4) !== "RIFF" ||
      coverBytes.readUInt32LE(4) !== coverBytes.length-8 || coverBytes.toString("latin1",8,12) !== "WEBP")
    throw Error("Invalid WebP cover: "+path);
  return {cover:engine+"-"+id+".webp",coverBytes};
}
