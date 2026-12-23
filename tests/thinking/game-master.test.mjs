import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { gameMaster } from "../../game-server/thinking/game-master.mjs";
import { fresh, submit, undo } from "../../engine/thinking/session.mjs";
import { loadModule, openingForPlayer } from "../../game-server/thinking/story-modules.mjs";
import { verifiedTransport } from "../../game-server/providers/meter.mjs";
import cases from "../../examples/thinking/bell-in-the-fog/tests/normal.json" with { type: "json" };
import { openAIModel } from "../../game-server/providers/openai.ts";
import { localModel, thinkingModel } from "../../game-server/providers/local-model.mjs";

const moduleText = loadModule('bell');
const action = {id:"one", text:"Take the rope."};
const message = (memory, reply = "You lift the coil.", outcome = "playing") => ({
  type:"message", role:"assistant", content:[{type:"output_text", text:JSON.stringify({edits:memory ? [{write:memory}] : [],reply,outcome,scene:null})}],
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
  const frame = {...JSON.parse(body.input[1].content[0].text), ...JSON.parse(body.input[2].content)};
  assert.equal(frame.module, moduleText);
  assert.deepEqual(Object.keys(frame).sort(), ["command", "module", "notebook", "recent", "scene"]);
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
    assert.equal(body.input.length, 3);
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

test("Thinking reuses only the instructions and story across plays and changes keys on revision", async () => {
  async function request(module, turn) {
    let body;
    const respond = gameMaster(module, "test", json => {
      body = JSON.parse(json);
      return reply(message(null));
    });
    await respond(turn);
    return body;
  }
  const turn = {memory:"Private A", recent:[{text:"A",reply:"A's response"}], text:"A's command"};
  const first = await request(moduleText, turn);
  const other = await request(moduleText, {memory:"Private B", recent:[], text:"B's command"});
  const revised = await request(moduleText + "\nNew ending.", turn);
  assert.deepEqual(first.prompt_cache_options, {mode:"explicit", ttl:"30m"});
  assert.match(first.prompt_cache_key, /^thinking-[a-f0-9]{32}$/);
  assert.equal(first.prompt_cache_key, other.prompt_cache_key);
  assert.notEqual(first.prompt_cache_key, revised.prompt_cache_key);
  assert.deepEqual(first.input.slice(0, 2), other.input.slice(0, 2));
  assert.equal(first.instructions, undefined);
  assert.equal(first.input[0].role, "developer");
  assert.match(first.input[0].content, /Send only JSON/);
  assert.deepEqual(first.input[1], {role:"user",content:[
    {type:"input_text",text:JSON.stringify({module:moduleText}),prompt_cache_breakpoint:{mode:"explicit"}},
  ]});
  assert.deepEqual(first.input[2], {role:"user",content:JSON.stringify({
    notebook:turn.memory, scene:null, recent:turn.recent, command:turn.text,
  })});
  assert.deepEqual(first.text.format, {type:"json_object"});
  assert.doesNotMatch(JSON.stringify(first), /Respond in JSON\./);
  assert.doesNotMatch(JSON.stringify(other), /Private A|A's command|A's response/);
});

test("explicit cache receipts must account for every write before returning a reply", async t => {
  const dir = mkdtempSync(join(tmpdir(), "thinking-cache-"));
  t.after(() => rmSync(dir, { recursive:true }));
  const model = "gpt-6.1-terra";
  const body = JSON.stringify({model, store:false, service_tier:"default", max_output_tokens:128,
    prompt_cache_options:{mode:"explicit",ttl:"30m"}});
  const good = {cached_tokens:0, cache_write_tokens:2500,
    cache_write_tokens_details:{ttl_30m_tokens:2500,ttl_12h_tokens:0}};
  let details;
  t.mock.method(globalThis, "fetch", async () => Response.json({
    model, service_tier:"default", usage:{input_tokens:3000,output_tokens:100,input_tokens_details:details},
  }));
  const meter = localModel({OPENAI_API_KEY:"test"}, model, dir);
  try {
    const charges = [];
    const send = () => verifiedTransport(meter, entry => charges.push(entry))(body);
    details = good;
    await send();
    assert.equal(charges.at(-1).micros, 4125);
    details = {...good, cached_tokens:2500, cache_write_tokens:0,
      cache_write_tokens_details:{ttl_30m_tokens:0, ttl_12h_tokens:0}};
    await send();
    assert.equal(charges.at(-1).micros, 1125);
    for (details of [undefined, null, {...good,cached_tokens:null}, {...good,cache_write_tokens:0},
      {...good,cache_write_tokens_details:{ttl_30m_tokens:2500}}, {...good,cached_tokens:501}]) {
      await assert.rejects(send(), /Unverified/);
      assert.equal(charges.at(-1).reserved, true);
    }
  } finally {
    meter.close();
  }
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
    env:{ ...process.env, OPENAI_API_KEY:"" }, input:":scene\n:quit\n", encoding:"utf8",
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
