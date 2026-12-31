# 06K · Mobile play and private playtest review

The [plan](PLAN.md) is complete locally through `00da4fb`. Local main includes the reviewed 06J cast work, the [phone layout](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/player/thinking/mobile.mjs), narration follow and the [author playtest guide](../../../authoring/PLAYTEST.md). No release, production change, catalog edit, Classic rule change or new speech request.

## Player checks

An illustrated adventure ran locally with a live GM and voice controls enabled. The player took an object, travelled through a picture door while preserving a typed draft, travelled by a text exit from Notes, won with a compound move and undid the ending. The room and inventory reflected reachability after travel. The ending changed the task, recorded one puzzle, and Undo restored the earlier state. Six GM responses across an opening check and the full game reported no issues, five entertainment ideas and four optional challenges. No suggestion was applied.

- The initial phone run reproduced a long opening pushing the command off-screen. Giving the story a bounded scrolling area fixed it. At 390 × 844 the full scene, five object names and input fit. At 390 × 410 the items moved beside the scene. A second layout issue pushed Notes onto an extra row. Resetting its grid position kept the prompt on one line.
- Synthetic views exercised both themes, 12 nearby items plus six carried, turning around, a failed or absent picture, a long unmarked exit, retry and recovery, and text play. At 375 × 405 the retry message, complete art, items, story and command stayed accessible together. Checked 320-pixel width, landscape, and a return to desktop. The tests used browser viewport sizes. No physical phone keyboard was tested.
- The browser test used a simulated audio clock. The highlight advanced, scrolling back suspended automatic movement, Follow narration returned to the current phrase and Stop released it. Independent review reproduced a backward jump when duration arrived late, then verified the correction. Phrase timing remains approximate. These checks do not assess voice quality.

## Author trial

A private test used two copies of an illustrated puzzle, one with conflicting rules about whether a fixed object could be removed. The previous and revised GM briefs each had two runs per copy with Terra. Each run included an opening and the same synthetic attempt. The order of conditions was reversed in the second batch.

| Evidence per brief | Previous | Revised |
| --- | --- | --- |
| Responses reporting the planted contradiction | 4/4 | 4/4 |
| Responses reporting an issue in the control | 0/4 | 0/4 |
| Conflict moves naming both passages and the ruling made | 0/2 | 2/2 |
| Entertainment ideas | 6 | 6 |
| Optional challenges | 4 | 4 |

The revised notes made it easier to trace a ruling back to the module. Detection and timing were unchanged. One explicit contradiction and one model give limited evidence about subtle ambiguities. Keep player observations and a fresh reading independent of the GM. The new structural facts make it possible to compare task changes, unpictured item positions and branch counts without storing player text in those fields. A missing picture or unchanged task alone cannot prove a defect.

## Verification

The plan and implementation received independent review. The final focused run passed 27 checks. Ten independent simulated transitions restored the original controls and labels. Both `npm test` and `npm run test:all` passed all 1,003 tests with a sibling catalog. `npm run check`, `npm run docs:check` and `npm run toolkit:test` passed. The local package retained the current development version. Private drafts, notes, screenshots and playtest logs stay outside Git.
