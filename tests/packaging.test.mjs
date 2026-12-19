import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { relative, resolve, sep } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const deploy = new URL("../deploy/", import.meta.url);

test("the built website loads its entry script from the public client folder", async () => {
  const client = new URL("client/", deploy);
  const html = await readFile(new URL("index.html", client), "utf8");
  const entry = html.match(/<script\b[^>]*\bsrc="\/([^"]+)"/)?.[1];
  assert.ok(entry, "Missing Vite entry script");
  const script = new URL(entry, client);
  assert.ok(script.href.startsWith(client.href));
  assert.ok((await readFile(script)).length > 0);
});

test("only intended API handlers are packaged as Turn Zero functions", async () => {
  const functions = fileURLToPath(new URL("functions/", deploy));
  const files = await readdir(functions, { recursive: true, withFileTypes: true });
  const routes = files
    .filter((entry) => !entry.isDirectory())
    .map((entry) => relative(functions, resolve(entry.parentPath, entry.name)).split(sep).join("/"))
    .sort();
  assert.deepEqual(routes, ["api/game.js", "api/health.js"]);
});

test("the compiled health endpoint supports GET and HEAD", async () => {
  const { default: health } = await import(new URL("functions/api/health.js", deploy));
  const request = (method) => health.fetch(new Request("https://example.test/api/health", { method }));
  const get = await request("GET");
  assert.equal(get.status, 200);
  assert.deepEqual(await get.json(), { status: "ok" });
  const head = await request("HEAD");
  assert.equal(head.status, 200);
  assert.equal(await head.text(), "");
  assert.equal((await request("POST")).status, 405);
});

test("the compiled game handler is dormant outside configured development", async () => {
  const { default: game } = await import(new URL("functions/api/game.js", deploy));
  const response = await game.fetch(new Request("https://example.test/api/game", { method: "POST" }));
  assert.equal(response.status, 503);
});
