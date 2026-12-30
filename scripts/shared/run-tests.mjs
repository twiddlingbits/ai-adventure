import { spawnSync } from "node:child_process";
import { globSync } from "node:fs";
import { catalogRoot, hasCatalog } from "../../game-server/shared/adventure-folder.mjs";

const [, , group] = process.argv;
const catalogOnly = group === "--catalog-only";
const requireCatalog = catalogOnly || group === "--require-catalog";
if (group && !requireCatalog && !["thinking", "shared"].includes(group))
  throw Error("Unknown test group " + group);
const catalog = hasCatalog();
if (!catalog && requireCatalog)
  throw Error("Catalog tests need take-a-lantern-catalog beside the engine or AI_ADVENTURE_CATALOG set to its path.");

const root = !group || requireCatalog ? "tests" : "tests/" + group;
const suites = globSync(root + "/**/*.test.{mjs,ts}").sort();
if (requireCatalog && !suites.some(file => file.includes(".catalog.test.")))
  throw Error("No catalog test suites found.");
const files = suites.filter(file => file.includes(".catalog.test.") ? catalog : !catalogOnly);
if (!files.length) throw Error("No tests found in " + root);
console.log(catalog ? "Including catalog at " + catalogRoot :
  `Engine checkout only. Skipping ${suites.length - files.length} catalog suites. Use npm run test:all to require them.`);
const run = spawnSync(process.execPath, ["--test", ...files], {stdio: "inherit"});
if (run.error) throw run.error;
process.exitCode = run.status ?? 1;
