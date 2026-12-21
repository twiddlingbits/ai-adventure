import { action, operations } from "../engine/tests/operations.ts";

export const take = action("take", "token");
export const pay = action("insert-fare", "box");
export const ring = action("ring", "bell");
export const twice = action("ring", "bell", { parameters: { count: 2 } });
export const boardTram = action("board", "tram");
export const drop = action("drop", "token", { method: "drop", destination: "here" });
export const choice = { kind: "clarify", options: [pay, boardTram] };

// Model responses for commands.nine in order. The engine handles the exact direction.
// These fixtures test consequences and receipts, not the interpretation of the words.
export const nine = [
  operations(action("examine", "token")),
  operations(take),
  {},
  { converse: async () => "Brass is hard on the teeth." },
  operations(action("insert-fare", "box", { parameters: { item: "token" } })),
  operations(ring),
  { converse: async ({ briefing }) => briefing.objects.find((o) => o.id === "tram").status },
  operations(ring),
  operations(boardTram),
];
