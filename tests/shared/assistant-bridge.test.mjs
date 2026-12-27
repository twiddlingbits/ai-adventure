import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import { callable } from "../../game-server/classic/ai/callable.ts";
import { defaultModel } from "../../game-server/providers/openai.ts";
import { gameMaster } from "../../game-server/thinking/game-master.mjs";
import { initialState, play } from "../../engine/classic/index.ts";
import { start, submit, undo } from "../../engine/thinking/session.mjs";
import { assistantBridge } from "../../toolkit/assistant.mjs";

// Use a different process for the coding assistant, just as in the CLI.
const cli = `
  import { assistantCommand } from "./toolkit/assistant.mjs";
  await assistantCommand(process.argv[1], process.argv.slice(2));
`;
function preview(t) {
  const dir = mkdtempSync(join(tmpdir(), "local-gm-"));
  const bridge = assistantBridge(dir);
  assert.equal(readFileSync(join(dir, ".ai-adventure", ".gitignore"), "utf8"), "*\n");
  t.after(() => {
    bridge.close();
    rmSync(dir, { recursive: true, force: true });
  });
  async function command(args, stdin) {
    const child = promisify(execFile)(process.execPath,
      ["--input-type=module", "-e", cli, dir, ...args], { timeout: 10_000, windowsHide: true });
    child.child.stdin.end(stdin);
    return JSON.parse((await child).stdout);
  }
  return {
    ...bridge, dir, command,
    files: () => readdirSync(join(dir, ".ai-adventure")).filter(name => name !== ".gitignore"),
    next: () => command(["next", "--wait"]),
    reply: answer => command(["reply"], JSON.stringify(answer)),
  };
}

test("Classic assistant calls receive fresh tools and rulings before the final narration", async t => {
  const { send, dir, command, next, reply, files } = preview(t);
  const gm = callable({ model: defaultModel, history: [], reserve: async () => {}, direct: send, localAssistant: true });
  const order = "Open the gate and walk south.";
  const pending = play(starter, initialState(starter), order, gm);
  const opening = await next();
  assert.equal(opening.format, "text");
  assert.match(opening.instructions, /Classic text adventure/);
  assert.equal(JSON.parse(opening.input[0].content).text, order);
  assert.ok(opening.tools.some(tool => tool.name === "attempt_action"));
  assert.doesNotMatch(JSON.stringify(opening), /gmSolution|prompt_cache_key/);
  await assert.rejects(reply({ id: opening.id, tool: "run", args: {} }), /offered tool/);
  const first = { id: opening.id, tool: "attempt_action", args: { verb: "open", targetId: "gate" } };
  const file = join(dir, ".ai-adventure", "answer.json");
  writeFileSync(file, "\uFEFF" + JSON.stringify(first));
  assert.deepEqual(await command(["reply", file]), { accepted: true });
  rmSync(file);
  const second = await next();
  assert.notEqual(second.id, opening.id);
  await assert.rejects(reply(first), /no longer pending/);
  assert.equal(second.input.at(-1).call_id, opening.id);
  const updated = JSON.parse(second.input.at(-1).output);
  assert.equal(updated.outcome, "succeeded");
  assert.equal(updated.briefing.routes[0].id, "south");
  await reply({ id: second.id, tool: "attempt_action", args: { verb: "move", targetId: "south" } });
  const last = await next();
  assert.equal(last.input.at(-1).call_id, second.id);
  const text = "The bolt slides back and you walk into the garden.";
  await reply({ id: last.id, text });
  const turn = await pending;
  assert.equal(turn.reply, text);
  assert.equal(turn.state.location, "garden");
  assert.equal(turn.state.properties["gate.open"], true);
  assert.equal(turn.event.action, "sequence");
  assert.deepEqual(files(), []);
});

test("Thinking assistant repairs notebook edits against the same private frame", async t => {
  const { send, next, reply, files } = preview(t);
  const module = "A brass bell hangs above the counter. Record whenever it rings.";
  const gm = gameMaster(module, defaultModel, send, { localAssistant: true });
  const starting = start(gm);
  const opening = await next();
  assert.deepEqual(JSON.parse(opening.input[2].content), {phase:"start", notebook:"", scene:null, recent:[]});
  await reply({ id: opening.id, json: { reply: "The shop is silent.", outcome: "playing", edits: [],
    scene: {location:"Shop",description:"A bell hangs over the counter.",objective:"Call for help.",
      inventory:[],exits:[],optionalObjectives:[]} } });
  const before = await starting;
  const move = { id: "one", text: "Ring the bell." };
  const pending = submit(before, move, gm);
  const first = await next();
  assert.equal(first.format, "json");
  assert.deepEqual(first.tools.map(tool=>tool.name), ["preview_edits","calculate"]);
  assert.equal(JSON.parse(first.input[1].content[0].text).module, module);
  assert.equal(JSON.parse(first.input[2].content).command, move.text);
  await assert.rejects(reply({ id: first.id, text: "Ding!" }), /json object/);
  const proposal = { reply: "A clear note rings out.", scene: null, outcome: "playing" };
  await reply({id:first.id,tool:"preview_edits",args:{edits:[{write:"Bell rung."}]}});
  const follow = await next();
  assert.deepEqual(JSON.parse(follow.input.at(-1).output),{notebook:"Bell rung."});
  await reply({ id: follow.id, json: { ...proposal, edits: [{ find: "silent", replace: "rang" }] } });
  const retry = await next();
  assert.deepEqual(retry.tools,[]);
  assert.deepEqual(retry.input.slice(0, 3), first.input);
  assert.match(JSON.parse(retry.input.at(-1).content).correction.reason, /No match/);
  await reply({ id: retry.id, json: { ...proposal, edits: [{ append: "Heard once." }] } });
  const after = await pending;
  assert.equal(after.memory, "Bell rung.\nHeard once.");
  assert.deepEqual(after.history, [{ text: move.text, reply: proposal.reply }]);
  assert.deepEqual(undo(after), before);
  assert.deepEqual(files(), []);
});

test("idle, duplicate, aborted and closed requests cannot answer a different move", async t => {
  const { send, close, next, command, reply, files } = preview(t);
  assert.equal(await command(["next"]), null);
  const body = JSON.stringify({ input: [{ role: "user", content: "Private." }] });
  const controller = new AbortController();
  const pending = send(body, controller.signal);
  const { id } = await next();
  controller.abort();
  await assert.rejects(pending, { name: "AbortError" });
  assert.deepEqual(files(), []);
  const other = send(body, new AbortController().signal);
  await assert.rejects(reply({ id, text: "Too late." }), /no longer pending/);
  const second = await next();
  const answers = ["Ready.", "Still waiting."].map(text => ({ id: second.id, text }));
  const results = await Promise.allSettled(answers.map(reply));
  assert.deepEqual(results.map(r => r.status).sort(), ["fulfilled", "rejected"]);
  const accepted = results.findIndex(r => r.status === "fulfilled");
  assert.match(results[1 - accepted].reason.message, /no longer pending/);
  assert.equal((await (await other).json()).output[0].content[0].text, answers[accepted].text);
  const last = send(body, new AbortController().signal);
  close();
  await assert.rejects(last, { name: "AbortError" });
  assert.deepEqual(files(), []);
});

test("only the local assistant gets extra time to answer", async t => {
  const deadlines = [];
  t.mock.method(Date, "now", () => 1_000);
  t.mock.method(AbortSignal, "timeout", ms => {
    deadlines.push(ms);
    return new AbortController().signal;
  });
  const reply = text => Response.json({ status: "completed", output: [
    { type: "message", role: "assistant", content: [{ type: "output_text", text }] },
  ] });
  for (const options of [{}, { localAssistant: true }]) {
    const gm = callable({
      ...options, model: defaultModel, history: [], reserve: async () => {},
      direct: async body => reply(JSON.parse(body).text
        ? JSON.stringify({ kind: "nudge", text: "Notice the bolt." }) : "A red kite."),
    });
    await play(starter, initialState(starter), "What is in the grass?", gm);
    await play(starter, initialState(starter), "hint", gm);
    const respond = gameMaster("A windy day.", defaultModel, async () =>
      reply(JSON.stringify({ reply: "A red kite.", outcome: "playing", edits: [], scene: {location:"Field",description:"A kite.",objective:"Catch it.",inventory:[],exits:[],optionalObjectives:[]} })), options);
    await start(respond);
    assert.deepEqual(deadlines.splice(0), options.localAssistant ? [900_000, 900_000, 900_000] : [17_000, 17_000, 45_000]);
  }
});
