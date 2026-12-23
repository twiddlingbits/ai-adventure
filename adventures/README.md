# Adventures

**Edit one folder per adventure.** Keep the story, cover, pictures, notes, walkthroughs and test cases together. You can move the folder without changing the game. The [catalog](https://github.com/twiddlingbits/ai-adventure-catalog/blob/main/catalog.json) lists approved folder names under each engine’s catalog directory. The [local menu](local-menu.json) adds test games and templates using paths relative to the repository root. Each list controls display order. Add drafts only to the local menu.

## What goes in the folder

| File | Purpose |
| --- | --- |
| `adventure.json` | Classic rules and menu information. See [Classic Dragon](classic/test/one-heartbeat/). |
| `module.md` and `listing.json` | Thinking story and public menu information. The title comes from the first heading. See [Thinking Dragon](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/thinking/the-dragons-small-lair/). |
| `cover.webp` | Optional public 16∶9 artwork for either engine. Pick an opening scene that gives away no secrets. A lantern stands in if you omit it. |
| `images/` | Optional Thinking artwork. Keep the image list and all the pictures it names together. |
| `tests/` | Walkthroughs, sample commands and expected results. See the [Tram demo](classic/test/the-last-tram/tests/demo.case.json) and the [Dragon picture checks](https://github.com/twiddlingbits/ai-adventure-catalog/blob/main/thinking/the-dragons-small-lair/tests/illustrations.json). |

For both engines, supply optional `difficulty` and `duration` in the file with the menu information. Use `Easy`, `Moderate`, `Hard` or `Expert` and a short estimate such as `10–20 min`. The menu detects whether the game uses illustrations. The cover does not affect that label.

## Test an adventure

The singular `test/` directory holds whole games for development. The plural `tests/` directory belongs to one adventure, including games in the public catalog. Move it with the source when you promote or share the adventure. The build omits it.

Run `npm run test:adventure -- adventures/classic/test/the-last-tram` to check all the Classic cases in that source folder offline. For Thinking, keep the scenarios and expected consequences next to the module and follow the [rehearsal guide](../authoring/thinking/README.md). Shared tools live in [scripts](../scripts/). Keep executable checks and reusable fixtures in the [repository test suite](../tests/).

## Build and play

Run `npm run dev:adventures` to rebuild the menu and start the local server. Open the address printed in your terminal (normally `http://127.0.0.1:5203/`). The menu starts with **Test + catalog**. Use **Local preview** above the banner to see just **Test** or **Catalog**. The tab remembers your selection. Restart the server after editing a story. The separate development commands still read source directly. For setup and paid play see the [project README](../README.md).

For a free file check, run `npm run build:adventure` to build the whole menu or pass one source folder, even if it is absent from the menu.

```sh
npm run build:adventure -- adventures/thinking/test/bell-in-the-fog
npm run build:adventure -- adventures/classic/test/one-heartbeat
```

The results are `dist/adventures/thinking/dragon/` and `dist/adventures/classic/one-heartbeat/`. Each folder contains only the files the game uses. Edit the source and rebuild to replace the generated copy. The build checks structure and image references. Play through the result to check the story itself.

You can share a copy of a built folder with another author. It runs with the same engine and contains **private solutions and Game Master directions**. Keep it off public file servers. No archive, upload or deployment is involved. Menu selection and release approval remain separate.

## Where adventures run

| Folder | Purpose | Where it can run |
| --- | --- | --- |
| [classic/test/](classic/test/) | Complete games built to exercise the engine, including [The Last Tram](classic/test/the-last-tram/adventure.json), [The Toll Bridge](classic/test/toll-bridge/adventure.json), [The Customs Shed](classic/test/the-customs-shed/adventure.json), [One Night at the Cat Cinema](classic/test/cat-cinema/adventure.json), [Telling the Bees](classic/test/telling-the-bees/adventure.json), [A Whale in Blue](classic/test/last-proof/adventure.json), [The Mouse Matinee](classic/test/mouse-matinee/NOTES.md) and [The Dragon's Small Lair](classic/test/one-heartbeat/adventure.json) | Local play and automated tests |
| [thinking/test/](thinking/test/) | [The Bell in the Fog](thinking/test/bell-in-the-fog/) and [The Night Post](thinking/test/the-night-post/) | Local play and [Thinking rehearsals](../scripts/thinking/) |
| [ai-adventure-catalog/thinking/](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/thinking/) | [The Dragon’s Small Lair](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/thinking/the-dragons-small-lair/), [Telling the Bees](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/thinking/telling-the-bees/) and [The Hollow That Answers](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/thinking/the-hollow-that-answers/) | Local play and public listings |
| [ai-adventure-catalog/classic/](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/classic/) | [The Hollow That Answers](https://github.com/twiddlingbits/ai-adventure-catalog/blob/main/classic/the-hollow-that-answers/adventure.json) and two text-only editions of Colossal Cave Adventure, [Original](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/classic/colossal-cave-original/) and [350 points](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/classic/colossal-cave-350/) | Development while in progress. Public play only after explicit selection and release review |

The separate Take a Lantern website builds a reviewed catalog revision. The engine can also read a sibling `ai-adventure-catalog` clone for local testing. See [how to test with published games](../README.md#test-with-the-published-games). Submit changes to published games as pull requests against the catalog. Keep keys, local notes and generated files out. The site sends only listings, covers and public assets to browsers and keeps solutions on the server.

Keep tiny mechanic fixtures with the tests that use them, starter materials in [authoring](../authoring/) and private imports and saves outside Git.

See [what an adventure describes](../GAME_REQUIREMENTS.md#what-an-adventure-describes).

One Night at the Cat Cinema is an offline authoring example and a live evaluation fixture. It is absent from the website picker and deployment package.
