# 056 · Public package interfaces

A desktop app needs the same moves, saves and retries as a hosted game. Binding these features to an HTTP listener made a private, single-player game open a network port. The website also had to compile a second copy of the engine's source and maintain its own database adapter.

Keep gameplay in `engine/`, model calls and session handlers in `game-server/`, the reusable interface in `player/` and the command line and preview server in `toolkit/`. Development games live in `examples/thinking/`. This updates [042](042-repository-layout.md), [047](047-adventure-folders.md) and [054](054-author-distribution.md). The [independent checkouts](055-independent-checkouts.md) remain.

Publish JavaScript, declarations, a bundled player, guides and required resources. Use exported package paths. Keep the two optional database drivers separate. Hosts own authentication, access, spending and distribution. Desktop games use one private storage profile and a request handler registered on a local scheme. Local PGlite saves persist. Hosted guest records retain their existing expiry.

[064](064-player-pages.md) clarifies how the host receives the complete player interface. [065](065-thinking-only.md) narrows the public exports to Thinking.

[066](066-host-contract.md) adds a direct session interface for hosts that supply their own display.

The website builds its static pages with tzdocs from the Markdown shipped in the pinned npm release. It reads its version from the same package and pins the catalog separately. Never fall back to a source checkout.

Verify with a fresh install, a TypeScript consumer, the starter in packaged Electron, disposable database tests, catalog validation and a website build without an engine checkout.
