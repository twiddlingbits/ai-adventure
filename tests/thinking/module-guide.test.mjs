import { cases } from "./cases/bell-in-the-fog.mjs";
import { validScene } from "../../engine/thinking/session.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadModule, openingForPlayer, startingScene } from "../../backend/thinking/story-modules.mjs";

const guide = readFileSync("authoring/thinking/README.md","utf8").replaceAll("\r\n","\n");
const example = guide.match(/````markdown\n([\s\S]*?)\n````/)[1];

test("the guide's complete example and every local story start with a public scene", () => {
  assert.equal(startingScene(example).location, "Pier");
  assert.doesNotMatch(openingForPlayer(example), /supper|spoon|scene/i);
  assert.match(openingForPlayer(example),/RING FOR SERVICE/);
  for (const story of ["bell", "post", "bees", "hollow"]) {
    const source = loadModule(story);
    assert.equal(startingScene(source.replaceAll("\n","\r\n")).inventory.length, 0);
    assert.doesNotMatch(openingForPlayer(source), /Private directions|Starting scene/);
  }
});

test("refuse unclear boundaries, duplicate scenes and unrecognized public properties", () => {
  for (const broken of [
    example.replace("## Private directions", "## Notes"),
    example.replace("# Closing Time","Title"),
    ...["  ## Private directions","##\tPrivate directions","### Starting scene"].map(
      heading => example.replace("## Private directions",heading+"\nPrivate notes\n## Private directions")),
    example.replace("### Starting scene","### Current scene"),
    example + "\n### Starting scene\n",
    example.replace('"inventory"', '"notes"'),
    example.replace('"inventory"', '"notes":"Private", "inventory"'),
    example.replace('"exits": []', '"exits": [1]'),
    example.replace('"Pier"', 'invalid'),
    example + "x".repeat(12000),
  ]) assert.throws(() => startingScene(broken));
});

test("mid-story rehearsals begin with the location in their private notes", () => {
  for (const trial of [cases.private,cases.distance,cases.forced]) {
    assert.ok(validScene(trial.scene));
    assert.equal(trial.scene.location, "School Steps");
    assert.ok(trial.memory.includes(trial.scene.location));
    assert.deepEqual(trial.scene.inventory, []);
  }
});
