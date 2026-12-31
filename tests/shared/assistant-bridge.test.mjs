import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { defaultModel } from "../../game-server/providers/openai.ts";
import { gameMaster } from "../../game-server/thinking/game-master.mjs";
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

test("Thinking assistant repairs notebook edits against the same private frame", async t => {
  const { send, dir, command, next, reply, files } = preview(t);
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
  assert.doesNotMatch(JSON.stringify(first), /prompt_cache_key/);
  assert.deepEqual(first.tools.map(tool=>tool.name), ["preview_edits","calculate"]);
  assert.equal(JSON.parse(first.input[1].content[0].text).module, module);
  assert.equal(JSON.parse(first.input[2].content).command, move.text);
  await assert.rejects(reply({ id: first.id, text: "Ding!" }), /json object/);
  await assert.rejects(reply({ id: first.id, tool: "run", args: {} }), /offered tool/);
  const proposal = { reply: "A clear note rings out.", scene: null, outcome: "playing" };
  const edit = {id:first.id,tool:"preview_edits",args:{edits:[{write:"Bell rung."}]}};
  const file = join(dir, ".ai-adventure", "answer.json");
  writeFileSync(file, "\uFEFF" + JSON.stringify(edit));
  assert.deepEqual(await command(["reply", file]), { accepted: true });
  rmSync(file);
  const follow = await next();
  assert.notEqual(follow.id, first.id);
  await assert.rejects(reply(edit), /no longer pending/);
  assert.equal(follow.input.at(-1).call_id, first.id);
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
  await assert.rejects(reply({ id, json: { reply: "Too late." } }), /no longer pending/);
  const second = await next();
  const answers = ["Ready.", "Still waiting."].map(reply => ({ id: second.id, json: { reply } }));
  const results = await Promise.allSettled(answers.map(reply));
  assert.deepEqual(results.map(r => r.status).sort(), ["fulfilled", "rejected"]);
  const accepted = results.findIndex(r => r.status === "fulfilled");
  assert.match(results[1 - accepted].reason.message, /no longer pending/);
  assert.deepEqual(JSON.parse((await (await other).json()).output[0].content[0].text), answers[accepted].json);
  const last = send(body, new AbortController().signal);
  close();
  await assert.rejects(last, { name: "AbortError" });
  assert.deepEqual(files(), []);
});

test("a paused gm next reader skips a reply accepted and cleaned up by the preview", async t => {
  const { send, next, reply, files, dir } = preview(t);
  const pending = send(JSON.stringify({input:"first"}));
  const first = await next();
  // Pause only this reader between reading request.json and checking the claim.
  // The preview and the other CLI processes use the normal filesystem.
  const pause = `
    import fs from "node:fs";
    import { syncBuiltinESMExports } from "node:module";
    const read = fs.readFileSync;
    fs.readFileSync = function(file, ...args) {
      const data = read(file, ...args);
      if (typeof file === "string" && file.endsWith("request.json")) {
        fs.readFileSync = read;
        syncBuiltinESMExports();
        fs.writeSync(2,"reader-paused");
        read(0);
      }
      return data;
    };
    syncBuiltinESMExports();
  `;
  const reader = promisify(execFile)(process.execPath,
    ["--input-type=module", "-e", pause + cli, dir, "next", "--wait"],
    {timeout: 15_000, windowsHide:true});
  t.after(() => reader.child.stdin.end());
  const paused = new Promise(resolve => {
    let stderr = "";
    reader.child.stderr.on("data", chunk => {
      stderr += chunk;
      if (stderr.includes("reader-paused")) resolve();
    });
  });
  await Promise.race([paused, reader.then(() => assert.fail("reader did not pause"))]);
  await reply({id:first.id, json:{reply:"Answered."}});
  await pending;
  assert.deepEqual(files(),[]);
  const more = send(JSON.stringify({input:"second"}));
  const second = await next();
  reader.child.stdin.end();
  const result = JSON.parse((await reader).stdout);
  await reply({id:second.id,json:{reply:"Done."}});
  await more;
  assert.equal(result.id,second.id);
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
    const respond = gameMaster("A windy day.", defaultModel, async () =>
      reply(JSON.stringify({ reply: "A red kite.", outcome: "playing", edits: [], scene: {location:"Field",description:"A kite.",objective:"Catch it.",inventory:[],exits:[],optionalObjectives:[]} })), options);
    const opening = await start(respond);
    await submit(opening, { id: "one", text: "Look" }, respond);
    assert.deepEqual(deadlines.splice(0), options.localAssistant ? [900_000, 900_000] : [45_000, 45_000]);
  }
});
