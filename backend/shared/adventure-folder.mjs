import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const projectRoot = fileURLToPath(new URL("../../",import.meta.url));

// Only entries explicitly listed here appear in a private browser preview.
export function localFolders(engine) {
  const menu = JSON.parse(readFileSync(join(projectRoot,"adventures/local-menu.json"),"utf8"));
  return menu[engine].map(path => join(projectRoot,path));
}

export function sourceFile(directory,name) {
  const path = join(directory,name);
  if (!lstatSync(path).isFile()) throw Error("Expected a regular file: "+path);
  return readFileSync(path);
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
