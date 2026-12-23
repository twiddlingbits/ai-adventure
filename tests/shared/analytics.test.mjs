import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import api, { eligible } from "../../deploy/lib/backend/functions/api/analytics.js";

const origin = "https://www.takealantern.com";
const request = (ip, headers = {}) => new Request(origin + "/api/analytics", {
  headers: { "x-forwarded-for": ip, ...headers },
});
const date = Date.parse("2026-12-23");

test("the built endpoint evaluates the current snapshot at request time", async () => {
  const now = Date.now();
  const active = now >= date && now < date + 90 * 86400000;
  assert.equal(await api.fetch(request("8.8.8.8")).json(), active);
  assert.equal(await api.fetch(request("81.2.69.142")).json(), false);
});

test("the local lookup skips unknown, non-US, opted out and stale visits", async () => {
  for (const address of ["8.8.8.8", "8.8.8.8, 81.2.69.142", "::ffff:8.8.8.8", "2607:f8b0:4005:805::200e"]) {
    assert.equal(eligible(request(address), date), true, address);
  }
  for (const address of ["", "localhost", "127.0.0.1", "::1", "10.0.0.1", "8.8.8.8:80", "81.2.69.142, 8.8.8.8", "2a00:1450:4001:81b::200e"]) {
    assert.equal(eligible(request(address), date), false, address);
  }
  for (const header of ["sec-gpc", "dnt"]) assert.equal(eligible(request("8.8.8.8", { [header]: "1" }), date), false);
  assert.equal(eligible(request("8.8.8.8"), date + 90 * 86400000), false);
  const response = api.fetch(new Request(origin + "/api/analytics"));
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.equal(await response.json(), false);
});

const client = file => readFileSync(new URL("../../deploy/client/" + file, import.meta.url), "utf8");
const script = client("analytics.js");
async function visit(path, result, navigator = {}) {
  const tags = [], window = {};
  await runInNewContext(script, {
    navigator, window, location: new URL(path, origin), AbortSignal,
    fetch: async (url, options) => {
      tags.push([url, options.credentials, options.referrerPolicy]);
      if (result === undefined) throw Error("offline");
      return { ok: true, json: async () => result };
    },
    document: {
      title: "private", referrer: "https://example.org/?private",
      createElement: () => ({}), head: { append: tag => tags.push(tag.src) },
    },
  });
  return { tags, window };
}

test("no analytics on previews, unknown pages, opted-out browsers or lookup failures", async () => {
  for (const url of ["/privacy.html", "/unknown", "http://localhost:5203/", "https://other.example/"]) {
    assert.deepEqual((await visit(url, true)).tags, []);
  }
  for (const opt of [{ globalPrivacyControl: true }, { doNotTrack: "1" }]) {
    assert.deepEqual((await visit("/", true, opt)).tags, []);
  }
  for (const result of [false, undefined, "true", {}]) {
    const { tags, window } = await visit("/", result);
    assert.deepEqual(tags, [["/api/analytics", "omit", "no-referrer"]]);
    assert.equal(window.dataLayer, undefined);
  }
});

test("only hosted public pages load one tag with fixed page metadata", async () => {
  for (const file of ["index.html", "classic.html", "about.html", "history.html"]) {
    const html = client(file);
    assert.equal(html.split('src="/analytics.js"').length, 2);
    assert.doesNotMatch(html, /href="\/?privacy\.html"/);
    const { tags, window } = await visit("/" + file + "?private#private", true);
    assert.deepEqual(tags, [["/api/analytics", "omit", "no-referrer"], "https://www.googletagmanager.com/gtag/js?id=G-3YP3Q9Y44S"]);
    const config = window.dataLayer.find(args => args[0] === "config")[2];
    assert.equal(config.page_location, origin + "/" + (file === "index.html" ? "" : file));
    assert.equal(config.page_referrer, "");
    assert.equal(config.allow_google_signals, false);
    assert.doesNotMatch(JSON.stringify(window.dataLayer), /private/);
  }
  assert.throws(() => client("privacy.html"), { code: "ENOENT" });
});
