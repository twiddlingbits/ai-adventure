# How AI Adventure Kit works

The [Thinking game flow](thinking.md) follows a move from the player’s words to the saved result. Read it before changing gameplay. Changes to the approved gameplay requirements need explicit human approval.

| Question | Responsibility |
| --- | --- |
| What does the author supply? | A [prose module](../../authoring/MODULE.md) with a public ID and title, plus optional media |
| Who resolves a move? | The [Game Master](../../game-master/game-master.md) interprets the player’s plan, judges consequences and proposes notebook edits. |
| What can code verify? | [Edit validity and session consistency](../../engine/). Test fictional consequences in actual play. |
| How do I run it? | Use the [installed toolkit](../../README.md) or the [development commands](../../scripts/dev/README.md). |

## One session, several ways to play

The [engine](../../engine/) validates notebook edits and manages the playthrough. The [Game Master](../../game-master/game-master.mjs) interprets the player’s words. Both run behind a [native Thinking session](../../session/types.ts). A trusted host can use [`createSession`](../../package/APPS.md#build-your-own-player) directly without a server. It chooses how to display the title, scene, reply parts and optional media. It also chooses when to confirm an action, persist a save or restore one. See [how the hosts share a contract](../decisions/066-host-contract.md).

For a multi-engine host, the [UAI integration](../../package/APPS.md#use-a-shared-uai-player) exposes the named `engine` from `ai-adventure-kit/engine`. The [Thinking adapter](../../session/uai.ts) opens a relative game entry, validates the story and returns public views and replies. The host controls file access, model service, presentation, history and save storage. It never needs to parse a notebook or interpret a move.

A [published terminal adventure](../../authoring/PUBLISH.md#publish-a-terminal-game-on-npm) starts the same terminal host as `aak play`. The `ai-adventure-kit/player/terminal` entry point locates the installed module, chooses the display and keeps assistant requests and optional histories in the player’s home directory. Only the launcher needs the npm package name. The host receives the provider, a startup message and a writable directory. The engine sees the usual adventure and session.

`aak play` runs in the terminal. `aak serve` starts a loopback HTTP listener for browser previews. A desktop app using the browser player can call `createLocalGame` and route `adventure://game` requests to it inside the main process. Both browser options use the same Thinking handler as hosted play. An embedded game owns one save per story ID in its own storage profile. Hosted play isolates visitors using cookies. Choose an in-memory store, local PGlite or hosted PostgreSQL. PGlite and PostgreSQL share the SQL and migrations.

Hosts can turn the package’s Markdown guides into static pages. The engine checks the source Markdown locally.

## Where code belongs

**Would a different website or desktop app need the same behavior?** Put reusable capabilities here. Hosts choose branding, access, budgets, analytics, story selection and deployment. An individual game owns its story, art, audio and walkthroughs.

| Area | Responsibility |
| --- | --- |
| [api/](../../api/) | Public package entry points. The root loads and builds adventures, `/engine` creates sessions and exposes types, `/helpers` formats public replies, and `/player/terminal` starts a packaged adventure. |
| [adventure/](../../adventure/) | Read modules, listings and media manifests. Validate and build adventures. |
| [engine/](../../engine/) | Validate turns and notebook edits and maintain game state. |
| [game-master/](../../game-master/) | Keep prompts, model tools and response handling together. |
| [session/](../../session/) | Coordinate turns, saves and voice selection. Expose [host types](../../session/types.ts) and the public player view. |
| [game-server/](../../game-server/) | Handle requests, connect providers and store sessions. Keep optional database drivers separate. |
| [player/web/](../../player/web/) | Browser UI, controls, styles and icons. |
| [player/terminal/](../../player/terminal/) | Plain and ANSI hosts, terminal input and optional media. Both web and terminal players use [the audio mixer](../../player/shared/audio-mix.mjs). |
| [cli/](../../cli/) | Installed `aak` commands. |
| [package/](../../package/) | Published manifest, installed instructions and app guides. The root manifest is private and supplies development commands. |
| [templates/the-last-ferry/](../../templates/the-last-ferry/) | The starter copied by `aak create` and its rehearsal. |
| [authoring/](../../authoring/) | Author guides for the package and website. |
| [examples/](../../examples/), [tests/](../../tests/) and [scripts/](../../scripts/) | Local games, tests grouped by feature, development tools and package builds. |

The [browser template](../../player/web/player.template.html) is the single HTML source. The development server serves it as a complete page. The [web build](../../scripts/build-web-player.mjs) also produces the single-game preview for `aak serve` and the body fragment for an embedding host. Import the browser entry at `ai-adventure-kit/player/web` and read the matching fragment at `ai-adventure-kit/player/web/body.html`. The [package build](../../scripts/pack-toolkit.mjs) stages these files under `dist/npm/`.

The player owns **how** a control behaves. The host chooses **which** capabilities it supplies. For example, the player places audio controls and can move a supplied credit into the compact menu. The host decides whether live speech is available and supplies the credit text. See [how to embed the player](../../package/APPS.md).

The [local preview](../../scripts/dev/README.md) offers explicitly selected [development adventures](../../examples/README.md). An [optional publisher checkout](../local-development.md#test-with-the-published-games) supplies additional stories through `uai.listings` in the root `package.json` of `lantern-games`. The picker receives public listings and covers. The server keeps modules private and sends discovered pictures through the Thinking session. Each [published listing](../../authoring/PUBLISH.md#write-a-catalog-listing) identifies the game and edition and records the latest content change in `updated`. The two editions of *The Hollow That Answers* share an ID and use different engines.

Keep the engine independent of providers, web clients and individual stories. Keep private stories, model access, state and receipts behind the backend. Browser code receives only player-visible information. Shared provider and cost code belongs in [game-server/providers](../../game-server/providers/) and cross-host presentation code in [player/shared](../../player/shared/).

Each adventure owns its examples and expected outcomes under `tests/`. Use the [Thinking rehearsals](../../scripts/dev/README.md) to test actual moves. Keep expected outcomes out of Game Master requests. Shared tests check providers, storage, packaging and clients. See [decision 067](../decisions/067-repository-layout.md) for the folder layout and public imports.
