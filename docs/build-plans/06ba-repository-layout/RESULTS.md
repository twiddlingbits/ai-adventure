# 06BA · Verification

Implementation `c086069` groups the source by responsibility. See the [source map](../../architecture/README.md#where-code-belongs) and [decision 067](../../decisions/067-repository-layout.md). The [catalog](https://github.com/twiddlingbits/universal-adventure-catalog/commit/b7e8286ec6e4e2d4d0054e789df69fc3a2910a24) follows the new guide paths. The [website](https://github.com/twiddlingbits/take-a-lantern/commit/fda0c0bb3aa5d1baf9be5d8e0eccdc09fcd2183f) reads either guide layout and keeps the public URLs.

## Checks

- TypeScript and documentation checks passed. The standalone suite passed 320 checks and skipped one catalog case. The complete suite passed all 367. The build produced the two example games and three published Thinking games. All five shared terminal files matched Classic.
- The installed archive passed the authoring, terminal, preview and TypeScript consumer checks. A new draft resolves its guides beside the file printed by `aak guide`. The earlier browser imports and the web imports resolve to the same module and HTML fragment.
- Chrome loaded the development menu at 390 and 1280 pixels without resource errors or horizontal overflow. Requests for private source returned 404. The packaged CLI also served the starter from a checkout. The desktop adapter ran in memory. The Windows Electron launch and reopen check remains for the release workflow.
- All 14 catalog tests passed. The website passed 70 checks with published dependencies and again with the candidate archive. The sitemap matched. The combined local preview built 30 guide pages and passed 55 checks.

## Lessons

The installed TypeScript consumer caught a stale type import that the development build accepted. A separate check of the generated project instructions caught references to the former puzzle and publishing paths. The contributor guide now builds the browser preview before starting it. Keep the full template and both generated views together when changing the player.

The package version, live website and game data are unchanged by this source update.
