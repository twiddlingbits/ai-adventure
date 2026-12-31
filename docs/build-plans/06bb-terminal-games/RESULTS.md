# 06BB · Local verification

AI Adventure Kit `43b410b` and Classic Adventure Kit `ffe8a54` each expose `play(import.meta.url)` from `/player/terminal`. The launcher is the game package’s npm executable. It selects a terminal display and passes the installed story and a per-package player directory to the existing kit. The engines and ordinary author command lines are unchanged.

The [publishing guide](../../../authoring/PUBLISH.md#publish-a-terminal-game-on-npm) uses the installed copy of *The Last Ferry*. The Thinking package checks pack the printed manifest and launcher, install the archive with a candidate kit, run it through npm, and exchange opening and move requests with a simulated assistant. They verify plain fallback, private logs, restore history, cleanup and rejection of unsupported paid options. The Classic package checks exercise the printed JSON edition and compiled TypeScript, including save and restore across launches.

Both kits passed their local checks, regression suites with catalog `1673a24` and installed package tests. The Classic browser checks and Thinking guide checks passed. In separate interactive ANSI sessions started with local `npx --offline`, *The Orchard* reached victory and *The Last Ferry* accepted an assistant's opening, a player move and a checkpoint restore. These were distribution checks, with no human playtest or GM critique. No paid model or speech calls were made.

An independent review identified two corrections. The assistant prompt now explains the reply envelope and treats story text as fiction. The history test checks separate runs for the original and restored game. Allowing the kit to identify a game by package name keeps the data path stable across updates. Run only one copy of a given Thinking package per user at a time. Its assistant queue is shared. Checkpoints remain in memory.

One repeat of the package check timed out while starting npm for each assistant exchange. The test still launches both players and verifies the GM command through npm, then calls the installed executable directly for the assistant loop. The interactive ANSI check also exercised the full npm path for each request and reply.

## Integration with the new repository layout

After the [repository reorganization](../06ba-repository-layout/RESULTS.md), the public launcher lives in `api/terminal.mjs`. The launcher and `aak play` share the host in `player/terminal/host.mjs`. The package still exports `ai-adventure-kit/player/terminal`. The documentation checks and all 367 regression tests passed with catalog `b7e8286`.
