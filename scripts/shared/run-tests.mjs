import { spawnSync } from "node:child_process";
import { globSync } from "node:fs";
import { catalogRoot, hasCatalog } from "../../game-server/shared/adventure-folder.mjs";

const [, , group] = process.argv;
if (group && !["classic", "thinking", "shared", "--require-catalog"].includes(group))
  throw Error("Unknown test group " + group);
const catalog = hasCatalog();
if (!catalog && group === "--require-catalog")
  throw Error("Full tests need ai-adventure-catalog beside the engine or AI_ADVENTURE_CATALOG set to its path.");

const root = !group || group === "--require-catalog" ? "tests" : "tests/" + group;
const suites = globSync(root + "/**/*.test.{mjs,ts}").sort();
const files = suites.filter(file => catalog || !file.includes(".catalog.test."));
if (!files.length) throw Error("No tests found in " + root);
console.log(catalog ? "Including catalog at " + catalogRoot :
  `Engine checkout only. Skipping ${suites.length - files.length} catalog suites. Use npm run test:all to require them.`);
const run = spawnSync(process.execPath, ["--test", ...files], {stdio: "inherit"});
if (run.error) throw run.error;
process.exitCode = run.status ?? 1;
