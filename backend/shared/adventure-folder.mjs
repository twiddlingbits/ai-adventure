import { lstatSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const projectRoot = fileURLToPath(new URL("../../",import.meta.url));

// Catalog names are single directories. A release can never name a test path.
export function catalogFolders(engine, selection = JSON.parse(sourceFile(join(projectRoot,"adventures"),"catalog.json"))) {
  if (!["thinking","classic"].includes(engine)) throw Error("Unknown engine");
  const folders = join(projectRoot,"adventures",engine,"catalog");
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
  const menu = JSON.parse(readFileSync(join(projectRoot,"adventures/local-menu.json"),"utf8"));
  return [...catalogFolders(engine),...menu[engine].map(path => join(projectRoot,path))];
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
