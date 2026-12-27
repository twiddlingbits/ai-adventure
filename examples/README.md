# Adventures

**Edit one folder per adventure.** Keep the story, cover, pictures, notes, walkthroughs and test cases together. You can move the folder without changing the game. The [catalog](https://github.com/twiddlingbits/ai-adventure-catalog/blob/main/catalog.json) lists approved folder names under each engine’s directory. The [local menu](local-menu.json) adds test games and templates using paths relative to the repository root. Each list controls display order. Add drafts only to the local menu.

## What goes in the folder

| File | Purpose |
| --- | --- |
| `adventure.json` | Classic rules, ID, title and opening premise. See [Classic Dragon](classic/one-heartbeat/). |
| `module.md` | Thinking story. The [YAML header](../authoring/thinking/MODULE.md#write-for-the-game-master) supplies the public ID and title. The Game Master reads the private prose below it and creates the opening scene. See [Thinking Dragon](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/thinking/the-dragons-small-lair/). |
| `listing.json` | Required for [Take a Lantern submissions](../authoring/PUBLISH.md#write-a-catalog-listing) in either engine. Include exactly `description`, `difficulty` and `duration`. |
| `cover.webp` | Optional public 16∶9 artwork for either engine. Pick an opening scene that gives away no secrets. A lantern stands in if you omit it. |
| `images/` | Optional Thinking artwork. Keep the image list and all the pictures it names together. |
| `tests/` | Walkthroughs, sample commands and expected results. See the [Tram demo](classic/the-last-tram/tests/demo.case.json) and the [Dragon picture checks](https://github.com/twiddlingbits/ai-adventure-catalog/blob/main/thinking/the-dragons-small-lair/tests/illustrations.json). |

Standalone games need only the story file for their engine. Keep the ID stable when moving the folder. Without a listing, the menu has no public description. With one, use `Easy`, `Moderate`, `Hard` or `Expert` and a short estimate such as `10–20 min`. The menu detects whether the game uses illustrations. The cover does not affect that label.

## Test an adventure

Keep development games under `examples/classic/` and `examples/thinking/`. Each game owns its `tests/` directory, including games in the public catalog. Move it with the source when you promote or share the adventure. The build omits it.

Run `npm run test:adventure -- examples/classic/the-last-tram` to check all the Classic cases in that source folder offline. For Thinking, keep the scenarios and expected consequences next to the module and follow the [rehearsal guide](../authoring/thinking/README.md). Shared tools live in [scripts](../scripts/). Keep executable checks and reusable fixtures in the [repository test suite](../tests/).

## Build and play

Run `npm run dev:adventures` to rebuild the menu and start the local server. Open the address printed in your terminal (normally `http://127.0.0.1:5203/`). The menu starts with **Test + catalog**. Use **Local preview** above the banner to see just **Test** or **Catalog**. The tab remembers your selection. Restart the server after editing a story. The separate development commands still read source directly. For setup and paid play see the [project README](../README.md).

For a free file check, run `npm run build:adventure` to build the whole menu or pass one source folder, even if it is absent from the menu.

```sh
npm run build:adventure -- examples/thinking/bell-in-the-fog
npm run build:adventure -- examples/classic/one-heartbeat
```

The results are `dist/adventures/thinking/bell/` and `dist/adventures/classic/one-heartbeat/`. Each folder contains only the files the game uses. Edit the source and rebuild to replace the generated copy. The build checks structure and image references. Play through the result to check the story itself.

You can share a copy of a built folder with another author. It runs with the same engine and contains **private solutions and Game Master directions**. Keep it off public file servers. No archive, upload or deployment is involved. Menu selection and release approval remain separate.

## Where adventures run

| Folder | Purpose | Where it can run |
| --- | --- | --- |
| [classic/](classic/) | Complete games built to exercise the engine, including [The Last Tram](classic/the-last-tram/adventure.json), [The Toll Bridge](classic/toll-bridge/adventure.json), [The Customs Shed](classic/the-customs-shed/adventure.json), [One Night at the Cat Cinema](classic/cat-cinema/adventure.json), [Telling the Bees](classic/telling-the-bees/adventure.json), [A Whale in Blue](classic/last-proof/adventure.json), [The Mouse Matinee](classic/mouse-matinee/NOTES.md) and [The Dragon's Small Lair](classic/one-heartbeat/adventure.json) | Local play and automated tests |
| [thinking/](thinking/) | [The Bell in the Fog](thinking/bell-in-the-fog/) and [The Night Post](thinking/the-night-post/) | Local play and [Thinking rehearsals](../scripts/thinking/) |
| [ai-adventure-catalog/thinking/](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/thinking/) | [The Dragon’s Small Lair](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/thinking/the-dragons-small-lair/), [Telling the Bees](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/thinking/telling-the-bees/) and [The Hollow That Answers](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/thinking/the-hollow-that-answers/) | Local play and public listings |
| [ai-adventure-catalog/classic/](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/classic/) | [The Hollow That Answers](https://github.com/twiddlingbits/ai-adventure-catalog/blob/main/classic/the-hollow-that-answers/adventure.json) and two text-only editions of Colossal Cave Adventure, [Original](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/classic/colossal-cave-original/) and [350 points](https://github.com/twiddlingbits/ai-adventure-catalog/tree/main/classic/colossal-cave-350/) | Development while in progress. Public play only after explicit selection and release review |

The separate Take a Lantern website builds a reviewed catalog revision. The engine can also read a compatible sibling `ai-adventure-catalog` clone for local testing. See [how to test with published games](../README.md#test-with-the-published-games). Submit changes to published games as pull requests against the catalog. Keep keys, local notes and generated files out. The site sends only listings, covers and public assets to browsers and keeps solutions on the server.

Keep tiny mechanic fixtures with the tests that use them, starter materials in [authoring](../authoring/) and private imports and saves outside Git.

See [the authoring guide](../authoring/README.md) and [shared game requirements](../docs/requirements/shared.md).

One Night at the Cat Cinema is an offline authoring example and a live evaluation fixture. It is absent from the website picker and deployment package.
