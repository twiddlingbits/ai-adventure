# 04E and 04F · A public scene and a voice for the story

**Let the author decide what counts as a good solution.** A classic text adventure can ask players to work out one method. A natural RPG simulation can ask them to solve a problem by any credible means. The same Thinking prompt ran both. Both kept private notes and a separate player display without an extra call for the display.

[Plan](PLAN.md) · [Module guide](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/authoring/thinking/README.md) · [Decision](../../decisions/044-thinking-scene-and-voice.md) · [How the response works](../../architecture/thinking.md)

## What changed

The [tabletop study](../04a-thinking-experiment/STUDY.md) informed the guide's split between evidence on arrival, private information, characters' motives, physical limits and consequences. Give the Game Master a situation it can play. Quote an inscription exactly when its wording matters. Give it the facts of a hard-earned victory and room to recall the player's own choices.

The four private stories use a natural RPG voice with specific exceptions for fixed puzzles. The cave still requires the rhythm and an explicit finish. Mrs. Pell narrates the bees' return. A blind player wondered where this new speaker was, so the opening now identifies her as Tam's neighbor telling the story. In a fresh Astra run she remembered his paint-spattered boots. The new wording never made her an extra pair of hands in the yard.

The engine and web contributions are `c141999` and `cdac0ee`. The integrated adapter, prompt, client, scripts, guide, tests and story revisions are in `c4891f7`. The final cave adjustment is `e31b196`. Classic execution rules and the protected lifecycle are unchanged. Revised story hashes require new local journeys. No player records were deleted or published.

## What the model did

- **Same command, different author decisions.** In two Astra rehearsals, the heel of a boot struck the guard on the traditional puzzle. The wooden spoon could fit, and the author-required line survived. In the open version, the heel rang the bell. The captain improvised a different reaction on each run. In both styles, the player still had to board. The guide changes the fictional constraint along with the direction, so this tests author control over a whole scene. It does not isolate the style label.
- **Remembering a person.** The narrator invented a name, recorded both names and recalled them after three unrelated actions. The borrowed cap stayed on the explorer through Neri's rescue. The sealed parcel's contents stayed off the panel. These short checks cannot establish reliability over long games.
- **The cave.** Terra's first full run reached the same five wins, one loss and three unfinished cases as the [prior paired comparison](../04c-thinking-web/RESULTS.md). The additional noise case stayed in play. A rolled pebble and an improvised drumstick worked. The lamp reached four, one and zero units, the order stopped on the ledge, and the player could refill it. Both Terra and Astra kept quiet about how to stop the rattling until the player asked. Both awarded 15 for returning with both treasures and signing. Returning to the hut by itself did not end the game.
- **The bees.** The open basket showed the swarm when loaded, and a claim did not retrieve a basket left behind. The upwind smoke, branch shake, balm, wrong hive and recovery worked in the initial full run. Reading the almanac still disclosed the exact ritual. No tests used personal player transcripts.
- **One real disagreement.** Explicitly placing a clapper beyond reach led Terra to refuse both the pickup and the later journey. Classic allows the noisy pickup and northward journey, then interrupts at the roost. The revision distinguishes a desired manner of acting from a condition the player explicitly sets. Then the author described a sealed bell with a loose pellet. In the final six-command replay both models let the player pinch the casing, lift the cricket, go north and hear the rattle. Both stayed at the roost during the failed eastward crossing. The earlier oil replay also kept the known east exit visible and labeled it blocked by darkness. The lesson for authors is to describe the physical reason and say which part of an attempt can still happen.

## Live costs and limits

These are synthetic, local runs using the existing 04D evaluation allowance. The first two rows used the same paired runner but different subsets. The two guide rows used the dedicated rehearsal. Each completed move in these runs needed one model request. Time includes network and generation. Medians use the two middle samples.

| Initial exercise | Moves | Median | 95th percentile | Estimated cost |
| --- | ---: | ---: | ---: | ---: |
| Terra Low, all ten paired cases | 78 | 4.54 s | 7.10 s | $0.145587 |
| Astra Low, cave bonus, Bees and noisy crossing | 22 | 8.41 s | 10.83 s | $0.488278 |
| Astra Low, guide and continuity | 20 | 5.68 s | 10.09 s | $0.287112 |
| Astra Low, repeated guide and continuity | 20 | 5.93 s | 8.59 s | $0.318615 |

For the 72 Terra moves shared with [04D](../04d-thinking-cache/RESULTS.md), the median rose from 3.76 to 4.55 seconds and the cost from $0.086881 to $0.130942. The panel adds generated text. The prompts, modules and service conditions also changed. This is a historical comparison and does not establish a cause.

Across 244 logged synthetic moves over successive revisions and six independent blind moves, 248 returned accepted turns. The verified receipts totaled an estimated $1.997271. Two additional Terra requests timed out at 45 seconds during overlapping follow-ups and left $0.099093 in unverified reservations. Both affected routes, smoke and balm, finished on fresh runs. No automatic resubmission of an unverified paid request. See [issue 41](https://tztrack.turnzero.ai/issues/486dcc5f-ac7f-46b5-8087-e5f85c3bbb76/41). The local evaluation meter including prior experiments ended at $8.046109 of $10. Browser play uses a separate meter.

The 78-move Terra run was the initial end-to-end pass. Subsequent edits received focused live replays of affected situations, including the guide exercises, the revised Mrs. Pell ending, lamp depletion and the cricket. The final two-model test was limited to the cricket. Results reflect one sample of each route per run.

## Checks and reproduction

- `npm run check`, `npm test` and `npm run docs:build`. All 680 offline tests passed, including the existing Classic suite. Seven pages built after retrying the known Windows directory rename issue. The Thinking tests load the published template, reject ambiguous public boundaries, exercise one correction of an invalid scene and verify atomic undo and model switching. A seeded Bell fixture now places the panel and the notebook on the same bank.
- Isolated local browser with simulated replies. Checked the selector, retry after a lost connection, inert markup, emphasis after reload, undo including after victory, keyboard focus, a 100-character title and notices. Tested 320, 375, 667 and 1280 pixel widths. The mobile panel folds away when focus leaves. The desktop notes stay below the selector at the bottom of a long transcript.
- `node scripts/thinking/check-module.mjs adventures/thinking/catalog/telling-the-bees/module.md` is offline. For paid reruns, see [testing instructions](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/scripts/thinking/README.md). Use `node scripts/thinking/rehearse-guide.mjs astra` and `node scripts/shared/compare-modes.mjs terra thinking --cache-eval`. Keep diagnostic output private.

The model supplies the panel. Structural checks cannot tell whether a believable detail is wrong or reveals too much. Test panel and narration together, including just after a blocked passage, an interruption and an unexpected move.
