import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const client = new URL("../../deploy/client/", import.meta.url);

async function page(name) {
  const html = await readFile(new URL(name, client), "utf8");
  const scripts = [];
  for (const [, path] of html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="\/([^"]+)"/g)) {
    const asset = new URL(path, client);
    assert.ok(asset.href.startsWith(client.href));
    const file = await readFile(asset);
    assert.ok(file.length, path);
    if (path.endsWith(".js")) scripts.push(file.toString());
  }
  assert.match(html, /rel="icon" href="\/take-a-lantern\.svg"/);
  assert.ok(scripts.length, name);
  return { html, code: scripts.join("\n") };
}

test("the guest picker opens both engines and uses the hosted illustration route", async () => {
  const menu = await page("index.html");
  const classic = await page("classic.html");
  assert.match(menu.html, /Thinking Adventures[\s\S]*Classic Adventures/);
  assert.match(menu.code, /\/classic\.html\?story=/);
  assert.match(menu.code, /\/api\/thinking\?/);
  assert.match(menu.code, /\/catalog\.json/);
  assert.match(classic.code, /\/#adventures/);
  for (const { code } of [menu, classic]) {
    assert.match(code, /\/api\/game/);
    assert.match(code, /OpenAI receives.*Turn Zero.*30 days/);
  }
});

test("the test filter and local storage notices stay in the local preview", async () => {
  const source = await readFile(new URL("../../web/thinking/index.html", import.meta.url), "utf8");
  assert.match(source, /id="library-filter"[\s\S]*Test \+ catalog/);
  const { html, code } = await page("index.html");
  assert.doesNotMatch(html + code, /library-filter|Local preview|Test \+ catalog|playtest log|local spending|\/api\/thinking\/images\//);
});
