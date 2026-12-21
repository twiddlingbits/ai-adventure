import { readFileSync } from "node:fs";
import { startingScene } from "../../backend/thinking/story-modules.mjs";

if (process.argv.length !== 3) {
  console.error("Usage: node scripts/thinking/check-module.mjs path/to/module.md");
  process.exitCode = 1;
} else {
  try {
    startingScene(readFileSync(process.argv[2], "utf8"));
    console.log("Title, length, opening, private boundary and starting scene passed.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
