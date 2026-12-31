# 066 · Independent hosts and the public session contract

A player should be able to play the same adventure in a desktop app, a browser, a scrolling terminal or a full-screen terminal. No turn rule should depend on an HTML element, a screen width or an audio player.

## What the engines share

Both packages use `/engine` for the public session API and its TypeScript types. The package root covers authoring and loading. Browser-safe `/helpers` supplies presentation functions and, in Classic, the optional parser. A host can choose its own input and presentation without loading a second copy of either engine.

Both packages export `aboutEngine()`, `createSession()` and plain-text formatting helpers. The host can await synchronous or asynchronous operations. It reads the title before it starts the adventure, draws a current view, and appends ordered reply parts after an action. Drawing a new frame never spends a turn. Playing a sound is a separate request. The [app guide](../../toolkit/APPS.md#build-your-own-player) describes the calls and [public types](../../game-server/thinking/host-interface.ts).

Classic accepts resolved actions. A host may use its own parser, the supplied parser or buttons for specific actions. A location part can be an automatic arrival or the answer to an explicit command. Keep replies to LOOK and other intentional repetition. Thinking accepts prose. Its Game Master interprets the player's intent, so the host passes along the player's words. Terminal controls have a separate prefix. Each engine keeps its own rules for undo, ending a game and saving private state.

The direct Thinking session and the HTTP adapters share [turn preparation and acceptance](../../game-server/thinking/session-actions.mjs) and [public presentation](../../player/shared/game-view.mjs). Keep receipts, cookies, conflict checks and persistence in the transport that needs them. Keep private modules, notebook entries, prompts, image selection descriptions, voice direction and credentials inside the trusted process. Issue media references for the current public view and retained entries. Show only public captions. Maintain a separate background identity so a continuing loop can play across revisions.

## Sharing without a runtime dependency

[Classic Adventure Kit](https://github.com/twiddlingbits/classic-adventure-kit) maintains the two terminal displays, their input and display types, text utilities and the reply formatter. Update the checked copies with `node scripts/shared/sync-terminal.mjs ../classic-adventure-kit --write`. Run the same command without `--write` to verify them. Each package builds from its own checkout. The Thinking adapter supplies the async session and optional media. The Classic adapter resolves commands. Neither package loads the other.

## Verification

Exercise a title, an explicit look, arbitrary prose, restore and undo with a scripted provider. Check withheld pictures, captions, stale references and continued background sound. Test the installed terminal and browser commands separately. Verify a site preview with both local packages before coordinating a release. Library consumers should also read [the earlier package decision](056-package-interfaces.md).
