import hollow from "../../../adventures/thinking/catalog/the-hollow-that-answers/tests/paired.json" with { type: "json" };
import bees from "../../../adventures/thinking/catalog/telling-the-bees/tests/paired.json" with { type: "json" };

// Preserve the comparison order. Only the moves go to the Game Master.
const order = ["rattle", "silence", "decoy", "wind", "blocked", "custody", "hollow", "bees", "oil", "balm"];
export const pairedCases = Object.fromEntries(order.map(name => {
  const story = Object.hasOwn(hollow, name) ? "hollow" : "bees";
  const { moves } = story === "hollow" ? hollow[name] : bees[name];
  return [name, { story, moves }];
}));
