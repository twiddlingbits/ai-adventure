import assert from "node:assert/strict";
import { test } from "node:test";
import { journeyAction, publicCards, storyCard, storyAddress, thinkingLink, resumeFromPicker } from "../../player/web/story-card.js";
import { sessionActions } from "../../session/actions.mjs";

test("public addresses contain only the encoded adventure ID", () => {
  assert.equal(storyAddress("the-hollow"), "/thinking.html?story=the-hollow");
  assert.equal(storyAddress("a&reset=1"), "/thinking.html?story=a%26reset%3D1");
});

test("the home address always shows the catalog, even in a fresh tab with a saved game", () => {
  for (const outcome of ["playing", "won", "lost", "quit"]) {
    const game = {story:"harbor", outcome};
    for (const homeSelected of [null, "1"])
      assert.equal(resumeFromPicker({game, storyLinks:true, inStory:false, homeSelected}), false);
    assert.equal(journeyAction({id:game.story}, game), outcome === "won" ? "replay" : "resume");
  }
});

test("refreshing during play keeps the story and standalone pickers remember the tab's choice", () => {
  const game = {story:"harbor", outcome:"playing"};
  assert.equal(resumeFromPicker({storyLinks:true, inStory:true, game}), true);
  assert.equal(resumeFromPicker({storyLinks:true, inStory:true, game:null}), false);
  assert.equal(resumeFromPicker({storyLinks:false, inStory:false, game, homeSelected:null}), true);
  assert.equal(resumeFromPicker({storyLinks:false, inStory:false, game, homeSelected:"1"}), false);
});

test("shared Thinking links can resume only the recipient's matching journey", () => {
  const item = {id:"harbor"}, stories = [item, {id:"boat"}];
  for (const search of ["", "?story=", "?story=lost", "?story=harbor&story=boat", "?story=__proto__"])
    assert.equal(thinkingLink(search, {stories}), null);
  for (const [game, resume] of [[null, false], [{story:"boat",outcome:"playing"},false],
      [{story:"harbor",outcome:"playing"},true], [{story:"harbor",outcome:"lost"},true],
      [{story:"harbor",outcome:"won"},false]]) {
    assert.deepEqual(thinkingLink("?story=harbor&restart=1&runId=other", {stories, game}), {item, resume});
  }
});

test("a link cannot put a pending start, move or undo under another title", () => {
  const a = {id:"a"}, b = {id:"b"};
  const state = {stories:[a,b], game:{story:"b",outcome:"playing"}};
  const start = {id:"same-request", action:"start", story:"a"};
  assert.deepEqual(thinkingLink("?story=b", state, start), {item:a, resume:false});
  assert.deepEqual(thinkingLink("?story=b", state, {...start,story:"b"}), {item:b, resume:false});
  for (const action of ["move","undo"])
    assert.deepEqual(thinkingLink("?story=a", state, {action}), {item:b, resume:true});
});

test("cards list stills, video and audio independently without exposing the manifest", t => {
  mockDocument(t);
  const media = {clips:new Map([["private.mp3", {description:"private"}]])};
  const art = (...files) => ({assets:new Map(files.map(file=>[file,{description:"private"}]))});
  const still = art("private.webp"), video = art("private.webm"), both = art("private.webm","private.webp");
  for (const [story,speech,expected] of [
    [{cast:{},cover:"cover.webp"},null,"Text only"],
    [{art:still},null,"Illustrations"],
    [{art:video,cover:"cover.webp"},null,"Video"],
    [{art:both},null,"Illustrations · Video"],
    [{},{},"Audio"],
    [{art:still,narration:media},null,"Illustrations · Audio"],
    [{effects:media},null,"Audio"],
    [{art:video,effects:media},null,"Video · Audio"],
    [{art:both},{},"Illustrations · Video · Audio"],
    [{narration:{clips:new Map()}},null,"Text only"],
  ]) {
    const entry = {id:"game",title:"Test",description:"A story",module:"private",...story};
    const [item] = sessionActions([entry],{speech}).view("start").stories;
    assert.doesNotMatch(JSON.stringify(item), /private/);
    assert.equal(item.illustrated,expected.includes("Illustrations"));
    assert.equal(item.video,expected.includes("Video"));
    assert.equal(item.sound,expected.includes("Audio"));
    const card = storyCard(item,false,null);
    const copy = card.children.find(el => el.className === "card-copy");
    assert.equal(copy.children.find(el => el.className === "card-estimates").textContent, expected);
  }
});

test("Thinking offers a fresh start only for a victory in this story", () => {
  const story = {id: "dragon"};
  assert.equal(journeyAction(story, null), "begin");
  assert.equal(journeyAction(story, {story: "bees", outcome: "won"}), "begin");
  for (const outcome of ["playing", "lost", "won"]) {
    assert.equal(journeyAction(story, {story: story.id, outcome}), outcome === "won" ? "replay" : "resume");
  }
});

function mockDocument(t) {
  globalThis.document = {
    createElement(tag) {
      return {tag, dataset: {}, children: [],
        append(...children) { this.children.push(...children); },
        setAttribute(name, value) { this[name] = value; },
        addEventListener(name, callback) { this[name] = callback; }};
    },
  };
  t.after(() => { delete globalThis.document; });
}

test("a standalone card needs no listing and a cover alone does not mean illustrated", t => {
  mockDocument(t);
  const item = {id:"cave", title:"Cave"};
  const card = storyCard(item, false, null);
  const copy = card.children.find(el => el.className === "card-copy");
  assert.deepEqual(copy.children.map(el => el.textContent), ["A Thinking adventure", "Cave"]);
  const exact = Object.freeze({...item, updated:"2026-12-31"});
  assert.equal(storyCard(exact,false,null).children.find(el=>el.className==="card-copy").children[1].textContent,"Cave (2026)");
  assert.equal(exact.updated,"2026-12-31");
  const dated = storyCard({...item, description:"Go.", updated:"1977"}, false, null);
  const info = dated.children.find(el=>el.className === "card-copy").children;
  assert.equal(info[1].textContent,"Cave (1977)");
  assert.equal(info.find(el=>el.className === "card-estimates").textContent,"Text only");
  const listed = storyCard({...item, description:"Find the cave.", cover:"thinking-cave.webp",
    difficulty:"Hard",duration:"20 min", updated:"2026-12", illustrated:false}, false, null);
  assert.equal(listed.children[0].src, "/covers/thinking-cave.webp");
  const details = listed.children.find(el => el.className === "card-copy").children;
  assert.equal(details[1].textContent,"Cave (2026)");
  assert.equal(details.find(el => el.className === "card-description").textContent, "Find the cave.");
  assert.equal(details.find(el => el.className === "card-estimates").textContent, "Hard · 20 min · Text only");
});

test("offline cards show only public listings and cannot replace a successful retry", async t => {
  mockDocument(t);
  const item = {id:"same", title:"The Cave"};
  const data = { thinking:[{...item, cover:"thinking-same.webp"}] };
  const fetch = t.mock.method(globalThis, "fetch", async url => {
    assert.equal(url, "/catalog.json");
    return Response.json(data);
  });
  const list = { childElementCount:0, replaceChildren(card) { this.card = card; this.childElementCount = 1; } };
  await publicCards(list);
  assert.equal(list.card.children[0].src, "/covers/thinking-same.webp");
  assert.ok(!list.card.children[1].children.some(node => node.tag === "button"));
  await publicCards(list);
  assert.equal(fetch.mock.callCount(), 1);
  list.childElementCount = 0;
  const pending = publicCards(list);
  const live = storyCard(data.thinking[0], false, () => {});
  list.replaceChildren(live);
  await pending;
  assert.equal(list.card, live);
  assert.equal(list.card.children[0].children[0].src, "/covers/thinking-same.webp");
});

test("each cover activates its own primary action without a second keyboard stop", t => {
  mockDocument(t);
  for (const resume of [true,false]) {
    const ids = new Set();
    for (const id of ["cave","river"]) {
      const card = storyCard({id,title:id,cover:id + ".webp"},resume,() => {});
      const [cover,copy] = card.children;
      const button = copy.children.find(child => child.className === "primary");
      assert.equal(cover.tag,"label");
      assert.equal(cover.htmlFor,button.id);
      assert.equal(cover.children[0].tag,"img");
      assert.equal(button.textContent,resume ? "Resume journey" : "Begin the story");
      ids.add(button.id);
    }
    assert.equal(ids.size,2);
  }
});

test("a won card offers only Begin, with no saved location or automatic replay", t => {
  mockDocument(t);
  const game = Object.freeze({story: "cave", outcome: "won"});
  const item = Object.freeze({id: "cave", title: "Cave"});
  let clicks = 0;
  const card = storyCard(item, journeyAction(item, game) === "resume", () => clicks++);
  const copy = card.children.find(el => el.className === "card-copy");
  assert.ok(!copy.children.some(el => el.className === "card-note"));
  const buttons = copy.children.filter(el => el.tag === "button");
  assert.deepEqual(buttons.map(button => button.textContent), ["Begin the story"]);
  assert.equal(buttons[0]["aria-label"], "Begin Cave · Thinking");
  assert.equal(clicks, 0);
  buttons[0].click();
  assert.equal(clicks, 1);
});
