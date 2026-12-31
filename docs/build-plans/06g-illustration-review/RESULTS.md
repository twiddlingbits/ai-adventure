# 06G · Independent illustration review

Implementation `064102d`. The [authoring guide](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/authoring/thinking/ILLUSTRATIONS.md#keep-a-prompt-history) explains how to record the prompt, review the final export and handle discrepancies. The installed and generated instructions both point authors to that workflow. The catalog contributor guidance is at `8446b54`. The story remains a local draft.

## What we checked

- The toolkit creates randomly named copies of the listed still WebPs without embedded metadata. An independent visual reviewer receives the copies and a neutral brief. A separate assistant compares observations to the module afterward and writes reviewed private descriptions. The command makes no model calls. The authoring assistant records prompts and revisions in `ART-PROMPTS.md`. These steps depend on that assistant following the instructions.
- The apply command checks the reviewed version, public/private fields, type and size limits before replacing the file. It preserves unedited text and ignores no invalid edit in a batch. Reverse views are reviewed separately. A standalone cover is outside the manifest.
- Independent code review led to metadata removal, cleanup after a failed export, stricter encoding checks and preservation of untouched JSON strings and file permissions. Six focused tests passed on Windows. The Unix permissions assertion runs only on Unix.
- Type checking, guide checks and installed package tests passed. Both `npm test` and `npm run test:all` passed 949 tests. The catalog passed all six validation tests, all six games and 22 Classic cases against the locally packed toolkit. The published 0.4.2 pin still expects the old Thinking module format. Upgrade both consumers with the next approved release before promoting the catalog. Existing Thinking saves with an earlier story hash need a fresh game.

## What the pictures showed

An independent reviewer opened 15 anonymous images from *The Dragon’s Small Lair*. The descriptions now preserve selection conditions alongside visible details. The elevated fire illustration showed the drop and the blast from below. The victory prompt contradicted the module. Another blind comparison placed the original blade behind the head spines and the corrected guard on the golden eye. A separate reviewer saw the new falling silhouette only in the enlarged eye, as the author requested. Both regressions are in the draft’s `tests/rehearsal.md`. These checks used the exported art. Phone rendering still needs a device check.

## Playtests and feedback

The independent process review identified a spoiler in blind testing and insufficient checks on actual art. The [playtest guide](../../../authoring/PLAYTEST.md) now separates blind play from author review, asks for visual inspection every turn and distinguishes a subtle cue from giving away a consequence. Feedback stays in private reports. Group repeated suggestions after play. Keep them out of subsequent GM prompts.

The original 24-response trial and eight follow-up responses had empty feedback. After the prompt revision at `19092a4`, a broader 18-response rehearsal returned 25 observations across 15 responses. The GM identified no issues in that run. The prompt asks for creative ideas at openings and endings. A defect still needs evidence.

With the final illustrations, a 10-response Terra playtest returned 13 suggestions, including four variations on a pebble hitting the dragon’s snout. A trembling coin on the ledge and a callback to the opening coin stood out. The GM recorded no defects. Its notes matched all ten raw feedback fields. Initial descent, return for the sword, second descent, Undo, retreat from the ledge and the aimed leap produced the expected main images. All 30 fetched image files matched the draft.

An ordinary six-response replay completed the aimed leap and matched all 20 image files. It produced no review entries. The ordinary victory still included a sword icon. The feedback run ended without one. The check pooled nearby and carried objects. Track the two lists separately at the next rehearsal under tzTrack #26. These directed runs exercised play with knowledge of the solution. They do not establish that a new player can discover it. Together the two final rehearsals cost $0.035923. No suggestions were applied to the plot, and nothing was published.
