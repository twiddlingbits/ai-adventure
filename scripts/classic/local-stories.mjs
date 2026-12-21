import { privateStories } from "../../backend/classic/private-stories.ts";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import bees from "../../adventures/classic/test/telling-the-bees/adventure.json" with { type: "json" };
import proof from "../../adventures/classic/test/last-proof/adventure.json" with { type: "json" };
import dragon from "../../adventures/classic/test/one-heartbeat/adventure.json" with { type: "json" };
import paper from "../../adventures/classic/test/paper-moon/adventure.json" with { type: "json" };

// These drafts are for local playtests only. Offline has one recorded route.
export const localLiveStories = [...privateStories, starter, bees, proof, dragon, paper];
export const rehearsalStories = privateStories.filter(story => story.id === "the-last-tram");
