import { updateConditions } from "./archived-bees.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { initialState } from "../../engine/classic/index.ts";
import { replay } from "../../scripts/classic/replay.mjs";
import smoke from "../../examples/classic/telling-the-bees/tests/smoke.case.json" with { type: "json" };

const archive = "docs/build-plans/03e1-classic-readiness/claude-review/mistakes/";

function translated(name) {
  const story = JSON.parse(readFileSync(archive + name + ".json", "utf8"));
  story.formatVersion = 27;
  delete story.hints;
  delete story.difficulty;
  delete story.duration;
  delete story.menuDescription;
  story.gmVoice = story.voice;
  delete story.voice;
  const { start, won } = story.objectives;
  story.objectives = [{ id: "main", text: start, won }];
  updateConditions(story);
  const hive = story.objects.find(o => o.id === "straw-hive");
  hive.properties = { ...hive.properties, knockCount: { initial: 0, threshold: story.counters[0].limit } };
  delete story.counters;
  for (const object of story.objects) {
    const deposit = story.interactions.find(i => i.target === object.id && i.effect.type === "store");
    if (deposit) {
      object.container = {
        access: "depositOnly", capacity: 1, accepts: [deposit.effect.item], onSuccess: deposit.effect.success,
      };
    }
    if (object.initialDescription) {
      object.descriptions = [{ ...(object.portable && object.startingLocation && { if: { unmoved: object.id } }),
        text: object.initialDescription }];
      delete object.initialDescription;
    }
    if (object.inventory) object.inventoryDescription = object.inventory;
    delete object.inventory;
    if (object.clue) object.discovery = [{ text: object.clue, verbatim: true }];
    if (object.fact) object.discovery = [{ text: object.fact }];
    delete object.clue;
    delete object.fact;
  }
  story.interactions = story.interactions.filter(i => i.effect.type !== "store");
  story.interactions = story.interactions.map(({id: verb, target: targetId, label, meaning, aliases, effect, ...rest}) => {
    if (effect.type === "finish") {
      story.endings = [{ outcome: "win", after: verb, text: effect.ending }];
      effect = undefined;
    } else delete effect.implicit;
    if (effect?.type === "advance") {
      const {event, repeat, after, progress, complete} = effect;
      effect = { type: "increment", property: "knockCount" };
      rest.onSuccess = [
        { if: { "straw-hive.knockCount": { crosses: "threshold" } }, text: event + ". " + complete },
        { if: { "straw-hive.knockCount": { ">=": "threshold" } }, text: after ?? complete },
        { text: event + ". " + progress },
      ];
      if (repeat !== "continue")
        (rest.blockers ??= []).push({ if: { "straw-hive.knockCount": { ">=": "threshold" } }, text: "Already completed." });
    } else if (effect && "success" in effect) {
      rest.onSuccess = effect.success;
      delete effect.success;
    }
    if (effect?.type === "remove") {
      effect = { type: "moveObject", objectId: effect.item, from: { inside: targetId }, to: { system: "inventory" } };
    }
    return { verb, targetId, ...rest, gmActionMeaning: meaning, effect };
  });
  return story;
}

function syntaxError(file) {
  const result = spawnSync(process.execPath, ["scripts/classic/try-adventure.mjs", file], { encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.doesNotMatch(result.stderr, /private|at parseDraft/);
  return result.stderr;
}

test("m01 locates the trailing comma even when the parser provides no coordinates", () => {
  assert.match(syntaxError(archive + "m01-trailing-comma.json"), /line 473 column 6.*trailing comma/i);
});

test("array and object diagnostics skip comma-like text and escaped quotes inside strings", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "draft-syntax-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, "draft.json");
  const decoy = JSON.stringify('private " ,] ,} \\');
  for (const [start, end] of [["[", "  123,\r\n]"], ['{"story":', '"n":1,\r\n}']]) {
    writeFileSync(file, start + decoy + ",\r\n" + end);
    const error = syntaxError(file);
    assert.match(error, /trailing comma/);
    assert.match(error, /line 2 column 6/);
  }
  writeFileSync(file, "[" + decoy + " 123]");
  assert.doesNotMatch(syntaxError(file), /trailing comma/i);
});

test("pickup rules reject a failure event that only interaction prerequisites can deliver", () => {
  const story = translated("m08-not-portable.fixed");
  const swarm = story.objects.find(object => object.id === "swarm");
  swarm.take.blockers[0].event = "The swarm buzzes.";
  assert.throws(() => initialState(story), /objects\.swarm\.take\.blockers\[0\]\.event: unknown field/);
  delete swarm.take.blockers[0].event;
  story.interactions.find(action => action.verb === "tell").blockers[1].failureEvent = "The hive falls quiet.";
  initialState(story);
});

test("removing a mistyped object names the offending ID before checking storage", () => {
  const story = translated("m08-not-portable.fixed");
  story.interactions.find(i => i.verb === "empty-box").effect.objectId = "swram";
  assert.throws(() => initialState(story), /effect\.objectId: unknown object ID "swram"/);
});

test("an inside condition distinguishes a fixed item, a misspelled item and a missing container", () => {
  const story = translated("m08-not-portable.fixed");
  const checks = [];
  story.locations[1].details = [{ if: checks, text: "A stir in the hive." }];
  checks[0] = { item: "stove", inside: "straw-hive" };
  assert.throws(() => initialState(story), /objects\.stove\.portable: locations\.yard\.details\[0\]\.if\[0\]\.item/);
  checks[0] = { item: "swram", inside: "straw-hive" };
  assert.throws(() => initialState(story), /\.item: unknown object ID "swram"/);
  checks[0] = { item: "swarm", inside: "hv" };
  assert.throws(() => initialState(story), /\.inside: unknown object ID "hv"/);
  checks[0] = { item: "swarm", inside: "private\ntext" };
  assert.throws(() => initialState(story), /\.inside: unknown object ID\. Use an ID from objects\.$/);
});

for (const [name, diagnostic] of [
  ["m02-route-typo", /locations\.yard\.routes\.gap\.to: unknown destination "orchrad"/],
  ["m03-condition-typo", /objects\.swarm\.take\.blockers\[1\]\.if\.notCarrying: unknown object ID "baskt"/],
  ["m06-field-typo", /interactions\.knock\.blockers\[1\]\.otherwize: unknown field/],
  ["m07-optional-field-typo", /objects\.key\.initalDescription: unknown field/],
  ["m08-not-portable", /objects\.swarm\.portable: .*true/],
  ["m09-known-without-fact", /objects\.straw-hive\.discovery: .*\.known.*"straw-hive"/],
  ["m11-builtin-name", /interactions\.take: reserved verb/],
  ["m12-counter-typo", /interactions\.tell\.blockers\[2\]\.if\.straw-hive\.knock: .*declare "knock"/],
  ["m14-duplicate-id", /objects\[5\]\.id: duplicate ID straw-hive/],
  ["m15-text-too-long", /endings\[0\]\.text: expected at most 500 characters/],
]) {
  test(name + " points to the mistaken declaration or reference", () => {
    assert.throws(() => initialState(translated(name)), diagnostic);
  });
}

// Claude's original 16-turn route starts with taking the key, without reading the almanac.
// These archived drafts still track a loose swarm and use the basket as a prerequisite.
const route = { version: 1, turns: smoke.turns.slice(1).map(turn => turn.text === "take swarm"
  ? { ...turn, expect: { state: { positions: { swarm: { kind: "held" } } } } }
  : turn) };
for (const name of [
  "m04-if-shape-detail", "m05-if-shape-requires", // Both original condition shapes are now supported.
  "m02-route-typo.fixed", "m04-if-shape-detail.fixed", "m08-not-portable.fixed",
  "m10-missing-implicit", // This parser-only field is now obsolete.
]) {
  test(name + " wins using the recorded smoke solution", async () => {
    const { run } = await replay(translated(name), route);
    assert.equal(run.state.won, true);
  });
}

test("m13 loads but the smoke solution fails as soon as the gate refuses to open", async () => {
  const story = translated("m13-unwinnable-gate");
  initialState(story);
  assert.equal(route.turns[9].text, "unbolt gate");
  await assert.rejects(replay(story, route), /step 10 failed.*expected "succeeded", got "blocked"/);
});
