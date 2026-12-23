import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { publicCard } from "../../scripts/shared/search-pages.mjs";

const root = new URL("../../deploy/client/", import.meta.url);
const read = file => readFileSync(new URL(file, root), "utf8");
const origin = "https://www.takealantern.com";
const paths = ["/", "/about.html", "/history.html"];

test("the sitemap, canonical URLs, social links and public files agree", () => {
  assert.deepEqual([...read("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]), paths.map(p => origin + p));
  assert.match(read("robots.txt"), /Disallow: \/api\//);
  assert.ok(read("robots.txt").includes("Sitemap: " + origin + "/sitemap.xml"));
  const titles = new Set(), descriptions = new Set();
  for (const path of paths) {
    const html = read(path === "/" ? "index.html" : path.slice(1));
    const url = origin + path;
    assert.equal(html.match(/<title>/g)?.length, 1);
    assert.equal(html.match(/rel="canonical"/g)?.length, 1);
    assert.ok(html.includes(`<link rel="canonical" href="${url}">`));
    assert.ok(html.includes(`property="og:url" content="${url}"`));
    assert.ok(html.includes('property="og:image" content="' + origin + '/dragon-coin.jpg"'));
    assert.doesNotMatch(html, /noindex/i);
    titles.add(html.match(/<title>([^<]+)<\/title>/)[1]);
    descriptions.add(html.match(/name="description" content="([^"]+)"/)[1]);
    for (const [, link] of html.matchAll(/(?:href|src)="([/#][^"]*)"/g)) {
      const target = new URL(link, url);
      const file = target.pathname === "/" ? "index.html" : target.pathname.slice(1);
      assert.ok(existsSync(new URL(file, root)), link);
      if (target.hash && target.hash !== "#adventures") {
        assert.ok(read(file).includes('id="' + target.hash.slice(1) + '"'), link);
      }
    }
  }
  assert.equal(titles.size, paths.length);
  assert.equal(descriptions.size, paths.length);
  assert.ok(existsSync(new URL("dragon-coin.jpg", root)));
  for (const page of ["classic.html", "404.html"]) assert.match(read(page), /name="robots" content="noindex"/);
  assert.match(read("404.html"), /href="\/#adventures"/);
});

test("all approved cards are readable without JavaScript and the menu identifies the site", () => {
  const home = read("index.html");
  const site = JSON.parse(home.match(/<script type="application\/ld\+json">([^<]*)<\/script>/)[1]);
  assert.ok(home.includes('<link rel="preload" as="image" href="/adventure.webp" fetchpriority="high">'));
  assert.equal(home.match(/fetchpriority="high"/g)?.length, 1);
  assert.equal(site.url, origin + "/");
  assert.equal(site.name, "Take a Lantern");
  assert.equal(site["@type"], "WebSite");
  const cards = Object.values(JSON.parse(read("catalog.json"))).flat();
  assert.equal(home.match(/<article class="story-card"/g)?.length, cards.length);
  assert.doesNotMatch(home, /id="classic-shelf"[^>]* hidden/);
  for (const card of cards) {
    assert.ok(home.includes('<h3>' + card.title.replaceAll("&", "&amp;").replaceAll('"', "&quot;") + '</h3>'));
    assert.ok(home.includes('/covers/' + card.cover));
  }
});

test("public card HTML escapes author text without disclosing other fields", () => {
  const html = publicCard({id:'" onclick="bad', title:"<b>$&", description:"</p><script>bad</script>",
    cover:'" bad.webp', saved:{location:"private"}, solution:"private"}, "Thinking", true);
  assert.doesNotMatch(html, /<script| onclick="|private|<b>/);
  assert.match(html, /&lt;b&gt;\$&amp;/);
});
