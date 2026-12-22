import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { relative, resolve, sep } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const deploy = new URL("../../deploy/", import.meta.url);

test("the built website loads its entry script from the public client folder", async () => {
  const client = new URL("client/", deploy);
  const html = await readFile(new URL("index.html", client), "utf8");
  const entry = html.match(/<script\b[^>]*\bsrc="\/([^"]+)"/)?.[1];
  assert.ok(entry, "Missing Vite entry script");
  const script = new URL(entry, client);
  assert.ok(script.href.startsWith(client.href));
  assert.ok((await readFile(script)).length > 0);
  assert.match(html,/Take a Lantern/);
  assert.doesNotMatch(html,/HOW TO PLAY|↗/i);
  assert.match(html,/href="\/history.html"/);
  for (const file of ["history.html","history.css","adventure.webp"])
    assert.ok((await readFile(new URL(file,client))).length > 0);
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

test("Thinking files, prompt and notebook stay outside the Classic release", async () => {
  for (const directory of ["client/", "lib/"]) {
    const files = await readdir(new URL(directory, deploy), {recursive:true});
    assert.ok(!files.some(f => /thinking|game-master\.md|\.jsonl$|\.sqlite$/i.test(f)));
  }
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

test("the private build selects only the five server-side definitions and excludes walkthroughs and hidden rules from the client", async () => {
  const definitions = new URL("lib/adventures/", deploy);
  const files = await readdir(definitions, { recursive: true, withFileTypes: true });
  const paths = files
    .filter((f) => f.isFile())
    .map((f) => relative(fileURLToPath(definitions), resolve(f.parentPath, f.name)).split(sep).join("/"));
  assert.deepEqual(paths.sort(), [
    "classic/catalog/the-hollow-that-answers/adventure.json",
    "classic/test/night-ferry/adventure.json",
    "classic/test/the-customs-shed/adventure.json",
    "classic/test/the-last-tram/adventure.json",
    "classic/test/toll-bridge/adventure.json",
  ]);
  const client = new URL("client/", deploy);
  for (const f of await readdir(client, { recursive: true, withFileTypes: true })) {
    if (f.isFile())
      assert.doesNotMatch(
        await readFile(resolve(f.parentPath, f.name), "utf8"),
        /api\/thinking|Private directions|thinking\.mjs|One fare\. Two rings\.|the-last-tram|customs-shed|the red jewel is cut|night-ferry|toll-bridge|one dose\. lift a ton|the-hollow-that-answers|answer the hollow|two short notes|pours from the loose|what could the humming slab hear|finish the two rings|brass token|signal box|TURNZERO_CLOUD_APP_TOKEN|OPENAI_API_KEY|api\.openai\.com/i,
      );
  }
});
