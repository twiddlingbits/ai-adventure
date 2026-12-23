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
  assert.match(html,/href="\/about.html"/);
  assert.match(html,/Adventure's Next level/);
  for (const file of ["history.html","about.html","pages.css","take-a-lantern.svg","bedquilt.jpg","dragon-coin.jpg","germany-1942.jpg","space-hunt.jpg","adventure.webp"])
    assert.ok((await readFile(new URL(file,client))).length > 0);
});

test("both game shells and the public pages credit the host, and About links to the authoring project", async () => {
  for (const file of ["index.html", "about.html", "history.html", "../../web/thinking/index.html"]) {
    const html = await readFile(new URL("client/" + file, deploy), "utf8");
    assert.match(html, /<footer\b[^>]*>[\s\S]*Hosted and run by <a href="https:\/\/turnzero\.ai\/">turnzero\.ai<\/a>[\s\S]*<\/footer>/);
    if (file === "about.html") {
      assert.match(html, /id="engines"[\s\S]*id="write-your-own"[\s\S]*id="early-games"/);
      assert.match(html, /Classic adventures are text-only\. Thinking adventures can be text-only or illustrated\./);
      const authoring = html.slice(html.indexOf('id="write-your-own"'), html.indexOf('id="early-games"'));
      assert.ok(authoring.includes('href="https://github.com/twiddlingbits/ai-adventure"'));
    }
  }
});

test("Classic journey notes separate the room from inventory and the command has one accessible prompt", async () => {
  const html = await readFile(new URL("client/classic.html", deploy), "utf8");
  assert.match(html, /id="exits"[\s\S]*This location[\s\S]*id="location-items"[\s\S]*id="inventory"/);
  assert.doesNotMatch(html, /YOUR MOVE|TYPE WHAT YOU WANT TO DO|<h3><span>0\d<\/span>/);
  assert.match(html, /id="command"[^>]*aria-label="What do you do\?"/);
});

test("only intended API handlers are packaged as Turn Zero functions", async () => {
  const functions = fileURLToPath(new URL("functions/", deploy));
  const files = await readdir(functions, { recursive: true, withFileTypes: true });
  const routes = files
    .filter((entry) => !entry.isDirectory())
    .map((entry) => relative(functions, resolve(entry.parentPath, entry.name)).split(sep).join("/"))
    .sort();
  assert.deepEqual(routes, ["api/analytics.js", "api/game.js", "api/health.js", "api/thinking.js"]);
});

test("Thinking modules and prompts stay private and local saves are never shipped", async () => {
  for (const directory of ["client/"]) {
    const files = await readdir(new URL(directory, deploy), {recursive:true});
    assert.ok(!files.some(f => /(?:^|[\\/])(?:thinking|tests?)(?:$|[\\/])|\.case\.json$|commands\.json$|\.md$|\.jsonl$|\.sqlite$/i.test(f)));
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

test("configured development loads the shipped rules before checking the request method", async () => {
  const { default: game } = await import(new URL("functions/api/game.js", deploy));
  const previous = process.env;
  try {
    process.env = {
      APP_ENVIRONMENT: "development",
      APP_PUBLIC_HOST: "example.test",
      APP_DATABASE_URL: "postgres://example.invalid/unused",
      TRAM_CALLABLE_ENABLED: "true",
      TRAM_INVITE: "placeholder-for-this-test-only",
      TRAM_CALL_LIMIT: "1",
      OPENAI_API_KEY: "unused",
    };
    // GET initializes the handler without opening a database connection or making a model call.
    const response = await game.fetch(new Request("https://example.test/api/game"));
    assert.equal(response.status, 405);
  } finally {
    process.env = previous;
  }
});

test("the hosted build contains only approved listings, covers and server-side Classic rules", async () => {
  const definitions = new URL("lib/adventures/", deploy);
  const files = await readdir(definitions, { recursive: true, withFileTypes: true });
  const paths = files
    .filter((f) => f.isFile())
    .map((f) => relative(fileURLToPath(definitions), resolve(f.parentPath, f.name)).split(sep).join("/"));
  const {stories} = JSON.parse(await readFile(new URL("thinking.json", definitions), "utf8"));
  assert.deepEqual(stories.map(s => s.id), ["dragon", "bees", "hollow"]);
  const images = stories.flatMap(s => s.art.assets.map(([file]) => s.id + "/" + file));
  assert.ok(images.length > 0);
  assert.deepEqual(paths.sort(), ["classic.json", "thinking.json", ...images].sort());
  const internal = await readdir(new URL("lib/", deploy), {recursive:true});
  assert.ok(!internal.some(f => /(?:^|[\\/])tests?(?:$|[\\/])|commands\.json$|\.jsonl$|\.sqlite$|\.env$|\.case\.json$|session-store|local-model/.test(f)));
  const rules = JSON.parse(await readFile(new URL("classic.json",definitions),"utf8"));
  assert.deepEqual(rules.map(a=>a.id),["the-hollow-that-answers","colossal-cave-original","colossal-cave-350"]);
  const client = new URL("client/", deploy);
  const catalog = JSON.parse(await readFile(new URL("catalog.json",client),"utf8"));
  assert.deepEqual(catalog.classic.map(a=>a.id),rules.map(a=>a.id));
  assert.deepEqual(catalog.thinking.map(a=>a.id),["dragon","bees","hollow"]);
  assert.ok(catalog.classic.every(card => !card.illustrated && card.cover));
  const original = catalog.classic.find(card=>card.id==="colossal-cave-original");
  const expanded = catalog.classic.find(card=>card.id==="colossal-cave-350");
  assert.match(expanded.description,/^SOMEWHERE NEARBY IS COLOSSAL CAVE\.\n\nIn 1977, Don Woods/);
  assert.match(original.description,/GOLD…\n\n.*1976.*Fortran.*AI Adventure JSON file/);
  const crowther = rules.find(a=>a.id===original.id);
  assert.equal(crowther.premise, "WELCOME TO ADVENTURE!!");
  assert.match(crowther.interactions.find(a=>a.verb==="instructions").effect.text,/MAGIC IS SAID TO WORK IN THE CAVE/);
  assert.doesNotMatch(original.description,/MAGIC IS SAID TO WORK IN THE CAVE/);
  for (const rule of rules) {
    const card = catalog.classic.find(item=>item.id===rule.id);
    assert.equal(card.description,rule.menuDescription ?? rule.premise);
  }
  assert.equal(catalog.thinking.find(card=>card.id==="bees").description,
    "Tam’s bees have left their hives. Bring them home and tell them the sad news.");
  const cards = [...catalog.thinking,...catalog.classic];
  for (const card of cards) {
    assert.deepEqual(Object.keys(card).sort(),["cover","description","difficulty","duration","id","illustrated","title"]);
    assert.ok(card.title && card.description);
  }
  assert.deepEqual((await readdir(new URL("covers/",client))).sort(),cards.map(a=>a.cover).sort());
  for (const f of await readdir(client, { recursive: true, withFileTypes: true })) {
    if (f.isFile())
      assert.doesNotMatch(
        await readFile(resolve(f.parentPath, f.name), "utf8"),
        /LANTERN_OPENAI_TOKEN|Private directions|thinking\.mjs|One fare\. Two rings\.|the-last-tram|customs-shed|the red jewel is cut|night-ferry|toll-bridge|one dose\. lift a ton|bell-in-the-fog|the-night-post|answer the hollow|two short notes|pours from the loose|what could the humming slab hear|finish the two rings|brass token|signal box|TURNZERO_CLOUD_APP_TOKEN|OPENAI_API_KEY|api\.openai\.com/i,
      );
  }
});

test("compiled guest endpoints reject a foreign origin and protect undiscovered pictures", async () => {
  const previous = process.env;
  try {
    process.env = {APP_ENVIRONMENT:"production",APP_PUBLIC_HOST:"example.test",APP_DATABASE_URL:"unused",
      LANTERN_OPENAI_BASE:"https://gateway.invalid/v1",LANTERN_OPENAI_TOKEN:"unused"};
    for (const route of ["game", "thinking"]) {
      const {default: handler} = await import(new URL("functions/api/"+route+".js",deploy));
      const path = "https://internal.test/api/"+route;
      const r = await handler.fetch(new Request(path, {method:"POST",headers:{origin:"https://other.test"}}));
      assert.equal(r.status,403);
      if (route === "thinking") assert.equal((await handler.fetch(new Request(path+"?story=bees&file=kitchen.webp"))).status,404);
    }
  } finally { process.env = previous; }
});
