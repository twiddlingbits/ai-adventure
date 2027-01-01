import { lstatSync, readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkEstimates, checkUpdated, engineId, moduleFile, needs } from "./listing.ts";

export const projectRoot = fileURLToPath(new URL("../",import.meta.url));

export function sourceFile(directory,name) {
  const path = join(directory,name);
  if (!lstatSync(path).isFile()) throw Error("Expected a regular file: "+path);
  return readFileSync(path);
}

// Keep launch fields out of the public view. Build them from validated source data.
export function listingFor(directory, story) {
  if (!lstatSync(join(directory,"listing.json"),{throwIfNoEntry:false})) return {};
  const listing = JSON.parse(sourceFile(directory,"listing.json"));
  const {description,difficulty,duration,updated} = listing ?? {};
  if (typeof description !== "string" || !description.trim() || !difficulty || !duration ||
      !isDeepStrictEqual(listing,buildListing({id:story.id,title:story.title,description,difficulty,duration,updated})))
    throw Error("Expected a complete Thinking listing.json matching "+moduleFile);
  checkEstimates(difficulty,duration);
  checkUpdated(updated);
  return {description,difficulty,duration,updated};
}

export function buildListing({id,title,description,difficulty,duration,updated}) {
  return {id,edition:"thinking",title,engine:engineId,entry:moduleFile,requires:needs,description,difficulty,duration,updated};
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
