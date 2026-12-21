# Step 3E.2 · Phase A verification

The checkpoint before implementation is `b10d619`. The local integration through `c372fdd` retires the offline English interpreter. The six changed runtime files in `engine/` lost 537 lines and gained 24. The separate developer runner and new tests account for additional code outside that count.

## What changed

- The engine receives individual checked operations. The model sees new targets as they become visible. The old whole-order check, `GameMaster.interpret` and `scriptedGM` are gone. Local directions, inventory, numbered answers and game controls remain.
- Interaction aliases are optional. Storage effects no longer accept `implicit`. The live Game Master can still pick up a visible object before using it. The Tram, Toll Bridge, Night Ferry and new bee fixture use the current format.
- [Case files](../../../authoring/classic/README.md#test-the-draft-locally) supply explicit responses at the adapter's transport boundary. Use `--trace` for local inspection. `--next` and `--append` support independent assistants. Keep expectations with the author. Each scripted turn reports **wording not checked**.
- The offline website rehearses six recorded Tram moves through the real handler. No paid provider is selected. Free-form play still requires an explicit live selection.

## Evidence

The original suite passed all 262 tests before migration and again under local recording. We captured the old synthetic operations and results for 24 command routes in six games. Their commands remain available as language inputs. A raw engine replay cannot exercise server undo. The converted cinema cases use the actual recovery controls.

| Check | Result |
| --- | --- |
| Evaluation setup | All 93 sample inputs, history and state matched the frozen baseline in the integrated checkout. The evaluation reviewer also matched 241 setup and reference turns and 44 cave route turns. |
| Offline evaluation scripts | 63 rows across orders, local expedition, discoveries and supplies. The old four-action Tram expectation contradicted its successful run. It now expects a win. A bell newly reachable after moving east can be examined. |
| [Telling the Bees](../../../adventures/classic/test/telling-the-bees/) | Smoke and lemon balm each win from a fresh start. A third route empties the wrong hive and wins. Both provider adapters used injected recordings. The gap check covers scene, journal, public targets and undo. |
| Blind rehearsal | A separate assistant received only one model request at a time for “Open the chest and take whatever is inside.” It opened the chest, saw the newly available ruby, took it and described the outcome. Replay confirmed the open empty chest and ruby in inventory. No solution or hints were provided. This tests the assistant's use of the briefing. Live interpretation is still unmeasured. |
| Review corrections | Reject stale replies and wrong arguments, keep answers out of rehearsal output, check the actual budget stop, detect an invalid action after a successful one and preserve one undo. Rehearsal must work with a zero provider budget. |
| Browser | The local picker showed only the recorded Tram. Real handler tests cover completion, reload by refresh, a blocked move, undo, restart, stale tabs, retries and session isolation. Chrome extension interference prevented a complete desktop and phone UI pass. Keep keyboard and narrow-screen verification open. |

The integrated checkout passed `npm run check`, all 273 tests in `npm test` and `npm run docs:build` for five pages.

## Phase B baseline

On the migrated original bee fixture without extra discoveries, five accepted actions produced a 39,301-character final request. With the review's extra scenery the fifth measured 59,414 and the sixth 64,023. The adapter rejected the sixth before transport. The game preserved all five effects and returned 3,203 characters of fallback prose. Reading the almanac first increased request sizes enough to hit the limit one action earlier. Record setup and knowledge as well as location when comparing runs.

The [regression test](../../../tests/classic/adventure-replay.test.mjs) deliberately reproduces the oversized request. Phase B should replace that expectation with successful delivery of six requests and the recorded final narration. No live provider comparisons, context compaction, new mechanics or deployment occurred in Phase A.
