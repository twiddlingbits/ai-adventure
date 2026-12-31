# How AI Adventure Kit works

The [Thinking game flow](thinking.md) follows a move from the player’s words to the saved result. Read it before changing gameplay. Changes to the approved gameplay requirements need explicit human approval.

| Question | Responsibility |
| --- | --- |
| What does the author supply? | A [prose module](../../authoring/thinking/MODULE.md) with a public ID and title, plus optional media |
| Who resolves a move? | The [Game Master](../../game-server/thinking/game-master.md) interprets the player’s plan, judges consequences and proposes notebook edits. |
| What can code verify? | [Edit validity and session consistency](../../engine/thinking/). Test fictional consequences in actual play. |
| How do I run it? | Use the [installed toolkit](../../README.md) or the [development commands](../../scripts/thinking/README.md). |

## One session, several ways to play

A [published terminal adventure](../../authoring/PUBLISH.md#publish-a-terminal-game-on-npm) starts the same terminal host as `aak play`. The `ai-adventure-kit/player/terminal` entry point locates the installed module, chooses the display and keeps assistant requests and optional histories in the player’s home directory. Only the launcher needs the npm package name. The host receives the provider, a startup message and a writable directory. The engine sees the usual adventure and session.

The [engine](../../engine/thinking/) validates notebook edits and manages the playthrough. The [Game Master](../../game-server/thinking/game-master.mjs) interprets the player’s words. Both run behind a [public session interface](../../game-server/thinking/host-interface.ts). A trusted host can use [`createSession`](../../toolkit/APPS.md#build-your-own-player) directly without a server. It chooses how to display the title, scene, reply parts and optional media. It also chooses when to confirm an action, persist a save or restore one. See [how the hosts share a contract](../decisions/066-host-contract.md).

`aak play` runs in the terminal. `aak serve` starts a loopback HTTP listener for browser previews. A desktop app using the browser player can call `createLocalGame` and route `adventure://game` requests to it inside the main process. Both browser options use the same Thinking handler as hosted play. An embedded game owns one save per story ID in its own storage profile. Hosted play isolates visitors using cookies. Choose an in-memory store, local PGlite or hosted PostgreSQL. PGlite and PostgreSQL share the SQL and migrations.

Hosts can turn the package’s Markdown guides into static pages. The engine checks the source Markdown locally.

## Where code belongs

**Would a different website or desktop app need the same behavior?** Put reusable capabilities here. Hosts choose branding, access, budgets, analytics, story selection and deployment. An individual game owns its story, art, audio and walkthroughs.

| Area | Responsibility |
| --- | --- |
| `engine/` | Notebook changes, public scenes and game state |
| `game-server/` | GM prompts, provider calls, retries, persistence and session handlers |
| `player/` | The complete game interface, including HTML, styles, scripts, dialogs, audio, video and responsive controls |
| `toolkit/` and `authoring/` | CLI, package assembly, local play and author guides |
| `examples/`, `tests/` and `scripts/` | Development games, regression tests and shared runners |

The player owns **how** a control behaves. The host chooses **which** capabilities it supplies. For example, the player places audio controls and can move a supplied credit into the compact menu. The host decides whether live speech is available and supplies the credit text. See [how to embed the player](../../toolkit/APPS.md).

The [local preview](../../scripts/thinking/README.md) offers explicitly selected [development adventures](../../examples/README.md). An [optional sibling checkout](../decisions/055-independent-checkouts.md) supplies additional Thinking stories from the [release catalog](https://github.com/twiddlingbits/take-a-lantern-catalog/blob/main/catalog.json). The picker receives public listings and covers. The server keeps modules private and sends discovered pictures through the Thinking session. See [adventure folders](../decisions/047-adventure-folders.md) and [game identity](../decisions/063-game-identity.md).

Use `thinking/` inside each area for gameplay. Keep the engine independent of providers, web clients and individual stories. Keep private stories, model access, state and receipts behind the backend. Browser code receives only player-visible information. Shared provider and cost code belongs in [game-server/providers](../../game-server/providers/) and presentation assets in [player/shared](../../player/shared/).

Each adventure owns its examples and expected outcomes under `tests/`. Use the [Thinking rehearsals](../../scripts/thinking/README.md) to test actual moves. Keep expected outcomes out of Game Master requests. Shared tests check providers, storage, packaging and clients. See [decision 065](../decisions/065-thinking-only.md) for the current package boundary.
