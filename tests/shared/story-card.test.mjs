import assert from "node:assert/strict";
import { test } from "node:test";
import { classicReplayToken, journeyAction, publicCards, storyCard, storyAddress, thinkingLink, resumeFromPicker } from "../../player/shared/story-card.js";
import { browserActions } from "../../game-server/thinking/session-actions.mjs";

test("public addresses distinguish engines and contain only the encoded adventure ID", () => {
  for (const engine of ["classic", "thinking"]) {
    assert.equal(storyAddress(engine, "the-hollow"), "/" + engine + ".html?story=the-hollow");
    assert.equal(storyAddress(engine, "a&reset=1"), "/" + engine + ".html?story=a%26reset%3D1");
  }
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
    const [item] = browserActions([entry],{speech}).view("start").stories;
    assert.doesNotMatch(JSON.stringify(item), /private/);
    assert.equal(item.illustrated,expected.includes("Illustrations"));
    assert.equal(item.video,expected.includes("Video"));
    assert.equal(item.sound,expected.includes("Audio"));
    const card = storyCard(item,"Thinking",false,null);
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

test("Classic replays require the same story, run, revision and victory", () => {
  const saved = {won: true, runId: "run", revision: 23};
  const story = {id: "cave", saved};
  const replay = classicReplayToken(story);
  assert.ok(replay);
  assert.equal(journeyAction(story), "replay");
  assert.equal(journeyAction({id: "cave"}), "begin");
  assert.notEqual(classicReplayToken({...story, id: "another"}), replay);
  for (const change of [{runId: "another"}, {revision: 24}])
    assert.notEqual(classicReplayToken({...story, saved: {...saved, ...change}}), replay);
  for (const flags of [{}, {lost: true}, {quit: true}]) {
    const other = {...story, saved: {...saved, won: false, ...flags}};
    assert.equal(journeyAction(other), "resume");
    assert.equal(classicReplayToken(other), null);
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
  const card = storyCard(item, "Classic", false, null);
  const copy = card.children.find(el => el.className === "card-copy");
  assert.deepEqual(copy.children.map(el => el.textContent), ["A Classic adventure", "Cave"]);
  const listed = storyCard({...item, description:"Find the cave.", cover:"classic-cave.webp",
    difficulty:"Hard",duration:"20 min", illustrated:false}, "Classic", false, null);
  assert.equal(listed.children[0].src, "/covers/classic-cave.webp");
  const details = listed.children.find(el => el.className === "card-copy").children;
  assert.equal(details.find(el => el.className === "card-description").textContent, "Find the cave.");
  assert.equal(details.find(el => el.className === "card-estimates").textContent, "Hard · 20 min · Text only");
});

test("offline cards keep matching IDs separate and a late fallback cannot replace a successful retry", async t => {
  mockDocument(t);
  const item = {id:"same", title:"The Cave"};
  const data = { classic:[{...item, cover:"classic-same.webp"}], thinking:[{...item, cover:"thinking-same.webp"}] };
  const fetch = t.mock.method(globalThis, "fetch", async url => {
    assert.equal(url, "/catalog.json");
    return Response.json(data);
  });
  const list = { childElementCount:0, replaceChildren(card) { this.card = card; this.childElementCount = 1; } };
  await publicCards("classic", list);
  assert.equal(list.card.children[0].src, "/covers/classic-same.webp");
  assert.ok(!list.card.children[1].children.some(node => node.tag === "button"));
  await publicCards("classic", list);
  assert.equal(fetch.mock.callCount(), 1);
  list.childElementCount = 0;
  const pending = publicCards("thinking", list);
  const live = storyCard(data.thinking[0], "Thinking", false, () => {});
  list.replaceChildren(live);
  await pending;
  assert.equal(list.card, live);
  assert.equal(list.card.children[0].children[0].src, "/covers/thinking-same.webp");
});

test("both shelves connect covers to their own primary action without a second keyboard stop", t => {
  mockDocument(t);
  for (const resume of [true,false]) {
    const ids = new Set();
    for (const mode of ["Thinking","Classic"]) {
      const card = storyCard({id:"cave",title:"Cave",cover:"cave.webp"},mode,resume,() => {});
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
  const saved = Object.freeze({won: true, location: "Final room"});
  const item = Object.freeze({id: "cave", title: "Cave", saved});
  let clicks = 0;
  const card = storyCard(item, "Classic", journeyAction(item) === "resume", () => clicks++);
  const copy = card.children.find(el => el.className === "card-copy");
  assert.ok(!copy.children.some(el => el.className === "card-note"));
  const buttons = copy.children.filter(el => el.tag === "button");
  assert.deepEqual(buttons.map(button => button.textContent), ["Begin the story"]);
  assert.equal(buttons[0]["aria-label"], "Begin Cave · Classic");
  assert.equal(clicks, 0);
  buttons[0].click();
  assert.equal(clicks, 1);
});
