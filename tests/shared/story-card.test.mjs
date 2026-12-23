import assert from "node:assert/strict";
import { test } from "node:test";
import { classicReplayToken, journeyAction, storyCard } from "../../player/shared/story-card.js";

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

test("a won card offers only Begin, with no saved location or automatic replay", t => {
  const saved = Object.freeze({won: true, location: "Final room"});
  const item = Object.freeze({id: "cave", title: "Cave", saved});
  let clicks = 0;
  globalThis.document = {
    createElement(tag) {
      return {tag, dataset: {}, children: [],
        append(...children) { this.children.push(...children); },
        setAttribute(name, value) { this[name] = value; },
        addEventListener(name, callback) { this[name] = callback; }};
    },
  };
  t.after(() => { delete globalThis.document; });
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
