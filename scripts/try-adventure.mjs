// Local disposable play. Read JSON as data. No model, server or saved sessions.
import { readFile } from "node:fs/promises";
import { briefing, scene, play, scriptedGM } from "../engine/index.ts";
import { callableOpening, promptCharacterLimit, PromptBudgetError } from "../backend/ai/briefing.ts";
import { advance, fresh, restart, rewind } from "../backend/run.ts";

const [file, ...moves] = process.argv.slice(2);
const usage = 'Usage: node scripts/try-adventure.mjs adventure.json [--check-live] [--trace] "take kite" "slide bolt" south';

function parseDraft(source) {
  try {
    return JSON.parse(source);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    // The parser can quote draft text. Use only its numeric coordinates.
    let location = error.message.match(/\(line (\d+) column (\d+)\)$/)?.[0].slice(1, -1);
    if (!location && error.message === "Unexpected end of JSON input") {
      const lines = source.split(/\r\n|[\r\n]/);
      location = `line ${lines.length} column ${lines.at(-1).length + 1}`;
    }
    throw new Error(`Invalid JSON${location ? " at " + location : ""}. Check quotes, commas and closing brackets.`);
  }
}

function checkOpening(story, run, nextMove, step, trace) {
  const input = {
    text: nextMove === undefined ? "look" : nextMove.trim(),
    briefing: { ...briefing(story, run.state), playerName: run.playerName },
  };
  const history = run.history.slice(-3).map(({ input, reply, event }) => ({
    input, reply, ...(event?.drops && { drops: event.drops }),
  }));
  const location = input.briefing.scene.location;
  const when = nextMove === undefined ? (step === 1 ? "at the opening" : `after step ${step - 1}`) : `before step ${step}`;
  let prompt;
  try {
    prompt = callableOpening(input, history);
  } catch (error) {
    if (!(error instanceof PromptBudgetError)) throw error;
    throw new Error(
      `Live opening in ${JSON.stringify(location)} ${when} needs ${error.characters} characters ` +
      `after trimming (limit ${promptCharacterLimit}). Shorten the location description or reduce the details shown together.`,
    );
  }
  if (trace) {
    const actual = JSON.parse(prompt);
    console.log(JSON.stringify({ liveOpening: {
      step, location, characters: prompt.length, limit: promptCharacterLimit,
      historyEntries: actual.recent.length, inventoryComplete: actual.briefing.inventoryComplete,
    } }));
  }
}

let walkthroughStep;
try {
  if (!file) throw Error(usage);
  const flags = new Set();
  while (moves[0]?.startsWith("--")) {
    const flag = moves.shift();
    if (flag === "--") break;
    if (flag !== "--trace" && flag !== "--check-live") throw Error(usage);
    flags.add(flag);
  }
  const trace = flags.has("--trace");
  const checkLive = flags.has("--check-live");
  const story = parseDraft((await readFile(file, "utf8")).replace(/^\uFEFF/, ""));
  let run = fresh(story, "Tester");
  let firstBlocked;
  for (let index = 0; index <= moves.length; index++) {
    const text = moves[index];
    walkthroughStep = undefined;
    if (checkLive) checkOpening(story, run, text, index + 1, trace);
    if (index === 0) console.log(story.title, "·", scene(story, run.state).description);
    if (text === undefined) break;
    walkthroughStep = index + 1;
    const key = text.trim().toLowerCase();
    const action = ["undo", "restore", "restart"].includes(key) ? key : "submit";
    const command = {
      action,
      text,
      revision: run.revision,
      runId: run.runId,
      requestId: crypto.randomUUID(),
    };
    console.log("›", text);
    if (action !== "submit") {
      const next = action === "restart" ? restart(story, run, command) : rewind(story, run, command);
      if (!next) throw Error("No point available for " + key);
      run = next;
      console.log(scene(story, run.state).description);
      continue;
    }
    if (run.state.won || run.state.lost) throw Error("The game already ended before " + text);
    const turn = await play(story, run.state, text, scriptedGM);
    run = advance(story, run, command, turn);
    console.log(turn.reply);
    if (trace && turn.event) console.log(JSON.stringify({ step: walkthroughStep, ...turn.event }));
    if (["blocked", "clarify"].includes(turn.event?.outcome)) firstBlocked ??= walkthroughStep;
  }
  if (trace && !run.state.won && firstBlocked !== undefined)
    console.log(`The walkthrough did not win. First blocked or unclear step ${firstBlocked}.`);
  if (checkLive) console.log(`Live opening checks passed for ${moves.length + 1} states.`);
  console.log(JSON.stringify(scene(story, run.state), null, 2));
} catch (error) {
  console.error(walkthroughStep === undefined ? error.message : `Walkthrough step ${walkthroughStep} failed. ${error.message}`);
  process.exitCode = 1;
}
