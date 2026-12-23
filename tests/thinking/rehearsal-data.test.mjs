import assert from "node:assert/strict";
import { test } from "node:test";
import { fixtureStory } from "../../backend/thinking/story-modules.mjs";
import { validScene } from "../../engine/thinking/session.mjs";
import dragon from "../../adventures/thinking/catalog/the-dragons-small-lair/tests/illustrations.json" with { type: "json" };
import hollow from "../../adventures/thinking/catalog/the-hollow-that-answers/tests/illustrations.json" with { type: "json" };
import discovery from "../../adventures/thinking/catalog/telling-the-bees/tests/discovery.json" with { type: "json" };
import pickup from "../../adventures/thinking/catalog/telling-the-bees/tests/pickup.json" with { type: "json" };
import smoker from "../../adventures/thinking/catalog/telling-the-bees/tests/smoker.json" with { type: "json" };
import use from "../../adventures/thinking/catalog/telling-the-bees/tests/use.json" with { type: "json" };

// Catch stale references before paying to rehearse moves with a model.
for (const [key, steps] of [["dragon", dragon], ["hollow", hollow]]) {
  test(key + " rehearsals branch from earlier scenes and use real pictures and exits", () => {
    const { scene, art } = fixtureStory(key);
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
      if (step.save) {
        assert.ok(!positions.has(step.save), step.save);
        positions.set(step.save, step.image);
      }
    }
    assert.ok(steps.some(step => step.outcome === "won"));
  });
}

test("the Bees rehearsals use a valid starting scene and available illustrations", () => {
  const { scene, art } = fixtureStory("bees");
  assert.ok(validScene({...scene, ...pickup.scene}, art.images));
  for (const [, file] of [...discovery, ...smoker.flat()])
    if (file) assert.ok(art.assets.has(file), file);
  for (const step of use) {
    assert.equal([step.use, step.text].filter(Boolean).length, 1);
    if (step.image) assert.ok(art.assets.has(step.image));
    for (const file of [step.carrying, step.visible, ...(step.use ?? [])])
      if (file) assert.ok(art.assets.has(file + ".webp"), file);
  }
});
