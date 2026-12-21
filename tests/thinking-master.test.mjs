import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { gameMaster } from "../experiments/thinking/master.mjs";
import { fresh, submit, undo } from "../experiments/thinking/session.mjs";
import { applyEdit } from "../experiments/thinking/edit.mjs";
import { moduleText, openingForPlayer, verifiedTransport } from "../experiments/thinking/live.mjs";
import { cases, claims, stress, cargoIntact } from "../experiments/thinking/cases.mjs";
import { openAIModel } from "../backend/ai/openai.ts";
import { thinkingModel } from "../scripts/local-model.mjs";

const action = {id:"one", text:"Take the rope."};
const message = (memory, reply = "You lift the coil.", outcome = "playing") => ({
  type:"message", role:"assistant", content:[{type:"output_text", text:JSON.stringify({memory, reply, outcome})}],
});
const edit = (find, replace, name = "edit_notebook") => ({
  type:"function_call", call_id:"tool1", name, arguments:JSON.stringify({find, replace}),
});
const reply = (...output) => Response.json({status:"completed", output});
const master = (send, mode = "rewrite") => gameMaster(moduleText, "test", (json, signal) => {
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
}, mode);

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

test("stateless edit shows exact readback, preserves the cargo and commits once", async () => {
  const session = {...fresh(), memory:stress.memory};
  const patch = edit("Coil on ground.", "Coil held.");
  const expected = stress.memory.replace("Coil on ground.", "Coil held.");
  let calls = 0;
  const respond = master((body, frame) => {
    assert.equal(frame.notebook, stress.memory);
    if (++calls === 1) {
      assert.equal(body.tools[0].name, patch.name);
      return reply(patch);
    }
    assert.equal(body.tools, undefined);
    assert.deepEqual(body.input[1], patch);
    assert.equal(body.input[2].call_id, patch.call_id);
    assert.deepEqual(JSON.parse(body.input[2].output), {notebook:expected});
    return reply(message(null));
  }, "edit");
  const next = await submit(session, action, respond);
  assert.equal(next.memory, expected);
  assert.ok(cargoIntact(next.memory));
  assert.ok(!cargoIntact(next.memory.replace(claims[0], claims[0] + "1")));
  assert.ok(!cargoIntact(next.memory + "\n" + claims[1]));
  assert.equal(next.history.length, 1);
  assert.deepEqual(undo(next), session);
  assert.equal(await submit(next, action, respond), next);
  assert.equal(calls, 2);
});

test("a small edit is literal, unique, bounded and may start a new notebook", () => {
  const apply = (s, find, replace) => applyEdit(s, {name:"edit_notebook", args:{find,replace}});
  assert.equal(apply("", "", "At school\n").notebook, "At school");
  assert.equal(apply("one", "", "two").notebook, "one\ntwo");
  assert.equal(apply("a.*b", ".*", "$&").notebook, "a$&b");
  assert.ok(apply("aaa", "aa", "x").error);
  assert.ok(apply("a", "a", "").error);
  assert.ok(apply("a".repeat(4000), "", "b").error);
  assert.ok(apply("", "", "a".repeat(1001)).error);
});

test("one correction can repair an unmatched passage without spending a story step", async () => {
  const queue = [edit("missing","rope"), edit("","Has coil."), message(null)];
  const next = await submit(fresh(), action, master(body => {
    if (queue.length === 2) assert.ok(JSON.parse(body.input.at(-1).output).error);
    return reply(queue.shift());
  }, "edit"));
  assert.equal(next.memory, "Has coil.");
  assert.equal(next.history.length, 1);
  assert.equal(queue.length, 0);
});

test("malformed, stalled, truncated or unsolicited results never publish partial edits", async () => {
  const patch = edit("", "Has coil.");
  for (const queue of [
    [reply(edit("","X","other"))], [reply(patch,patch)], [reply(patch),reply(patch)],
    [reply(patch),reply(message("overwrite"))], [reply(edit("x","x")), reply(message(null))],
    [reply(edit("x","x")), reply(edit("x","x"))],
    [reply(patch), Response.json({status:"incomplete", incomplete_details:{reason:"max_output_tokens"}})],
    [reply(patch), Response.json({}, {status:503})], [reply(patch), reply({ ...message(null), content:[{type:"output_text",text:"{"}] })],
    [reply(patch), new Error("timeout")],
  ]) {
    const start = fresh();
    const run = master(() => {
      const answer = queue.shift();
      if (answer instanceof Error) throw answer;
      return answer;
    }, "edit");
    await assert.rejects(submit(start, action, run));
    assert.deepEqual(start, fresh());
  }
  await assert.rejects(submit(fresh(), action, master(() => reply(patch))));
  assert.throws(() => gameMaster("a".repeat(12001), "test", () => {}));
  assert.throws(() => master(() => {}, "unknown"));
  assert.throws(() => thinkingModel({}, "bogus"));
  assert.throws(() => openAIModel("gpt-6.3-astra"));
});

test("local player sees only the public opening and may quit without spending", t => {
  assert.throws(() => openingForPlayer(moduleText.replace("## Private directions", "Notes")));
  const cwd = mkdtempSync(join(tmpdir(), "thinking-cli-"));
  t.after(() => rmSync(cwd, { recursive:true }));
  const result = spawnSync(process.execPath, [resolve("experiments/thinking/play.mjs"),"terra"], { cwd,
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
  assert.deepEqual(charges.map(c => c.micros), [8000,8000]);
});
