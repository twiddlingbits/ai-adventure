import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { gameMaster } from "../../backend/thinking/game-master.mjs";
import { fresh, submit, undo } from "../../engine/thinking/session.mjs";
import { loadModule, openingForPlayer } from "../../backend/thinking/story-modules.mjs";
import { verifiedTransport } from "../../backend/shared/meter.mjs";
import { cases } from "./cases/bell-in-the-fog.mjs";
import { openAIModel } from "../../backend/shared/openai.ts";
import { thinkingModel } from "../../backend/shared/local-model.mjs";

const moduleText = loadModule('bell');
const action = {id:"one", text:"Take the rope."};
const message = (memory, reply = "You lift the coil.", outcome = "playing") => ({
  type:"message", role:"assistant", content:[{type:"output_text", text:JSON.stringify({edits:memory ? [{write:memory}] : [],reply,outcome})}],
});
const edit = (find, replace, name = "edit_notebook") => ({
  type:"function_call", call_id:"tool1", name, arguments:JSON.stringify({find, replace}),
});
const reply = (...output) => Response.json({status:"completed", output});
const master = send => gameMaster(moduleText, "test", (json, signal) => {
  const body = JSON.parse(json);
  assert.equal(body.store, false);
  assert.equal(body.service_tier, "default");
  assert.equal(body.reasoning.effort, "low");
  assert.equal(body.max_output_tokens, 1024);
  assert.ok(signal instanceof AbortSignal);
  const initial = body.input[0].content;
  const frame = JSON.parse(initial.slice(initial.indexOf("{")));
  assert.equal(frame.module, moduleText);
  assert.deepEqual(Object.keys(frame).sort(), ["command", "module", "notebook", "recent"]);
  assert.ok(frame.recent.length <= 2);
  return send(body, frame);
});

test("Thinking rehearsal follows an ordinary rescue with the entire module each time", async () => {
  const example = [
    ["Player has rope.", "You pick up the rope."],
    ["Player and rope at steps.", "You cross by the rail."],
    ["Neri agrees. Player and rope at steps.", "Neri takes the other end."],
    ["Neri home. Rope shared.", "She points out the snag, leads you round it, and steps ashore."],
  ];
  let state = fresh(), i = 0;
  const respond = master((body, frame) => {
    assert.equal(body.tools, undefined);
    assert.equal(body.input.length, 1);
    assert.equal(frame.notebook, example[i-1]?.[0] ?? "");
    assert.equal(frame.command, cases.handhold.moves[i]);
    assert.deepEqual(frame.recent, state.history.slice(-2));
    return reply(message(...example[i++], i === 4 ? "won" : "playing"));
  });
  for (const text of cases.handhold.moves) state = await submit(state, {id:String(i), text}, respond);
  assert.equal(state.outcome, "won");
  assert.equal(state.history.length, 4);
  assert.equal(undo(state).memory, example[2][0]);
});

test("unsolicited tools never execute", async()=>{
  const patch=edit("","X");
  await assert.rejects(submit(fresh(), action, master(() => reply(patch))));
  assert.throws(() => gameMaster("a".repeat(12001), "test", () => {}));
  assert.throws(() => thinkingModel({}, "bogus"));
  assert.throws(() => openAIModel("gpt-6.3-astra"));
});

test("local player sees only the public opening and may quit without spending", t => {
  assert.throws(() => openingForPlayer(moduleText.replace("## Private directions", "Notes")));
  const cwd = mkdtempSync(join(tmpdir(), "thinking-cli-"));
  t.after(() => rmSync(cwd, { recursive:true }));
  const result = spawnSync(process.execPath, [resolve("scripts/thinking/play.mjs"),"terra"], { cwd,
    env:{ ...process.env, OPENAI_API_KEY:"" }, input:":quit\n", encoding:"utf8",
  });
  assert.equal(result.status, 0);
  assert.deepEqual(readdirSync(cwd), []);
  assert.match(result.stdout, /Fog has swallowed/);
  assert.doesNotMatch(result.stdout, /Private directions|frayed/);
});

test("a lost response still reports the reservation and cannot generate a free retry", async () => {
  const charges = [];
  const transport = record => async lost => {
    record({reserved:true, micros:8000});
    if (lost) throw Error("connection lost");
    return reply(message(null));
  };
  const send = verifiedTransport({ transport }, r => charges.push(r));
  await assert.rejects(send(true), /connection lost/);
  await assert.rejects(send(false), /Unverified receipt/);
  assert.deepEqual(charges.map(c => c.micros), [8000]);
});
