// Each row is [synthetic history input, ...recorded operations]. A row with
// only input must be handled by an exact engine shortcut. Wording not checked.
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

// The live player commands stay in commands.json. These are the independent
// step-by-step reference paths for cave playtests and rhythm starting states.
const vault = [east, wait, east];
const takeStone = ["take sunstone", action("take", "stone")];
const finish = [
  ["climb shaft", action("move", "up")],
  ["sign register", action("sign", "register")],
];
const escape = [
  takeStone,
  ["pull release", action("pull", "lever")],
  ...finish,
];
export const cavePaths = {
  echo: [...ledge, shout, ...vault, ["Tap twice quickly and once slowly", rhythm], ...escape],
  notebook: [
    ...lit, backlight, east, ...vault, ["sing two short notes and one long note", rhythm],
    takeStone, west, wait, west, west, finish.at(-1),
  ],
  treasures: [
    ...lit, ["take notebook", action("take", "notebook")], backlight, east,
    ["take pebbles", action("take", "pebbles")], east,
    ["toss a pebble toward the pool", action("toss", "pool-mouth")],
    ["south", action("move", "south")], ["wrap cricket", action("wrap", "cricket")],
    ["take cricket", action("take", "cricket")], ["north"], east,
    ["tap short short long", rhythm], ["take stone", action("take", "stone")],
    ["pull lever", action("pull", "lever")], ...finish,
  ],
};
