# 3E.7 · Containers and atomic effects

Implementation `9123a37` follows the [reviewed plan](PLAN.md) and [decision 022](../../decisions/022-containers-and-effects.md). Format 9 requires fresh saves. All eight games and the starter now use it.

## What changed

The Customs Shed derives open, close and put from one fixed chest. That removed 50 lines of net JSON. Examine and take use the same item positions. The player can put the jewel back. Authored lid actions and transfers override defaults even when blocked. Containers support one level.

The Last Tram spends the token and sets `box.paid` together. A consumed token cannot be recovered from the box or trigger an ending for losing it. Undo restores both changes. The Night Ferry and Telling the Bees still transfer actual objects. Toll Bridge keeps the bottle after drinking.

A group accepts distinct Boolean property writes and at most one item spend. To preserve the existing choice of fares, a spend can name up to three eligible alternatives. The engine asks when several are carried. Other effect kinds stay single. We also renamed the Tram counter from `calls` to `bell-rings` and documented how the arrival event differs from the continuing view of a parked tram.

## Verification

- Compared 82 recorded turns before and after migration across three starter routes, three Bees routes, Last Proof and the Tram. Replies, visible scenes, briefings, recorded tool exchanges, hints and journals matched. Only the six Tram turns differed internally, with the renamed counter, paid property and spent token position.
- Independent plan review added checks for hidden items, supply guards, wrong offers, overrides and retry. Implementation review found that a transfer with an explicit landing could leave a second deposit path. Suppressing automatic put for every authored store on the target fixed it. A follow-up review caught a test expecting the old counter name. All 68 focused checks passed after correction.
- `npm run check` passed. `npm test` passed all 398 tests with none skipped. Coverage includes all built-in games, multiple containers, sealed and dark scenes, malformed groups, payment failure, costs, undo, restore, retry and endings.
- `npm run docs:build` checked and built all five pages. Verified the served reference, Tram walkthrough and format 9 starter. The initial Windows staging rename failed transiently and succeeded on retry.

All checks ran locally with recorded or substitute model responses. No live provider calls, hosting changes or release.
