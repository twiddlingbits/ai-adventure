# One starter per kit

The [starter](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/toolkit/templates/thinking/module.md) and [worked module](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/authoring/thinking/RPG.md#a-complete-module) use the same ferry adventure. An author can create a draft, follow the guide, change one fact and try the [rehearsal](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/toolkit/templates/thinking/tests/rehearsal.md) in the same folder. The [test game index](../../../examples/README.md#what-each-game-tests) explains what the other stories cover.

The [one teaching adventure rule](../../development.md#one-teaching-adventure) covers future guide and package edits. Implementation 7219e95 builds on e347f3a. The Classic companion change 59bc63a keeps both editions of *The Orchard*, their shared walkthroughs and the TypeScript tests in that package. *The Midnight Aviary* remains a repository test.

## Verification

- The documentation and TypeScript checks passed. All 345 automated tests passed with the catalog at b9938d8.
- The AI package installed in a temporary project. Both the installed command and a one-off npm invocation created drafts from the same module and rehearsal. A different folder name changed only the story ID in the module.
- The Classic package installed offline. Both editions passed their printed exercises and walkthroughs, and both ran in an isolated browser. All 226 tests passed. The 41 historical cases passed as actions and player commands in each format.
- Independent plan and implementation reviews found no outstanding issues. Comparing the archives with the earlier releases confirmed that each local build supplies a single teaching adventure. No package, website or catalog was published.

The installed files can be checked automatically. Whether the Game Master responds fairly to a new approach still needs playtesting. This pass used automated checks only. It kept the existing titles and game rules.
