# Adventures

Choose the mode first, then the intended audience. Keep each Classic definition with its cases. A Thinking story is a single Markdown file.

| Folder | Purpose | Where it can run |
| --- | --- | --- |
| [classic/test/](classic/test/) | Complete games built to exercise the engine, including [The Last Tram](classic/test/the-last-tram/adventure.json), [The Toll Bridge](classic/test/toll-bridge/adventure.json), [The Customs Shed](classic/test/the-customs-shed/adventure.json), [One Night at the Cat Cinema](classic/test/cat-cinema/adventure.json), [Telling the Bees](classic/test/telling-the-bees/adventure.json), [A Whale in Blue](classic/test/last-proof/adventure.json), [The Mouse Matinee](classic/test/mouse-matinee/NOTES.md) and [The Dragon's Small Lair](classic/test/one-heartbeat/adventure.json) | Local play, automated tests and authorized private development |
| [thinking/test/](thinking/test/) | Private Markdown modules with an opening and Game Master directions | Explicit selections in the [Thinking rehearsal](../scripts/thinking/) only |
| [classic/catalog/](classic/catalog/) | Full games intended for players, starting with [The Hollow That Answers](classic/catalog/the-hollow-that-answers/adventure.json) | Development while in progress. Public play only after explicit selection and release review |

A directory listing never decides what players can open. The backend selects the allowed definitions for each environment. Keep test games out of public listings, direct starts and public release packages. The [Classic development build](../backend/classic/private-stories.ts) has five stories. The [Classic local picker](../scripts/classic/local-stories.mjs) adds five drafts for live play and limits the recorded offline rehearsal to Tram. The Thinking comparison reads its own Markdown versions.

Keep the story's definition, walkthrough and example inputs together. Only the selected definition belongs in a runtime package. Keep tiny mechanic fixtures with the tests that use them, starter materials in [authoring](../authoring/) and private imports and saves outside Git.

See [what an adventure describes](../GAME_REQUIREMENTS.md#what-an-adventure-describes).

One Night at the Cat Cinema is an offline authoring example and a live evaluation fixture. It is absent from the website picker and deployment package.
