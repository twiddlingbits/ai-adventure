// Optional integration test. Install the locally built reference package first.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createHostControls, apiVersion } from "universal-adventure-interface";
import { createTerminalHost } from "universal-adventure-interface/terminal";
import { engine } from "../../api/engine.ts";
import { game, services } from "./ferry.mjs";

test("shared controls use exactly one session per journey and no model replay", async () => {
  let calls = 0;
  const createSession = () => engine.createSession(game,{callLanguageModel(request) {
    calls++;
    return services.callLanguageModel(request);
  }});
  assert.equal(engine.apiVersion,apiVersion);
  const controls = createHostControls(await createSession(),{createSession});
  const send = text => controls.submit({kind:"line",text});
  await controls.session.start();
  await send("take spoon");
  await send("signal the captain");
  await controls.save("question");
  await send("strike bell");
  const after = controls.session.getPlayerView();
  assert.match((await controls.undo()).parts[0].text,/signal her/);
  await controls.redo();
  assert.deepEqual(controls.session.getPlayerView(),after);
  assert.match((await controls.load("question")).parts[0].text,/signal her/);
  assert.equal(calls,4);
  await controls.restart();
  assert.equal(calls,5);
  assert.equal(controls.session.getPlayerView().turn,0);
  assert.equal(controls.canUndo,false);
  controls.session.close();
});

test("reference terminal checks services before starting",async () => {
  const session = await engine.createSession(game,services);
  assert.throws(()=>createTerminalHost(session,{mode:"plain"}),/ai/);
  const host = createTerminalHost(session,{mode:"plain",services});
  try {
    assert.match((await host.start()).text,/RING FOR SERVICE/);
    assert.match((await host.input("take spoon")).text,/wooden spoon/i);
    assert.match((await host.input(":undo")).text,/Move undone/);
  } finally { host.close(); }
});

test("attaching a fresh terminal displays the restored question once, without starting", async () => {
  const old = await engine.createSession(game,services);
  await old.start();
  await old.submit({kind:"line",text:"signal the captain"});
  const resume = old.snapshot();
  old.close();
  const never = {callLanguageModel:async () => assert.fail("restore called the model")};
  const host = createTerminalHost(await engine.createSession(game,never),{mode:"plain",services:never,resume});
  try {
    const entry = await host.start();
    assert.equal(entry.text.match(/How do you want to signal her/g)?.length,1);
    assert.doesNotMatch(entry.text,/RING FOR SERVICE/);
  } finally { host.close(); }
});
