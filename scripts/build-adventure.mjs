import { resolve } from "node:path";
import { localFolders } from "./dev/catalog.mjs";
import { buildAdventure, output, prepare, planBuild, writeBuild } from "../adventure/build.mjs";

export function buildMenu(root = output,folders = localFolders) {
  const ready = folders("thinking").map(path=>prepare(path,"thinking"));
  const seen = new Map();
  for (const {id,engine,source} of ready) {
    const key = engine+"/"+id.toLowerCase();
    if (seen.has(key)) throw Error("Repeated menu adventure: "+key+" in "+seen.get(key)+" and "+source);
    seen.set(key,source);
  }
  const menu = {thinking:[]};
  const sources = ready.map(item=>item.source);
  const plans = ready.map(entry=>planBuild(entry,resolve(root),sources));
  for (const [i,plan] of plans.entries()) menu[ready[i].engine].push(writeBuild(plan));
  return menu;
}

if (import.meta.main) {
  const paths = process.argv.slice(2);
  if (paths.length > 1) throw Error("Pass one adventure folder, or omit it to build the menu.");
  const destinations = paths.length ? [buildAdventure(paths[0])] : Object.values(buildMenu()).flat();
  for (const path of destinations) console.log(path);
}
