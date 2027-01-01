import { catalogJSON } from "../../scripts/dev/catalog.mjs";
const hollow = catalogJSON("the-hollow-that-answers-thinking/tests/paired.json");
const bees = catalogJSON("telling-the-bees-thinking/tests/paired.json");

// Preserve the comparison order. Only the moves go to the Game Master.
const order = ["rattle", "silence", "decoy", "wind", "blocked", "custody", "hollow", "bees", "oil", "balm"];
export const pairedCases = Object.fromEntries(order.map(name => {
  const cave = Object.hasOwn(hollow, name);
  const story = cave ? "the-hollow-that-answers" : "bees";
  const { moves } = (cave ? hollow : bees)[name];
  return [name, { story, moves }];
}));
