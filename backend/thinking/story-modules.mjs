import { join } from "node:path";
import { catalogRoot, localFolders, projectRoot } from "../shared/adventure-folder.mjs";
import { readThinkingFolder, readModule } from "./folder.mjs";
export { readThinkingFolder, openingForPlayer, startingScene } from "./folder.mjs";

// Reproducible terminal and evaluation fixtures are independent of the browser menu.
function folderFor(id) {
  const fixtures = {bell:"bell-in-the-fog",post:"the-night-post",bees:"telling-the-bees",
    hollow:"the-hollow-that-answers",dragon:"the-dragons-small-lair"};
  if (!Object.hasOwn(fixtures,id)) throw Error("Unknown story");
  const base = id==="bell" || id==="post" ? join(projectRoot, "adventures/thinking/test") : join(catalogRoot,"thinking");
  return join(base,fixtures[id]);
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

// Comparisons with Classic intentionally use just the text.
export function pairedStories() {
  return ["hollow","bees"].map(id => fixtureStory(id,false));
}
