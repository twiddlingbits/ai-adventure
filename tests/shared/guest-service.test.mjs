import assert from "node:assert/strict";
import test from "node:test";
import { localDatabase } from "../../scripts/classic/local-database.mjs";
import { compact, admit, guest } from "../../backend/shared/guest.ts";
import { openAITransport } from "../../backend/shared/openai.ts";

test("an isolated PostgreSQL store serializes the shared cap and preserves long guest saves", async t => {
  const db = await localDatabase();
  t.after(() => db.close());
  const store = compact(db.store);
  const record = {history:Array(500).fill("A long story. ".repeat(700))};
  await store.update("classic-one", () => ({value:record}));
  assert.deepEqual(await store.update("classic-one", value => ({value,result:value})),record);
  assert.equal(await store.update("thinking-one", value => ({value,result:value})),null);
  const reserve = at => admit(store, "shared", 2, 3, at);
  assert.equal((await Promise.all([reserve(0),reserve(0),reserve(0)])).filter(Boolean).length,2);
  assert.equal(await reserve(60000),true);
  assert.equal(await reserve(120000),false);
  assert.equal(await reserve(3600000),true);
  assert.equal(await reserve(0),false);
  assert.equal(await reserve(3600000),true);
  assert.equal(await reserve(3600000),false);
  assert.equal(await admit(store,"other",10,NaN),false);
});

test("requests with an untrusted origin fail before storage or model access", async t => {
  const before = process.env;
  t.after(() => {process.env=before});
  process.env = {APP_ENVIRONMENT:"production",APP_PUBLIC_HOST:"example.test",APP_DATABASE_URL:"unused",
    LANTERN_OPENAI_BASE:"https://gateway.invalid/v1",LANTERN_OPENAI_TOKEN:"unused"};
  for (const [engine,path] of [["thinking","thinking"],["classic","game"]]) {
    const make = (origin,suffix="") => guest(engine,new Request("https://internal.test/api/"+path+suffix,
      {method:"POST", headers:{origin}}));
    assert.equal((await make("https://example.test.attacker.invalid")).status,403);
    assert.equal((await make("http://example.test")).status,403);
    assert.equal((await make("https://example.test","/extra")).status,404);
    assert.equal((await make("")).status,403);
  }
});

test("a gateway transport keeps the configured prefix and refuses redirects", async t => {
  const prior = globalThis.fetch;
  t.after(() => {globalThis.fetch = prior});
  globalThis.fetch = async (url,options) => {
    assert.equal(url,"https://gateway.test/upstream/v1/responses");
    assert.equal(options.redirect,"error");
    assert.equal(options.headers.Authorization,"Bearer stub");
    return new Response();
  };
  await openAITransport("stub","https://gateway.test/upstream/v1/")("{}",new AbortController().signal);
});
