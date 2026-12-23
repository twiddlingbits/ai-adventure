# How AI Adventure works

The two modes share a player experience and a standard for how time passes. They differ in who decides what happens. Read the [execution lifecycle](execution-lifecycle.md) first when changing gameplay. Changes to that specification require explicit human approval.

| Question | [Classic](classic.md) | [Thinking](thinking.md) |
| --- | --- | --- |
| What does the author supply? | [JSON rules](../../adventures/classic/) | [A complete prose module](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/thinking/) |
| Who resolves a move? | [The engine](../../engine/classic/) checks actions requested through tools. | [The Game Master](../../backend/thinking/game-master.md) judges the player's plan and proposes notebook edits. |
| What can code verify? | Conditions, effects, state and endings | [Edit validity and session consistency](../../engine/thinking/), with fictional consequences judged in playtests |
| How do I run it? | [Classic commands](../../scripts/classic/) | [Thinking commands](../../scripts/thinking/) |

## Hosted guests

The website’s guest service checks the site origin and shares one PostgreSQL connection pool per worker. The browser holds separate host-only cookies. Only the approved catalog, public covers and page assets ship to the client. The server loads the JSON rules and Thinking modules privately, including the images unlocked in a particular save. See [guest play and operator limits](../decisions/053-guest-play.md).

## Where code belongs

The [combined local preview](../../scripts/shared/adventure-menu.mjs) opens [built adventure folders](../../adventures/README.md). Each engine reads its own files. With the [optional sibling checkout](../decisions/055-independent-checkouts.md), the server combines the [release catalog](https://github.com/twiddlingbits/ai-adventure-catalog/blob/main/catalog.json) with [local extras](../../adventures/local-menu.json). It identifies each entry by engine and story ID so two versions of one story can appear on different shelves. The picker receives public listings and covers. The server keeps gameplay files private and sends discovered pictures through the Thinking session. See [the folder decision](../decisions/047-adventure-folders.md).

Use the same mode name inside each area. Keep engines independent of providers, web clients and individual stories. Keep private stories, model access, state and receipts behind the backend. Browser code receives only player-visible information. Shared provider and cost code belongs in [backend/shared](../../backend/shared/) and presentation assets in [web/shared](../../web/shared/).

Each adventure owns its examples and expected outcomes under `tests/`. The [Classic runner](../../scripts/classic/try-adventure.mjs) and [Thinking rehearsals](../../scripts/thinking/README.md) read data from those folders. Shared tests check the engines, providers and clients. The [mode comparison](../../scripts/shared/compare-modes.mjs) uses the same player commands in both engines.

The separate website build reads the release catalog independently. Both engines keep their gameplay files on the server. The website’s packaging tests check that authored cases, test games and local saves stay out of the release. See the [distribution decision](../decisions/054-author-distribution.md) and [development workflow](../development.md).
