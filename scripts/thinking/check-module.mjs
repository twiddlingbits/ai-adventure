import { readFileSync } from "node:fs";
import { illustrate } from "../../game-server/thinking/illustrations.mjs";
import { startingScene } from "../../game-server/thinking/story-modules.mjs";

if (![3,4].includes(process.argv.length)) {
  console.error("Usage: node scripts/thinking/check-module.mjs path/to/module.md [path/to/pictures]");
  process.exitCode = 1;
} else {
  try {
    const scene = startingScene(readFileSync(process.argv[2], "utf8"));
    if (process.argv[3]) {
      const story = illustrate({scene,hash:"check"},process.argv[3]);
      console.log(story.art.assets.size+" images and opening references passed.");
    }
    console.log("Title, length, opening, private boundary and starting scene passed.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
