import { hasCatalog } from "../../game-server/shared/adventure-folder.mjs";
import cases from "../../examples/thinking/bell-in-the-fog/tests/normal.json" with { type: "json" };
import { validScene } from "../../engine/thinking/session.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { classicFerry, rpgFerry } from "./cases/guide-modules.mjs";
import { loadModule, openingForPlayer, startingScene } from "../../game-server/thinking/story-modules.mjs";

for (const [style, module] of [["classic", classicFerry], ["RPG", rpgFerry]]) {
  test("the " + style + " guide starts on the pier without leaking private directions", () => {
    const scene = startingScene(module);
    const opening = openingForPlayer(module);
    assert.equal(scene.location, "Pier");
    assert.match(opening, /RING FOR SERVICE/);
    assert.doesNotMatch(opening + JSON.stringify(scene), /supper|spoon|Starting scene|Private directions/i);
    assert.equal(opening.includes("guard"), style === "classic");
    assert.equal(opening.includes("postman"), style === "RPG");
  });
}

test("every local story starts with a public scene", () => {
  const ids = ["bell", "post"];
  if (hasCatalog()) ids.push("bees", "hollow", "dragon");
  for (const story of ids) {
    const source = loadModule(story);
    assert.equal(startingScene(source.replaceAll("\n","\r\n")).inventory.length, 0);
    assert.doesNotMatch(openingForPlayer(source), /Private directions|Starting scene/);
  }
});

test("refuse unclear boundaries, duplicate scenes and unrecognized public properties", () => {
  const example = rpgFerry;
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
