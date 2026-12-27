# How AI Adventure works

The two modes share a player experience and a standard for how time passes. They differ in who decides what happens. Read the [Classic execution lifecycle](execution-lifecycle.md) and the [Thinking game flow](thinking.md) before changing gameplay. Changes to that specification require explicit human approval.

| Question | [Classic](classic.md) | [Thinking](thinking.md) |
| --- | --- | --- |
| What does the author supply? | [JSON rules](../../examples/classic/) | [A complete prose module](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/thinking/) |
| Who resolves a move? | [The engine](../../engine/classic/) checks actions requested through tools. | [The Game Master](../../game-server/thinking/game-master.md) judges the player's plan and proposes notebook edits. |
| What can code verify? | Conditions, effects, state and endings | [Edit validity and session consistency](../../engine/thinking/), with fictional consequences judged in playtests |
| How do I run it? | [Classic commands](../../scripts/classic/) | [Thinking commands](../../scripts/thinking/) |

## One game server, several ways to play

The [engines](../../engine/) implement rules or notebook updates. The [game server](../../game-server/) gives the model its instructions, accepts moves, stores sessions and returns the player's view. The [player](../../player/) renders that view. See [the package interfaces](../decisions/056-package-interfaces.md).

The toolkit starts an HTTP listener for browser previews. A desktop app can instead call `createLocalGame` and route `adventure://game` requests to it inside the main process. Both use the same Classic and Thinking handlers as hosted play. An embedded game owns one save per mode and story ID in its own storage profile. Hosted play isolates visitors using cookies. Choose an in-memory store, local PGlite or hosted PostgreSQL. PGlite and PostgreSQL share the SQL and migrations.

Hosts can turn the package’s Markdown guides into static pages. The engine checks the source Markdown locally.

## Where code belongs

**Would a different website or desktop app need the same behavior?** Put reusable capabilities here. Hosts choose branding, access, budgets, analytics, story selection and deployment. An individual game owns its story, art, audio and walkthroughs.

| Area | Responsibility |
| --- | --- |
| `engine/` | Rules, notebook changes and game state |
| `game-server/` | GM prompts, provider calls, retries, persistence and session handlers |
| `player/` | Both complete game interfaces, including HTML, styles, scripts, dialogs, audio, video and responsive controls |
| `toolkit/` and `authoring/` | CLI, package assembly, local play and author guides |
| `examples/`, `tests/` and `scripts/` | Development games, regression tests and shared runners |

The player owns **how** a control behaves. The host chooses **which** capabilities it supplies. For example, the player places audio controls and can move a supplied credit into the compact menu. The host decides whether live speech is available and supplies the credit text. See [how to embed the player](../../toolkit/README.md#use-the-package-in-an-app).

The [combined local preview](../../scripts/shared/adventure-menu.mjs) opens [built adventure folders](../../examples/README.md). Each engine reads its own files. With the [optional sibling checkout](../decisions/055-independent-checkouts.md), the server combines the [release catalog](https://github.com/twiddlingbits/ai-adventure-catalog/blob/main/catalog.json) with [local extras](../../examples/local-menu.json). It identifies each entry by engine and story ID so two versions of one story can appear on different shelves. The picker receives public listings and covers. The server keeps gameplay files private and sends discovered pictures through the Thinking session. See [the folder decision](../decisions/047-adventure-folders.md).

Use the same mode name inside each area. Keep engines independent of providers, web clients and individual stories. Keep private stories, model access, state and receipts behind the backend. Browser code receives only player-visible information. Shared provider and cost code belongs in [game-server/providers](../../game-server/providers/) and presentation assets in [player/shared](../../player/shared/).

Each adventure owns its examples and expected outcomes under `tests/`. The [Classic runner](../../scripts/classic/try-adventure.mjs) and [Thinking rehearsals](../../scripts/thinking/README.md) read data from those folders. Shared tests check the engines, providers and clients. The [mode comparison](../../scripts/shared/compare-modes.mjs) uses the same player commands in both engines.
