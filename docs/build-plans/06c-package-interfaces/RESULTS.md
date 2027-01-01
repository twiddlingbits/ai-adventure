# 06C · Public package interfaces

[AI Adventure 0.4.0](https://github.com/twiddlingbits/ai-adventure/releases/tag/v0.4.0) and [npm 0.4.0](https://www.npmjs.com/package/@twiddlingbits/ai-adventure/v/0.4.0) use commit `9878dab28358629d348c902608e5f18ae776a45d`. The CLI, player, engine interfaces, game handlers and optional database adapters ship together. Both desktop and hosted games can call the same handlers. The hosted site generates HTML from the package's Markdown guides. No game rules or lifecycle changes were needed.

## Checks

- The full offline suite passed 920 tests with the sibling catalog. The [preparation workflow](https://github.com/twiddlingbits/ai-adventure/actions/runs/51401422929) also tested a standalone checkout and packaged Windows Electron app.
- The [published archive](https://github.com/twiddlingbits/ai-adventure/actions/runs/51402523341) matched the reviewed 163-file package. SHA-256 `8c67fa67f47d83096838cc1c6fc804519a48f095bf2fa57224fb229a378575c3`.
- npm initially reported validation in progress. Once the default tag advanced, [public verification](https://github.com/twiddlingbits/ai-adventure/actions/runs/51402971211) confirmed the hash, installed the package outside the checkout and played both starters in Electron through a private protocol. Each saved move survived a PGlite restart. Future verification waits for the tag before downloading.
- [Catalog validation](https://github.com/twiddlingbits/universal-adventure-catalog/actions/runs/51404169249) at `cd6cd0720bfea9c22c5f5b38a5456706e948091c` used npm 0.4.0. Six validator tests, six game checks and 22 Classic cases passed. The website kept its reviewed game sources at `13a982133afedd3eeb082f015e42e312a9096f04`.

## Take a Lantern

The site installed the published package with its lockfile. All 34 website tests passed. The build contains nine guide pages and a version footer on all 14 HTML pages. Both database migrations and all 70 adventure files matched the previous production build byte for byte.

| Turn Zero version | Website commit | ZIP SHA-256 |
| --- | --- | --- |
| 10 | `1e52828986b3610813a0d4d6ac0fd659e057e1d9` | `36a4157900acf55c14ac6283a5240e31c8b9cfc79bfd6753fa495a2c6fceb312` |
| 11 | `fc1794844b399494870c0bd91233d9c27bac726f` | `5a73fb96a0b4ebf1a20ca6da55d010c86940f7ef86c66596c1dda7549fdcf54d` |

The second deployment linked the name AI Adventure to the repository homepage on every page. The version stays outside the link. A comparison of both ZIP archives found only the footer markup and HTML line endings changed.

The hosted checks compared the public HTML, guide stylesheet, sitemap and catalog with the local build. Health and analytics responded normally. Classic rejected an unsupported GET and Thinking denied access to an unavailable picture. Live checks used no paid moves and created no production saves.

## After the release

The shorter sample prompt and updated package metadata merged in `7570a3d`. [The updated verification workflow](https://github.com/twiddlingbits/ai-adventure/actions/runs/51405627172) passed the fresh install and both Windows starters. The next package build includes the consumer instructions from `bad0b0a`. Its installation checks verify the package’s own `AGENTS.md` and preserve existing project instructions. The final suite passed 920 tests. These documentation changes follow the 0.4.0 tag and will ship with the next approved npm release.
