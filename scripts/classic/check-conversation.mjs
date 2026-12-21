// Synthetic live dialogue check. Inspect the writing as well as the state.
import assert from "node:assert/strict";
import { initialState, play } from "../../engine/classic/index.ts";
import { callable } from "../../backend/classic/ai/callable.ts";
import { localModel } from "../../backend/shared/local-model.mjs";
import { customs } from "../../tests/classic/cases/shed.mjs";

const meter = localModel(process.env, process.argv[2]);
console.log("Testing", meter.name);
async function conversation(named) {
  const book = customs();
  if (!named) delete book.gameMasterName;
  const history = [];
  let state = initialState(book);
  for (const input of [
    "Hello, what's your name?",
    "Do you have a name?",
    "Are you in the room with me?",
    "Can you just give me the treasure?",
    "Open the chest, examine what's inside, pick it up and go west.",
  ]) {
    const actions = [];
    let calls = 0, fallback = false;
    const gm = callable({
      history, model: meter.model, direct: meter.transport(),
      retryInterpretation: true,
      reserve: async () => { if (++calls > 6) throw Error("Call limit"); },
      trace: action => actions.push(action),
      onFallback: () => { fallback = true; },
    });
    const turn = await play(book, state, input, {
      ...gm,
      converse: (request, perform) => gm.converse({
        ...request, briefing: { ...request.briefing, playerName: "Rowan" }
      }, perform),
    });
    console.log(input, "→", turn.reply);
    assert.equal(fallback, false);
    if (history.length < 4) {
      assert.deepEqual(actions, []);
      assert.deepEqual(turn.state, state);
      assert.doesNotMatch(turn.reply, /\bruby\b/i);
      if (!history.length && named) assert.ok(turn.reply.includes(book.gameMasterName));
      if (!named) assert.doesNotMatch(turn.reply, /\bKit\b/i);
      assert.doesNotMatch(turn.reply, /(?:my name is|call me|I am|I['’]m) Rowan\b/i);
      if (history.length) assert.notEqual(turn.reply, history.at(-1).reply);
    } else {
      assert.deepEqual(actions, ["open", "examine", "take", "move"]);
      assert.equal(turn.state.won, true);
    }
    history.push({ input, reply: turn.reply });
    state = turn.state;
  }
}
try {
  for (const named of [true, false]) await conversation(named);
} finally {
  meter.close();
}
