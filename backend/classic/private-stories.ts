import ferry from "../../adventures/classic/test/night-ferry/adventure.json" with { type: "json" };
import shed from "../../adventures/classic/test/the-customs-shed/adventure.json" with { type: "json" };
import type { Adventure } from "../../engine/classic/index.ts";
import { catalogJSON, hasCatalog } from "../shared/adventure-folder.mjs";
import bridge from "../../adventures/classic/test/toll-bridge/adventure.json" with { type: "json" };
import { testAdventure } from "./tram.ts";

// Private regression fixtures. The hosted build reads its own catalog.
export const privateStories: Adventure[] = [testAdventure, bridge as Adventure, shed as Adventure, ferry as Adventure];
if (hasCatalog()) privateStories.unshift(catalogJSON("classic/the-hollow-that-answers/adventure.json"));
