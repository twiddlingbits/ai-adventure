import ferry from "../../adventures/classic/test/night-ferry/adventure.json" with { type: "json" };
import shed from "../../adventures/classic/test/the-customs-shed/adventure.json" with { type: "json" };
import type { Adventure } from "../../engine/classic/index.ts";
import hollow from "../../adventures/classic/catalog/the-hollow-that-answers/adventure.json" with { type: "json" };
import bridge from "../../adventures/classic/test/toll-bridge/adventure.json" with { type: "json" };
import { testAdventure } from "./tram.ts";

// Only the private catalog includes development games. Never scan the source folders.
export const privateStories: Adventure[] = [hollow as Adventure, testAdventure, bridge as Adventure, shed as Adventure, ferry as Adventure];
