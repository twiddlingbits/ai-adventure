// Each row is [synthetic history input, ...recorded operations]. A row with
// only input must be handled by an exact engine shortcut. Wording not checked.
import echo from "../../adventures/classic/catalog/the-hollow-that-answers/tests/echo.case.json" with { type: "json" };
import notebook from "../../adventures/classic/catalog/the-hollow-that-answers/tests/notebook.case.json" with { type: "json" };
import treasures from "../../adventures/classic/catalog/the-hollow-that-answers/tests/treasures.case.json" with { type: "json" };
import { operation } from "../../backend/classic/ai/callable.ts";
import { initialState, play } from "../../engine/classic/index.ts";
import { action, operations } from "../../tests/classic/engine/operations.ts";

export async function replay(adventure, path, state = initialState(adventure)) {
  const history = [];
  let event;
  for (const [input, ...steps] of path) {
    // A live turn preserves earlier actions if a later call is invalid. Never
    // adopt that partial state as the reference answer for an evaluation.
    let rejected;
    const master = operations(...steps);
    const turn = await play(adventure, state, input, steps.length ? {
      converse: (request, perform) => master.converse(request, step => {
        try { return perform(step); }
        catch (error) { rejected = error; throw error; }
      }),
    } : {});
    if (rejected) throw rejected;
    state = turn.state;
    event = turn.event;
    history.push({ input, reply: turn.reply, drops: event?.drops });
  }
  return { state, event, history };
}

export const takeLamp = ["take lamp", action("take", "lamp")];
export const lightLamp = ["light lamp", action("light", "lamp")];
export const lit = [takeLamp, lightLamp];
export const east = ["east"];
export const west = ["west"];
export const wait = ["wait", action("wait")];
export const ledge = [...lit, east];
export const roost = [...ledge, east];
export const shout = ["shout", action("call", "drip")];
export const backlight = ["hold notebook up to the lamp", action("backlight", "notebook")];
export const rhythm = action("perform", "slab", { parameters: { beats: ["short", "short", "long"] } });
export const takeToken = ["take token", action("take", "token")];
export const platform = [takeToken, east];
export const pay = ["pay", action("insert-fare", "box")];
export const ring = ["ring", action("ring", "bell")];
export const twice = ["ring twice", action("ring", "bell", { parameters: { count: 2 } })];
export const board = ["board", action("board", "tram")];

// Bare directions keep using the player shortcut. Recorded actions supply the
// independent reference for live playtests, rhythm checks and saved routes.
function path({ turns }) {
  return turns.map(({ text, steps = [] }) => [text,
    ...steps.map(args => operation({ name: "attempt_action", args })),
  ]);
}
export const cavePaths = { echo: path(echo), notebook: path(notebook), treasures: path(treasures) };
