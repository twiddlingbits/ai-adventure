# Classic development tools

These commands are for contributors working from a clone of [AI Adventure](https://github.com/twiddlingbits/ai-adventure). Run them from the repository root with Node.js 24 after `npm ci`. For the installed toolkit, see [Write a Classic text adventure](../authoring/classic/README.md).

## Run the example cases

```sh
npm run test:adventure -- authoring/classic/templates
npm run test:adventure -- examples/classic/the-last-tram
```

The [six-move Tram demo](../examples/classic/the-last-tram/tests/demo.case.json) uses `replies`. Run `npm run dev` to play that recorded case in a browser.

To inspect one case at a time, run the following commands. Each starts fresh.

```sh
node scripts/classic/try-adventure.mjs authoring/classic/templates/starter.json --case authoring/classic/templates/tests/win.case.json
node scripts/classic/try-adventure.mjs authoring/classic/templates/starter.json --case authoring/classic/templates/tests/visit.case.json
node scripts/classic/try-adventure.mjs authoring/classic/templates/starter.json --case authoring/classic/templates/tests/return.case.json
```

The first case wins. The second reaches the garden without the kite. The third returns for it and wins. Each command starts fresh. Run just the adventure path to check that the file loads.

Add `--trace` to inspect each request, the recorded replies and the result. A trace can reveal answers. Add `--check-live` for a local estimate of whether the opening briefing fits. A long sequence may still exceed the request limit later in the turn.

For a repository example, run `npm run build:adventure -- examples/classic/my-story` with your folder name. To include the game in the local menu, add its path to the `classic` list in `examples/local-menu.json` and restart `npm run dev:adventures`. Live play requires a configured model and incurs usage costs.

## Try an adventure with two solutions

[Telling the Bees](../examples/classic/telling-the-bees) adds a hidden route, two ways to gather a swarm and a mistake the player can recover from. The three cases use the same adventure file. Run them from the project directory.

```sh
node scripts/classic/try-adventure.mjs examples/classic/telling-the-bees/adventure.json --case examples/classic/telling-the-bees/tests/smoke.case.json --check-live
node scripts/classic/try-adventure.mjs examples/classic/telling-the-bees/adventure.json --case examples/classic/telling-the-bees/tests/balm.case.json
node scripts/classic/try-adventure.mjs examples/classic/telling-the-bees/adventure.json --case examples/classic/telling-the-bees/tests/wrong-hive.case.json
```

Each path should win. The swarm travels inside the carried basket. Examine the basket before and after gathering it, then drop and recover the loaded basket. Check that both hive deposits and recovery from the painted hive preserve the swarm’s position. `carrying` tests direct possession, so check the basket and its contents separately. In the smoke case, find the `unbolt gate` turn. Its case checks both that the action succeeded and that `state.properties["gate.open"]` became `true`, so if you change the rule the runner can identify the first disagreement. In the third case, notice how emptying one hive makes it possible to try the other. For a shorter example of two items that can pay the same toll, see [The Night Ferry](../examples/classic/night-ferry/adventure.json).

## Let your assistant try the Game Master's role

Ask your assistant to create a temporary local file named `case.json` in the project root with the following contents. Keep incomplete cases and intermediate replies out of the suite.

```json
{"version":1,"turns":[{"text":"Open the gate and go south."}]}
```

The assistant can now act as the Game Master one request at a time. The runner stays offline and never calls a paid provider to fill a gap. The assistant's own service may use a network and may charge for its work.

1. Run `node scripts/classic/try-adventure.mjs authoring/classic/templates/starter.json --case case.json --next`. Give the acting Game Master only the returned `request`. Keep the answer key and assertions separate.
2. Save the returned `key` and one model reply in `reply.json`. For example, use `{"key":"…","reply":{"call":{"name":"attempt_action","arguments":{"verb":"open","targetId":"gate"}}}}`. Replace the ellipsis with the actual key.
3. Run `node scripts/classic/try-adventure.mjs authoring/classic/templates/starter.json --case case.json --append reply.json --out next-case.json`. The runner writes a new case without displaying the answer key. Run `--next` on that new case, save the new key with the next reply, and append again to a fresh output path. The updated request shows whether the move south is possible.
4. After both actions succeed, append a final reply such as `{"text":"You slide the bolt and step into the garden."}` inside the same key-and-reply wrapper. A numbered choice may instead ask for `{"narration":{"outcome":"succeeded","line":"…"}}`. When the runner reports completion, replay the completed case without `--next` to read the player transcript.

Each append replays from the start and writes a new file. It does not keep a running session. If a reply is missing, the case is incomplete, even if earlier actions succeeded. If a key is stale, run `--next` again. Advance `revision` by one when manually editing or rewinding a case. The append command advances it automatically.

Add expectations to the completed case and save it under your adventure’s `tests/` as `crossing.case.json`. Run the folder again. Discard the scratch files and keep real player transcripts private.

A fresh assistant that has never seen your draft makes a better test of the briefing. Record which assistant acted and what it could see. Its success does not prove that the live Game Master will make the same choices. Repeat the same words with the intended live model before judging the dialogue.

## Find the clues affected by a change

Suppose you want the [last tram](../authoring/classic/TRAM.md) to arrive after three paid rings. Ask your assistant to work on a copy.

> Before editing, show me which rules count the rings or check for arrival. List the clues, private solution outline and tests you suspect will be wrong, and tell me why. Change the rule in the copy and try the old solution. Can the player still recover and board?

The bell records its count in `bell.ringCount`. Your assistant can look it up in the original game with this local command.

```sh
node scripts/classic/try-adventure.mjs examples/classic/the-last-tram/adventure.json --references bell.ringCount
```

The [reference report](../authoring/classic/FORMAT.md#review-a-change-by-id) separates direct links from related material to reread. The boarding rule checks the property directly. It can stay as written. The inscription never names the property, but “One fare. Two rings.” would now mislead the player. Update the objective’s private `gmSolution` outline too. Check gentle and stronger help and the offered solution immediately after paying, after one ring and after two, both with and without reading the inscription. Offline recorded replay does not synthesize live hints. Try boarding after two rings, ring once more and confirm that boarding works.

For natural phrasing, humor and surprises, arrange a live Game Master test with an agreed budget. The offline run alone cannot tell you how the live Game Master will respond. The default AI model for live games is GPT-6.1 Terra.

Continue with [Design fair Classic puzzles](../authoring/classic/PRINCIPLES.md) for a review or follow [The Last Tram](../authoring/classic/TRAM.md) through the engine.
