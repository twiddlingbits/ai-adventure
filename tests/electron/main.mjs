import assert from "node:assert/strict";
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { app, BrowserWindow } from "electron";
import { startPreview } from "@twiddlingbits/ai-adventure";
import { testGM } from "./test-gm.mjs";

const log = text => appendFileSync(process.env.ADVENTURE_RESULT, text + "\n");

// Only the main process has access to the adventure files and GM.
async function play(engine) {
  const folder = join(app.getAppPath(), "games", engine, engine);
  const { url, close } = await startPreview(folder, { send: testGM(engine) });
  const window = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
  });
  const page = window.webContents;
  page.setWindowOpenHandler(() => ({ action: "deny" }));
  page.on("will-navigate", (event, target) => {
    if (new URL(target).origin !== url) event.preventDefault();
  });

  // Exercise the actual rendered controls, including Classic's page change.
  const evaluate = code => page.executeJavaScript(code);
  async function waitFor(condition, label) {
    for (let i = 0; i < 150; i++) {
      if (!page.isLoadingMainFrame() && await evaluate(condition)) return;
      await delay(100);
    }
    throw Error(engine + " timed out waiting for " + label);
  }
  try {
    await window.loadURL(url);
    await waitFor('!!document.querySelector(".card-copy button.primary")', "the starter");
    assert.equal(await evaluate('typeof require'), 'undefined');
    await evaluate('document.querySelector(".card-copy button.primary").click()');
    await waitFor('!!document.querySelector("dialog[open] .accept-name")', "the name prompt");
    await evaluate('document.querySelector(".accept-name").click()');
    await waitFor('!!document.querySelector("#command:enabled")?.getClientRects().length', "input");
    const command = engine === "classic" ? "take kite" : "look";
    await evaluate('document.querySelector("#command").value = ' + JSON.stringify(command));
    await evaluate('document.querySelector("#command-form").requestSubmit()');
    await waitFor(engine === "classic"
      ? 'document.querySelector("#inventory").innerText.includes("Kite")'
      : 'document.body.innerText.includes("The river glints.")', "the result");
    log(engine + " passed in Electron " + process.versions.electron);
  } finally {
    window.destroy();
    await close();
  }
}

// Keep the process running between games. A failed assertion must fail CI.
app.on("window-all-closed", () => {});
app.whenReady().then(async () => {
  log("Testing the packaged desktop app");
  assert.ok(app.isPackaged);
  for (const engine of ["classic", "thinking"]) await play(engine);
  log("Both games passed");
  app.exit(0);
}).catch(error => {
  log(error.stack);
  app.exit(1);
});
