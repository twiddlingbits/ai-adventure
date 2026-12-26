# 06Y · Silent WebM illustrations

Implemented locally through `c013935`. A Thinking author can choose a still WebP or a silent VP9 WebM per illustration. Both use the same manifest and authorization checks. The player requests visible media, carries an unchanged scene through a reply and pauses video when it goes out of view. A player can pause the illustration independently of narration. The exit marker remains the ivory arch from 06X. Fast mode is now in the game menu.

The reader validates the container and one silent VP9 track. It strips identifying container metadata from the playable stream and the anonymous review copy. Review revisions still depend on the original input, so editing metadata invalidates a pending review. Controls, captions, target coordinates and author-only conditions survive the review workflow. Independent review checked a mixed build and the separation between playable bytes and review revisions. Follow-up checks covered preserving paused items when the inventory changes and deferring covered stills.

## Checks

- `npm run check`, `npm run docs:check` and `npm run toolkit:test` passed. Both `npm test` and `npm run test:all` passed 1,096 tests. The latter used a private catalog copy with the local package and WebM file checks. All six stories validated and the 22 Classic cases passed.
- At 1,280 and 390 pixels, local Chrome played a 1,616,944-byte opening on one transfer through a loop, zoom and an unchanged reply. The final checks observed playback already underway 374 and 320 ms after the media request started. These are upper bounds on this computer. Revalidating a buffered route returned 304 without another payload. All eight loops crossed their joins in the player. A few frames dropped. No sampled marker or object target failed its hit test.
- Independent observers reviewed the anonymous stills and videos. The second pass included every frame at reduced size. Full-resolution inspection used samples. Reviewers distinguished both fire viewpoints, the closed and open eyes, and a warning without a premature attack. Subtle falling gravel was easier to miss. Essential movement stays in the text.
- Four live GM routes included recovery through Undo. A separate opening and 32 saved-state cases passed twice. The GM identified an ambiguous source of loose gravel on both retreats. The authoring draft now places it at the ledge entrance. Neither case raised the issue again. Entertainment suggestions included a metallic tick from a moving coin. Optional challenges included timing a leap. Neither changed the puzzle.
- Repeating the four routes with critique off reproduced all 20 scene, handout and outcome observations. One optional pickup sound varied. A separate live phone-sized game verified the clue through Examine and a typed inspection, the menu's two named routes and the arch's action. Scripted browser checks ran without GM feedback.

## Release boundary

This is a local candidate. Keep the revised catalog draft separate until its validator and website can use the matching published package. The catalog file allowlist still needs to accept WebM in the release integration. No npm release, website deployment or production storage change was made. A physical phone, listening quality, production range handling, host limits and billed transfer remain unverified. Check those before promotion using the [plan](PLAN.md).
