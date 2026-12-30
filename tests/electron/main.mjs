import assert from "node:assert/strict";
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { app, BrowserWindow, protocol } from "electron";
import { createLocalGame } from "ai-adventure-kit/game-server";
import { pgliteStore } from "ai-adventure-kit/pglite";
import { testGM as send } from "./test-gm.mjs";

protocol.registerSchemesAsPrivileged([{
  scheme: "adventure", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
}]);

const log = text => appendFileSync(process.env.ADVENTURE_RESULT, text + "\n");

// Only the main process has access to the adventure files and GM.
async function play() {
  const folder = join(app.getAppPath(), "games", "thinking", "the-waiting-boat");
  const directory = join(app.getPath("userData"), "thinking");
  const store = await pgliteStore(directory);
  const window = new BrowserWindow({
    show: false,
    webPreferences: { partition: "thinking", sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  const page = window.webContents;
  const routes = page.session.protocol;
  routes.handle("adventure", createLocalGame(folder, { send, store }));
  page.setWindowOpenHandler(() => ({ action: "deny" }));
  page.on("will-navigate", (event, target) => {
    const url = new URL(target);
    if (url.protocol !== "adventure:" || url.host !== "game") event.preventDefault();
  });

  // Exercise the actual rendered controls.
  const evaluate = code => page.executeJavaScript(code);
  async function waitFor(condition, label) {
    for (let i = 0; i < 150; i++) {
      if (!page.isLoadingMainFrame() && await evaluate(condition)) return;
      await delay(100);
    }
    throw Error("Timed out waiting for " + label);
  }
  try {
    await window.loadURL("adventure://game/");
    await waitFor('!!document.querySelector(".card-copy button.primary")', "the starter");
    assert.equal(await evaluate('typeof require'), 'undefined');
    await evaluate('document.querySelector(".card-copy button.primary").click()');
    await waitFor('!!document.querySelector("#command:enabled")?.getClientRects().length', "input");
    assert.equal(await evaluate('document.querySelector(".player-prompt, .edit-player-name, #traveler-name")'), null);
    await evaluate('document.querySelector("#command").value = "look"');
    await evaluate('document.querySelector("#command-form").requestSubmit()');
    await waitFor('document.body.innerText.includes("The river glints.")', "the result");
    assert.equal(await evaluate("location.protocol"), "adventure:");
  } finally {
    routes.unhandle("adventure");
    window.destroy();
    await store.close();
  }

  const reopened = await pgliteStore(directory);
  try {
    const resume = createLocalGame(folder, { send, store: reopened });
    const state = await (await resume(new Request("adventure://game/api/thinking"))).json();
    assert.equal(state.game.history[0].reply, "The river glints.");
    log("Thinking play and reopen passed in Electron " + process.versions.electron);
  } finally {
    await reopened.close();
  }
}

// Keep the process running while reopening the save. A failed assertion must fail CI.
app.on("window-all-closed", () => {});
app.whenReady().then(async () => {
  log("Testing the packaged desktop app");
  assert.ok(app.isPackaged);
  await play();
  log("Desktop game passed");
  app.exit(0);
}).catch(error => {
  log(error.stack);
  app.exit(1);
});
