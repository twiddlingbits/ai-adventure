# 06A · Standalone authoring and catalog releases

Authors can install [AI Adventure 0.3.0](https://github.com/twiddlingbits/ai-adventure/releases/tag/v0.3.0) with npm from the GitHub release. The archive includes both engines, Game Masters, player, CLI, starter games and authoring guides. A new project can run independently of the website and catalog.

## Playtesting a draft

The [quickstart](../../../README.md#playtest-your-own-adventure) and the generated project instructions cover both paths.

- With `ai-adventure play --assistant`, a coding assistant with terminal access handles browser moves through `gm next --wait` and `gm reply`. Keep that session active. No separate API key is needed.
- With `ai-adventure play --openai`, put `OPENAI_API_KEY` in a private `.env` beside the adventure source. This mode makes paid calls. The full repository development server still reads `backend/.env`.

## What ships

The [public catalog](https://github.com/twiddlingbits/universal-adventure-catalog/tree/13a982133afedd3eeb082f015e42e312a9096f04) contains three Classic and three Thinking games with their tests. This repository pins that revision in the `catalog` submodule for regression testing. The website pins the same revision in its own lockfile. Drafts and engine test games stay out of production.

The catalog accepts data by pull request. Checks run on proposals and on the merged revision. The separate website workflow checks for approved revisions daily at 06:17 UTC or on manual request. It builds and tests a candidate. The release owner reviews the pinned revision and publishes from a signed-in computer. GitHub Actions needs no production credentials. To roll back, use the previous reviewed website revision with its matching catalog and toolkit locks, check save compatibility and rebuild before publishing.

## Verification

- The package test installed the 138-file archive outside the checkout. Both starter formats passed creation, validation, tests, build and preview. A scripted assistant answered a browser move in each engine. The OpenAI startup checks covered a missing key and a local test value without making paid calls.
- Type checks, 912 repository tests and the nine-page documentation build passed. The catalog passed six validator tests, 22 Classic replay cases and checks of all three Thinking modules. The website passed 27 tests. Both repositories passed their GitHub workflows.
- Turn Zero version 7 introduced the revised Cave games. Saves from earlier versions of those two adventures are incompatible. Versions 8 and 9 kept the game data and save identifiers. An isolated test resumed a save across the Classic API change.
- On version 9 the assigned host served 15 files byte-for-byte identical to the build. Both catalog APIs returned all expected IDs. Health returned 200, analytics declined a Do Not Track request and both GET and POST to the retired `/api/game` returned 404. The Classic player now uses `POST /api/classic`. Reload tabs opened before the change.
- The custom domain returned HTTP 403 on the local network. Live verification used the assigned Turn Zero hostname and did not exercise a paid move.
