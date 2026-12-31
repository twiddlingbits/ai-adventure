import { join } from "node:path";
import { projectRoot } from "../../adventure/files.mjs";
import { catalogRoot, localFolders } from "./catalog.mjs";
import { readThinkingFolder, readModule } from "../../adventure/read-folder.mjs";
export { readThinkingFolder, validateModule } from "../../adventure/read-folder.mjs";

// Reproducible terminal and evaluation fixtures are independent of the browser menu.
function folderFor(id) {
  const fixtures = {bell:"bell-in-the-fog",post:"the-night-post",bees:"telling-the-bees",
    hollow:"the-hollow-that-answers",dragon:"the-dragons-small-lair"};
  if (!Object.hasOwn(fixtures,id)) throw Error("Unknown story");
  return id==="bell" || id==="post" ? join(projectRoot,"examples",fixtures[id])
    : join(catalogRoot,fixtures[id]+"-thinking");
}

export function loadModule(id) {
  return readModule(folderFor(id));
}

export function browserStories() {
  const stories = localFolders("thinking").map(dir=>readThinkingFolder(dir));
  if (new Set(stories.map(s=>s.id)).size !== stories.length) throw Error("Repeated Thinking story id");
  return stories;
}

export function fixtureStory(id,withPictures = true) {
  return readThinkingFolder(folderFor(id),withPictures);
}

// Keep the paired rehearsal fixtures text-only, independent of the illustrated browser versions.
export function pairedStories() {
  return ["hollow","bees"].map(id => fixtureStory(id,false));
}
