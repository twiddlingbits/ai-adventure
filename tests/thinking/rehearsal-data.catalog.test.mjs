import { catalogJSON } from "../../game-server/shared/adventure-folder.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { fixtureStory } from "../../game-server/thinking/story-modules.mjs";
import { validScene } from "../../engine/thinking/session.mjs";
import { stagePosition } from "../../scripts/thinking/rehearsal.mjs";
const dragon = catalogJSON("thinking/the-dragons-small-lair/tests/illustrations.json");
const hollow = catalogJSON("thinking/the-hollow-that-answers/tests/illustrations.json");
const discovery = catalogJSON("thinking/telling-the-bees/tests/discovery.json");
const pickup = catalogJSON("thinking/telling-the-bees/tests/pickup.json");
const smoker = catalogJSON("thinking/telling-the-bees/tests/smoker.json");
const use = catalogJSON("thinking/telling-the-bees/tests/use.json");

// Catch stale references before paying to rehearse moves with a model.
for (const [key, steps] of [["dragon", dragon], ["hollow", hollow]]) {
  test(key + " rehearsals branch from earlier scenes and use real pictures and exits", () => {
    const { art } = fixtureStory(key);
    const folder = key === "dragon" ? "the-dragons-small-lair" : "the-hollow-that-answers";
    const scene = catalogJSON("thinking/" + folder + "/tests/opening.json");
    assert.ok(validScene(scene, art.images));
    const pictures = new Map(art.images.map(p => [p.file, p]));
    const positions = new Map([["start", scene.image]]);
    for (const step of steps) {
      assert.ok(positions.has(step.from), step.from);
      assert.equal([step.text, step.exit, step.use].filter(Boolean).length, 1);
      if (step.exit) assert.ok(pictures.get(positions.get(step.from)).markers.includes(step.exit));
      assert.equal(pictures.get(step.image)?.kind, "location", step.image);
      if (step.handout) assert.equal(pictures.get(step.handout)?.kind, "handout");
      const items = (step.use ?? []).map(file => file + ".webp");
      for (const file of [step.carrying, step.visible, step.setup?.item, ...items])
        if (file) assert.equal(pictures.get(file)?.kind, "object", file);
      for (const file of step.outOfReach ?? []) {
        assert.equal(pictures.get(file)?.kind, "object", file);
        assert.notEqual(file, step.visible);
        assert.notEqual(file, step.carrying);
      }
      if (step.save) {
        assert.ok(!positions.has(step.save), step.save);
        positions.set(step.save, step.image);
      }
    }
    assert.ok(steps.some(step => step.outcome === "won"));
  });
}

test("the Bees rehearsals use valid scenes and available illustrations", async () => {
  const { art } = fixtureStory("bees");
  assert.ok(validScene(catalogJSON("thinking/telling-the-bees/tests/opening.json"), art.images));
  const state = await stagePosition(pickup, art.images);
  assert.deepEqual(state.scene, pickup.scene);
  assert.equal(state.memory, pickup.memory);
  for (const [, file] of [...discovery, ...smoker.flat()])
    if (file) assert.ok(art.assets.has(file), file);
  for (const step of use) {
    assert.equal([step.use, step.text].filter(Boolean).length, 1);
    if (step.image) assert.ok(art.assets.has(step.image));
    for (const file of [step.carrying, step.visible, ...(step.use ?? [])])
      if (file) assert.ok(art.assets.has(file + ".webp"), file);
  }
});
