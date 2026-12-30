import { catalogJSON } from "../../../game-server/shared/adventure-folder.mjs";
const hollow = catalogJSON("the-hollow-that-answers-thinking/tests/paired.json");
const bees = catalogJSON("telling-the-bees-thinking/tests/paired.json");

// Preserve the comparison order. Only the moves go to the Game Master.
const order = ["rattle", "silence", "decoy", "wind", "blocked", "custody", "hollow", "bees", "oil", "balm"];
export const pairedCases = Object.fromEntries(order.map(name => {
  const story = Object.hasOwn(hollow, name) ? "hollow" : "bees";
  const { moves } = story === "hollow" ? hollow[name] : bees[name];
  return [name, { story, moves }];
}));
