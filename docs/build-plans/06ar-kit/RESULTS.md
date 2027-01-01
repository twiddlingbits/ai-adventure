# 06AR · AI Adventure Kit 0.6.0

[Version 0.6.0](https://github.com/twiddlingbits/ai-adventure-kit/releases/tag/v0.6.0) ships the Thinking engine as [`ai-adventure-kit`](https://www.npmjs.com/package/ai-adventure-kit). The command is `aak`. The [upgrade guide](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/toolkit/UPGRADING.md) covers existing apps, commands and drafts. The engine and [catalog](https://github.com/twiddlingbits/universal-adventure-catalog) retained their Git history.

## Package verification

The type checks, documentation checks, 345 tests and installed toolkit checks passed. A fresh [public installation](https://github.com/twiddlingbits/ai-adventure-kit/actions/runs/52782404218) matched the reviewed archive and registry README. The check created, validated and tested the starter using `npx`, then built and played it in a Windows desktop app. The versioned and default npm pages both displayed the README.

The local npm connection failed during the website update. The local release build used cached archives verified against the public packages. Independent hosted checks installed the locked versions from npm. A failing website test exposed a shared temporary directory. Moving the fixture outside the build directory let both checks pass without changing the release archive.

## Compatibility and play

The catalog validated one Classic listing and three Thinking adventures. A disposable Thinking journey created with 0.5.6 resumed on 0.6.0. Tests checked the revision, media access, retry and undo. The new Classic host starts fresh for older Classic guests and keeps TypeScript and JSON saves separate. Simultaneous first visits and reloads passed in both formats.

Take a Lantern rebuilt both sets of guides from the released packages. All 20 HTML and Markdown page pairs matched the release. Live checks covered starting and resuming games, video playback, recorded and generated speech, identical audio on replay and advancing narration highlights. The live Game Master responded to an improvised command. These checks did not measure model quality or isolate the cost of the requests. Game Master feedback on issues, entertainment and optional challenges was off.

## Previous package

The original `ai-adventure` package exceeded npm’s download limit for self-service removal. After the new package and website passed verification, npm accepted a request to deprecate the old package. Existing installations can still resolve their pinned versions.

For future releases, wait for npm to update the default version before checking the public install. Check the website against the exact published packages and verify both guide trees in the deployment archive.
