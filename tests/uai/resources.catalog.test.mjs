import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { catalogFolders } from "../../scripts/dev/catalog.mjs";
import { moduleStory } from "../../adventure/read-folder.mjs";
import { illustrate, readIllustrations } from "../../adventure/illustrations.mjs";
import { engine } from "../../api/engine.ts";

// No game-specific puzzle data. Compare the two readers on real reviewed bytes
// and exercise a generic scripted opening for each illustrated adventure.
for (const directory of catalogFolders("thinking")) {
  const listing = JSON.parse(await readFile(join(directory,"listing.json")));
  const source = {entry:listing.entry, listing, read:file=>readFile(join(directory,file))};
  const story = moduleStory(await readFile(join(directory,source.entry),"utf8"));
  test(story.title+" portable art and folder builds agree", async () => {
    const portable = await readIllustrations(story,source);
    const folder = illustrate(story,join(directory,"images"));
    assert.equal(portable.hash,folder.hash);
    assert.deepEqual(portable.art.images,folder.art.images);
    const location = folder.art.images.find(image=>image.kind === "location");
    let requests = 0;
    const open = () => engine.createSession(source,{async callLanguageModel({input}) {
      requests++;
      const {images,module} = JSON.parse(input);
      assert.deepEqual(images,folder.art.images);
      assert.equal(module,story.module);
      return JSON.stringify({reply:"Opening.",edits:[],outcome:"playing",handout:null,newlySolved:[],
        scene:{location:"Here",description:"A starting point.",image:location.file,
          objective:"Look around.",optionalObjectives:[],exits:[],visibleObjects:[],inventory:[]}});
    }});
    const session = await open();
    await session.start();
    const first = session.getPlayerView().illustration;
    const save = JSON.parse(JSON.stringify(session.snapshot()));
    session.close();
    const restored = await open();
    await restored.restore(save);
    const picture = restored.getPlayerView().illustration;
    assert.notEqual(first.ref,picture.ref);
    const cancel = new AbortController();
    await assert.rejects(restored.openMedia(first.ref,cancel.signal),/unavailable/);
    const {body} = await restored.openMedia(picture.ref,cancel.signal);
    const bytes = Buffer.from(await new Response(body).arrayBuffer());
    assert.ok(bytes.equals(folder.art.assets.get(location.file).bytes));
    assert.equal(requests,1);
    restored.close();
  });
}
