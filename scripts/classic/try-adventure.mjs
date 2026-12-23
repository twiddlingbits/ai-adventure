// Local disposable play. Read JSON as data. No model, server or saved sessions.
import { readFile, readdir, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { validateAdventure } from "../../engine/classic/format/adventure.ts";
import { briefing, scene } from "../../engine/classic/index.ts";
import { callableOpening, promptCharacterLimit, PromptBudgetError } from "../../game-server/classic/ai/briefing.ts";
import { recent, replay, requestCharacterLimit } from "./replay.mjs";
import { references } from "./references.mjs";
import { createHash } from "node:crypto";

const [file, ...moves] = process.argv.slice(2);
const usage = "Usage: npm run test:adventure -- <classic-adventure-folder>\n" +
  "   or: node scripts/classic/try-adventure.mjs adventure.json --references <id>\n" +
  "   or: node scripts/classic/try-adventure.mjs adventure.json [--case file.json] [--check-live] [--trace] [--next | --append reply.json --out next-case.json]";

function coordinates(source, offset) {
  const lines = source.slice(0, offset).split(/\r\n|[\r\n]/);
  return "line " + lines.length + " column " + (lines.at(-1).length + 1);
}

// V8 sometimes quotes the source around a closing bracket instead of giving its position.
function trailingComma(source, position) {
  let quoted = false;
  let previous = -1;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted && char === "\\") {
      i++;
      continue;
    }
    if (char === '"') quoted = !quoted;
    if (quoted || /[ \t\r\n]/.test(char)) continue;
    if ((char === "]" || char === "}") && source[previous] === "," && (!position || i === Number(position)))
      return coordinates(source, previous);
    previous = i;
  }
}

function parseDraft(source) {
  try {
    return JSON.parse(source);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    // The parser can quote draft text. Use only its numeric coordinates.
    const [, position, location] = error.message.match(/(?:at position (\d+) )?\((line \d+ column \d+)\)$/) ?? [];
    const comma = trailingComma(source, position);
    if (comma) {
      const where = location ? " at " + comma : "";
      throw new Error("Invalid JSON at " + (location ?? comma) + ". Remove the trailing comma" + where + ".");
    }
    const where = error.message === "Unexpected end of JSON input" ? coordinates(source, source.length) : location;
    throw new Error(`Invalid JSON${where ? " at " + where : ""}. Check quotes, commas and closing brackets.`);
  }
}

function checkOpening(story, run, nextMove, step, trace) {
  const input = {
    text: nextMove === undefined ? "look" : nextMove.trim(),
    briefing: { ...briefing(story, run.state), playerName: run.playerName },
  };
  const history = recent(run);
  const location = input.briefing.scene.location;
  const when = nextMove === undefined ? (step === 1 ? "at the opening" : `after step ${step - 1}`) : `before step ${step}`;
  let prompt;
  try {
    prompt = callableOpening(input, history);
  } catch (error) {
    if (!(error instanceof PromptBudgetError)) throw error;
    throw new Error(
      `Live opening estimate in ${JSON.stringify(location)} ${when} needs ${error.characters} characters ` +
      `after trimming (limit ${promptCharacterLimit}). Shorten the location description or reduce the details shown together.`,
    );
  }
  if (trace) {
    const actual = JSON.parse(prompt);
    console.log(JSON.stringify({ liveOpeningEstimate: {
      step, location, characters: prompt.length, limit: promptCharacterLimit,
      historyEntries: actual.recent.length, inventoryComplete: actual.briefing.inventoryComplete,
    } }));
  }
}

async function readJson(path, limit) {
  if ((await stat(path)).size > limit) throw Error("File exceeds " + limit + " bytes");
  return parseDraft((await readFile(path, "utf8")).replace(/^\uFEFF/, ""));
}

async function rehearse(story, draft, appendPath, outputPath) {
  const { pending, step, number } = await replay(story, draft, { rehearse: true });
  if (!pending) {
    if (appendPath) throw Error("Case is already complete");
    console.log(JSON.stringify({ complete: true }));
    return;
  }
  // Bind replies to this local edit, including prior actions that have rolled out of history.
  const key = createHash("sha256").update(JSON.stringify([story, draft, step, number, pending])).digest("hex");
  if (!appendPath) {
    console.log(JSON.stringify({ key, step, number, request: pending }));
    return;
  }
  const answer = await readJson(appendPath, 16384);
  if (answer?.key !== key || !answer.reply) throw Error("Stale or missing reply. Run --next again.");
  (draft.turns[step - 1].replies ??= []).push(answer.reply);
  draft.revision = (draft.revision ?? 0) + 1;
  const next = await replay(story, draft, { rehearse: true });
  const data = JSON.stringify(draft, null, 2) + "\n";
  if (Buffer.byteLength(data) > 1_000_000) throw Error("Case too large");
  await writeFile(outputPath, data, {flag: "wx"});
  console.log(JSON.stringify({ complete: !next.pending }));
}

async function testFolder(directory) {
  const sources = await readdir(directory, { withFileTypes: true });
  const source = sources.find(file => file.name === "adventure.json") ??
    sources.find(file => file.name === "starter.json");
  if (!source?.isFile()) throw Error("Expected a Classic source folder containing adventure.json or starter.json.");
  const adventure = await readJson(join(directory, source.name), 4_000_000);
  validateAdventure(adventure);
  const tests = join(directory, "tests");
  const info = sources.find(file => file.name === "tests");
  if (info && !info.isDirectory()) throw Error("Expected a regular tests directory in " + directory);
  const entries = info ? await readdir(tests, { withFileTypes: true }) : [];
  const cases = entries.filter(entry => entry.isFile() && entry.name.endsWith(".case.json"))
    .map(entry => entry.name).sort();
  if (!cases.length) throw Error("No Classic cases in " + directory + ". Add tests/win.case.json.");
  for (const name of cases) {
    try {
      const draft = await readJson(join(tests, name), 1_000_000);
      if (draft?.turns?.length === 0) throw Error("Add at least one turn.");
      await replay(adventure, draft);
      console.log("Passed " + name + " (" + draft.turns.length + " turns)");
    } catch (error) {
      throw Error(name + ": " + error.message);
    }
  }
}

async function main() {
  if (file === "--help" || file === "-h") return console.log(usage);
  if (file === "--tests" && moves.length === 1) return testFolder(moves[0]);
  if (file === "--tests") throw Error(usage);
  if (!file) throw Error(usage);
  const options = new Map();
  while (moves.length) {
    const flag = moves.shift();
    if (options.has(flag)) throw Error(usage);
    if (["--case", "--append", "--out", "--references"].includes(flag) && moves[0] && !moves[0].startsWith("--")) options.set(flag, moves.shift());
    else if (["--trace", "--check-live", "--next"].includes(flag)) options.set(flag, true);
    else throw Error(usage);
  }
  if (options.has("--append") !== options.has("--out")) throw Error(usage);
  if (options.has("--references") && options.size !== 1) throw Error(usage);
  const trace = options.has("--trace");
  const checkLive = options.has("--check-live");
  const story = await readJson(file, 4_000_000);
  const draft = options.has("--case") ? await readJson(options.get("--case"), 1_000_000) : { version: 1, turns: [] };
  if (options.has("--references")) {
    console.log(JSON.stringify(references(story, options.get("--references")), null, 2));
  } else if (options.has("--next") || options.has("--append")) {
    if (!options.has("--case") || trace || checkLive || (options.has("--next") && options.has("--append"))) throw Error(usage);
    await rehearse(story, draft, options.get("--append"), options.get("--out"));
  } else {
    let firstBlocked;
    let largest;
    let firstOversize;
    const measured = checkLive || trace;
    const describe = ({ step, number, characters, sent }) =>
      `step ${step}, request ${number}, ${characters} characters${sent ? "" : " (unsent)"}`;
    let output = 0;
    const print = line => {
      output += line.length;
      if (output > 4_000_000) throw Error("Output too large. Shorten the case or omit --trace.");
      console.log(line);
    };
    const { run } = await replay(story, draft, {
      before(run, text, step) {
        if (checkLive) checkOpening(story, run, text, step, trace);
        if (step === 1) print(story.title + " · " + scene(story, run.state).description);
      },
      after({ step, turn, result, report }) {
        const label = turn.text ?? turn.control ?? turn.steps?.map(step => step.verb).join(", ");
        print("› " + label + " [wording not checked]");
        print(result.reply);
        if (trace) {
          print(JSON.stringify({ step, ...result.event, sizes: report.sizes }));
          const stop = report.stop ?? report.results.at(-1)?.stop;
          if (report.mechanics) {
            print(JSON.stringify({ mechanicsSteps: report.results.map(({ result }, index) => ({
              ...turn.steps[index], outcome: result?.outcome, performedCount: result?.performedCount,
            })), stop }));
          } else {
            print(JSON.stringify({ modelRequests: report.requests, recordedReplies: turn.replies ?? [],
              stop, diagnostics: report.diagnostics }));
          }
        }
        if (["blocked", "clarify"].includes(result.event?.outcome)) firstBlocked ??= step;
      },
      onRequests: measured ? (step, requests) => {
        for (const request of requests) {
          if (!largest || request.characters > largest.characters) largest = { step, ...request };
          if (!firstOversize && request.characters > requestCharacterLimit) firstOversize = { step, ...request };
        }
      } : undefined,
    }).finally(() => {
      if (!measured) return;
      if (largest) print(`Serialized model requests measured. Largest at ${describe(largest)}. Limit ${requestCharacterLimit}.`);
      if (firstOversize) print(`First oversized model request at ${describe(firstOversize)}.`);
    });
    if (trace && !run.state.won && firstBlocked !== undefined)
      print("The walkthrough did not win. First blocked or unclear step " + firstBlocked + ".");
    if (checkLive) {
      print("Live opening estimates passed for " + (draft.turns.length + 1) + " states.");
      if (!largest) print("No serialized model requests measured.");
    }
    print(JSON.stringify(scene(story, run.state), null, 2));
  }
}

await main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
