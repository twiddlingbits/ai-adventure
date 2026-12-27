# 06Z · Single-play location illustrations

Local implementation `76d4d78` adds optional `loop: false` for a Thinking location WebM. The illustration holds its last pose until the player chooses Replay or leaves the scene. The player can take an action at any point. The clock, the solution and turn costs stay with the adventure.

## Verification

- Type checking, guide validation and the packed toolkit installation tests passed. Both engine test runs passed 1,100 checks with a private catalog copy. The focused set passed 19 tests.
- Independent review reproduced a replay on turning back around and an opening that stayed finished on restart. The player now keeps the one-shot front view while facing away and discards it on a successful new start. A regression covers the front view across turns. Review instructions now distinguish a held final pose from a loop join.
- A scripted Thinking session in isolated Chrome at 1280, 390 and 320 CSS pixels exercised the location controls, enlargement, Replay, Undo, both endings and reduced motion. The desktop command measured 15 pixels and the mobile command 16. The outcome measured 16 pixels and the italic title measured 30 on desktop and 24 on mobile. No horizontal overflow or script errors occurred.
- The motion check used existing footage with the single-play flag in a disposable copy. The test double supplied the responses. No live Game Master feedback was collected from this UI check.

## Follow-up on illustration controls

After testing the phone layout, we removed manual Play, Pause and Replay for illustrations. A loop plays automatically while visible. A single pass holds its final frame for the visit. The reduced-motion preference and a blocked start still give a readable view. Narration, enlargement, turning around and retrying a failed load remain separate actions.

The scripted Dragon preview showed the animated location and handout without playback controls at 390 pixels. Opening the menu paused the scene and closing it resumed motion. At 1280 pixels, enlarging the scene preserved the animation. Voice buttons remained available. The browser check used offline replies with live speech disabled, so it generated no GM feedback. All 10 video tests and 1,101 tests with the matching preview catalog passed.

## Adventure handoff

Keep the original two actions on the ledge. The warning after the first action is the place for the raised head and flaring nostrils. A leap on either action still allows a separate strike in midair. The original module, illustrations and tests are unchanged. After the artist shows the two new clips to the owner, review them independently and verify the warning and caught ending against the real game before any catalog promotion.

## Replay after a single pass

Players can now watch a completed scene again with **Replay video**. The circular arrow appears on the final frame in both the scene and the enlarged view. It hides during playback. Loops still play without controls. Replay seeks the existing video to the start and leaves the turn, narration and sound effects alone.

Independent review caught two edge cases. Replay now measures the clickable areas for exits and objects, using space beside the illustration if no position is clear. Closing the enlarged view recalculates the position even if the clip finished there without a resize.

In a scripted Dragon playtest, the opening loop had no control. The path clip finished in the enlarged view, returned to the scene and replayed from the start. A test object covering the entire ledge illustration left Replay accessible beside it at 390 and 1280 pixels. Keyboard activation also restarted the clip. Replaying the capture left Defeat and Undo in place without adding a move.

The scripted replies generated no GM feedback on issues, entertainment or difficulty. Automated tests cover reduced motion, blocked playback, errors, repeated replay and reuse of the same video.

All 13 video tests passed. Both full runs passed 1,104 tests with the matching catalog. Type checks, authoring documentation checks and the installed toolkit checks passed.
