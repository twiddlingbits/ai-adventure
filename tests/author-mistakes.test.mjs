import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { initialState } from "../engine/index.ts";
import { replay } from "../scripts/replay.mjs";
import smoke from "../adventures/test/telling-the-bees/smoke.case.json" with { type: "json" };

const archive = "docs/build-plans/03e1-classic-readiness/claude-review/mistakes/";

// Adapt just the historical bee fixtures. Keep deliberate mistakes, including
// the old requirement with an extra level of nesting, at their original sites.
function updateConditions(entry) {
  if (!entry || typeof entry !== "object") return;
  if ("inside" in entry && "container" in entry) {
    entry.item = entry.inside;
    entry.inside = entry.container;
    delete entry.container;
  }
  if ("otherwise" in entry || "otherwize" in entry) entry.if = [entry.if];
  Object.values(entry).forEach(updateConditions);
}

function translated(name) {
  const story = JSON.parse(readFileSync(archive + name + ".json", "utf8"));
  story.formatVersion = 4;
  updateConditions(story);
  for (const object of story.objects) {
    if (object.inventory) object.inventoryDescription = object.inventory;
    delete object.inventory;
    if (object.clue) object.discovery = [{ text: object.clue, verbatim: true }];
    if (object.fact) object.discovery = [{ text: object.fact }];
    delete object.clue;
    delete object.fact;
  }
  story.interactions = story.interactions.map(({label, meaning, remote, effect, ...rest}) => {
    delete effect.implicit;
    if (effect.type === "advance") {
      const {event, repeat, after, ...fields} = effect;
      effect = { ...fields, countPhrase: event, ...(repeat === "continue" && {onRepeat: after}) };
    }
    return { ...rest, choiceText: label, actionDescription: meaning, ...(remote && {outOfReach: remote}), effect };
  });
  return story;
}

function syntaxError(file) {
  const result = spawnSync(process.execPath, ["scripts/try-adventure.mjs", file], { encoding: "utf8" });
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
  swarm.take[0].event = "The swarm buzzes.";
  assert.throws(() => initialState(story), /objects\.swarm\.take\[0\]\.event: unknown field/);
  delete swarm.take[0].event;
  story.interactions.find(action => action.id === "tell").requires[0].failureEvent = "The hive falls quiet.";
  initialState(story);
});

test("removing a mistyped object names the offending ID before checking storage", () => {
  const story = translated("m08-not-portable.fixed");
  story.interactions.find(i => i.effect.type === "remove").effect.item = "swram";
  assert.throws(() => initialState(story), /effect\.item: unknown object ID "swram"/);
});

test("an inside condition distinguishes a fixed item, a misspelled item and a missing container", () => {
  const story = translated("m08-not-portable.fixed");
  const when = story.hints.find(hint => hint.id === "telling").if;
  when[0] = { item: "stove", inside: "hive" };
  assert.throws(() => initialState(story), /objects\.stove\.portable: hints\.telling\.if\[0\]\.item/);
  when[0] = { item: "swram", inside: "hive" };
  assert.throws(() => initialState(story), /\.item: unknown object ID "swram"/);
  when[0] = { item: "swarm", inside: "hv" };
  assert.throws(() => initialState(story), /\.inside: unknown object ID "hv"/);
  when[0] = { item: "swarm", inside: "private\ntext" };
  assert.throws(() => initialState(story), /\.inside: unknown object ID\. Use an ID from objects\.$/);
});

for (const [name, diagnostic] of [
  ["m02-route-typo", /locations\.yard\.routes\.gap\.to: unknown destination "orchrad"/],
  ["m03-condition-typo", /objects\.swarm\.take\[1\]\.if\[0\]\.held: unknown object ID "baskt"/],
  ["m04-if-shape-detail", /locations\.yard\.details\[4\]\.if: expected a list/],
  ["m05-if-shape-requires", /interactions\.tell\.requires\[1\]\.if\[0\]: expected an object/],
  ["m06-field-typo", /interactions\.knock\.requires\[1\]\.otherwize: unknown field/],
  ["m07-optional-field-typo", /objects\.key\.initalDescription: unknown field/],
  ["m08-not-portable", /objects\.swarm\.portable: .*true/],
  ["m09-known-without-fact", /objects\.hive\.discovery: .*\.known.*"hive"/],
  ["m11-builtin-name", /interactions\.take: reserved action ID/],
  ["m12-counter-typo", /interactions\.tell\.requires\[1\]\.if\[0\]\.complete: unknown counter "knock"/],
  ["m14-duplicate-id", /objects\[5\]\.id: duplicate ID hive/],
  ["m15-text-too-long", /interactions\.tell\.effect\.ending: expected at most 500 characters/],
]) {
  test(name + " points to the mistaken declaration or reference", () => {
    assert.throws(() => initialState(translated(name)), diagnostic);
  });
}

// Claude's original 16-turn route starts with taking the key, without reading the almanac.
const route = { version: 1, turns: smoke.turns.slice(1) };
for (const name of [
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
