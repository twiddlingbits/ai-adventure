# Adventures

**Edit one folder per adventure.** Keep the story, cover, pictures, notes, walkthroughs and test cases together. You can move the folder without changing the game. The [local menu](local-menu.json) lists the source folders in display order, relative to the repository root. Add a path to the appropriate list when you want to play a draft locally.

## What goes in the folder

| File | Purpose |
| --- | --- |
| `adventure.json` | Classic rules and menu information. See [Classic Dragon](classic/test/one-heartbeat/). |
| `module.md` and `listing.json` | Thinking story and public menu information. The title comes from the first heading. See [Thinking Dragon](thinking/test/the-dragons-small-lair/). |
| `cover.webp` | Optional public 16∶9 artwork for either engine. Pick an opening scene that gives away no secrets. A lantern stands in if you omit it. |
| `images/` | Optional Thinking artwork. Keep the image list and all the pictures it names together. |

For both engines, supply optional `difficulty` and `duration` in the file with the menu information. Use `Easy`, `Moderate`, `Hard` or `Expert` and a short estimate such as `10–20 min`. The menu detects whether the game uses illustrations. The cover does not affect that label.

## Build and play

Run `npm run dev:adventures` to rebuild the menu and run the results at [the local picker](http://127.0.0.1:5203/). Restart after editing a story. The separate development commands still read source directly. For setup and paid play see the [project README](../README.md).

For a free file check, run `npm run build:adventure` to build the whole menu or pass one source folder, even if it is absent from the menu.

```sh
npm run build:adventure -- adventures/thinking/test/the-dragons-small-lair
npm run build:adventure -- adventures/classic/test/one-heartbeat
```

The results are `dist/adventures/thinking/dragon/` and `dist/adventures/classic/one-heartbeat/`. Each folder contains only the files the game uses. Edit the source and rebuild to replace the generated copy. The build checks structure and image references. Play through the result to check the story itself.

You can share a copy of a built folder with another author. It runs with the same engine and contains **private solutions and Game Master directions**. Keep it off public file servers. No archive, upload or deployment is involved. Menu selection and release approval remain separate.

## Where adventures run

| Folder | Purpose | Where it can run |
| --- | --- | --- |
| [classic/test/](classic/test/) | Complete games built to exercise the engine, including [The Last Tram](classic/test/the-last-tram/adventure.json), [The Toll Bridge](classic/test/toll-bridge/adventure.json), [The Customs Shed](classic/test/the-customs-shed/adventure.json), [One Night at the Cat Cinema](classic/test/cat-cinema/adventure.json), [Telling the Bees](classic/test/telling-the-bees/adventure.json), [A Whale in Blue](classic/test/last-proof/adventure.json), [The Mouse Matinee](classic/test/mouse-matinee/NOTES.md) and [The Dragon's Small Lair](classic/test/one-heartbeat/adventure.json) | Local play, automated tests and authorized private development |
| [thinking/test/](thinking/test/) | Private Markdown modules with an opening and Game Master directions | Explicit selections in the [Thinking rehearsal](../scripts/thinking/) only |
| [classic/catalog/](classic/catalog/) | Full games intended for players, starting with [The Hollow That Answers](classic/catalog/the-hollow-that-answers/adventure.json) | Development while in progress. Public play only after explicit selection and release review |

A directory listing never decides what players can open. The backend selects the allowed definitions for each environment. Keep test games out of public listings, direct starts and public release packages. The [Classic development build](../backend/classic/private-stories.ts) has five stories. The [Classic local picker](../scripts/classic/local-stories.mjs) adds five drafts for live play and limits the recorded offline rehearsal to Tram. The Thinking comparison reads its own Markdown versions.

Keep tiny mechanic fixtures with the tests that use them, starter materials in [authoring](../authoring/) and private imports and saves outside Git.

See [what an adventure describes](../GAME_REQUIREMENTS.md#what-an-adventure-describes).

One Night at the Cat Cinema is an offline authoring example and a live evaluation fixture. It is absent from the website picker and deployment package.
