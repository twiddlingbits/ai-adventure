# Shared terminal hosts and public game sessions

AI Adventure Kit `5a84ee6` includes the guide changes from `edc8158`. The five shared sources match Classic Adventure Kit `3858f21`. Take a Lantern `30f91e7` includes the guide test from `f7e28ff`. The reviewed catalog was `6576820`. These are local changes. The site still pins the published packages.

## What changed

The [session contract](../../decisions/066-host-contract.md) puts the Game Master, private state and validation behind an interface a trusted host can call directly. The [app example](../../../toolkit/APPS.md#build-your-own-player) reads a title, opens a game and passes the player's words to the session. The browser uses the same public projection over its existing transport. Terminal play needs no listening socket.

Each package includes the same scrolling and ANSI displays. Each connects its own input adapter. Classic accepts actions and the optional command helpers use a replaceable parser. Thinking takes prose. The host renders ordered reply parts and owns media playback. Think of a saved session as private data, even if you only plan to use the text player.

## Checks

- Type checks, guide checks and the full offline regression run passed. Both `npm test` with the catalog and `npm run test:all` passed 353 tests. With no catalog checkout, 306 passed and one catalog-dependent check was skipped. Setting an explicit invalid catalog path failed as intended.
- The installed package passed outside the checkout. Its consumer compiled against the public types. The scrolling player, ANSI fallback on pipes, assistant requests, browser preview, playtest report and OpenAI preview startup passed. The final archive was checked again after clarifying the missing-key instructions.
- Six local folders including the starter and the three published Thinking games passed a scripted title, opening, move and JSON save round trip through the packaged API. This checks the interface only. No live model or paid speech was used.
- An interactive Windows terminal showed the title, scene and reply, and restored the terminal on exit. FFmpeg rendered a WebP and a WebM still at two widths. Terminal audio checks used a substitute for FFplay. Actual speaker playback was not tested.
- Classic passed 255 catalog-inclusive tests, 41 comparisons in four configurations, 27 walkthrough checks, browser and package checks. Its standalone run passed 241 tests and 37 comparisons in four configurations. The custom parser test disabled all built-in parsing methods. Both Hollow editions covered 137 tracked messages each. Three existing messages in other games remain outside the paired walkthroughs.
- The website passed 69 tests on published dependencies and 55 combined preview tests with both local packages. The local build generated all 30 authoring pages.

Independent review found three issues. Rotating picture references could repeat an unchanged location in ANSI. Matching background sound could start again on every move. Undo after moving a silent save to a voice-enabled host could produce an invalid save. The fixes and regression checks passed review.
