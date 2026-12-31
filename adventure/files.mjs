import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkEstimates } from "./listing.ts";

export const projectRoot = fileURLToPath(new URL("../",import.meta.url));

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
