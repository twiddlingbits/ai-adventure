import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

// Use the real Vite config without starting a database or contacting a Game Master.
test("the Classic development client loads its entry point and shared styles", async t => {
  const server = await createServer({
    logLevel: "silent",
    server: { host: "127.0.0.1", port: 0, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  t.after(() => server.close());
  await server.listen();
  const origin = "http://127.0.0.1:" + server.httpServer.address().port;
  async function get(path) {
    const response = await fetch(new URL(path, origin));
    assert.equal(response.status, 200, path);
    return response.text();
  }

  const page = await get("/");
  const entry = page.match(/src="([^"]*\/main\.ts)"/)?.[1];
  assert.ok(entry, "Missing the Classic application");
  const client = await get(entry);
  const css = client.match(/import\s*["']([^"']*\/shared\/style\.css[^"']*)["']/)?.[1];
  assert.ok(css, "Missing the shared stylesheet");
  assert.match(await get(css), /\.command-form/);
});
