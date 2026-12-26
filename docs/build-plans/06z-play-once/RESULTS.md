# 06Z · Single-play location illustrations

Local implementation `76d4d78` adds optional `loop: false` for a Thinking location WebM. The illustration holds its last pose until the player chooses Replay or leaves the scene. The player can take an action at any point. The clock, the solution and turn costs stay with the adventure.

## Verification

- Type checking, guide validation and the packed toolkit installation tests passed. Both engine test runs passed 1,100 checks with a private catalog copy. The focused set passed 19 tests.
- Independent review reproduced a replay on turning back around and an opening that stayed finished on restart. The player now keeps the one-shot front view while facing away and discards it on a successful new start. A regression covers the front view across turns. Review instructions now distinguish a held final pose from a loop join.
- A scripted Thinking session in isolated Chrome at 1280, 390 and 320 CSS pixels exercised the location controls, enlargement, Replay, Undo, both endings and reduced motion. The desktop command measured 15 pixels and the mobile command 16. The outcome measured 16 pixels and the italic title measured 30 on desktop and 24 on mobile. No horizontal overflow or script errors occurred.
- The motion check used existing footage with the single-play flag in a disposable copy. The test double supplied the responses. No live Game Master feedback was collected from this UI check.

## Adventure handoff

Keep the original two actions on the ledge. The warning after the first action is the place for the raised head and flaring nostrils. A leap on either action still allows a separate strike in midair. The original module, illustrations and tests are unchanged. After the artist shows the two new clips to the owner, review them independently and verify the warning and caught ending against the real game before any catalog promotion.
