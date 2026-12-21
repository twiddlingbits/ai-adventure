import { privateStories } from "../backend/private-stories.ts";
import starter from "../authoring/templates/starter.json" with { type: "json" };
import bees from "../adventures/test/telling-the-bees/adventure.json" with { type: "json" };
import proof from "../adventures/test/last-proof/adventure.json" with { type: "json" };
import dragon from "../adventures/test/one-heartbeat/adventure.json" with { type: "json" };
import paper from "../adventures/test/paper-moon/adventure.json" with { type: "json" };

// These drafts are for local playtests only. Offline has one recorded route.
export const localLiveStories = [...privateStories, starter, bees, proof, dragon, paper];
export const rehearsalStories = privateStories.filter(story => story.id === "the-last-tram");
