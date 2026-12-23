# 06B · Independent checkouts and npm distribution

[dbac42c](https://github.com/twiddlingbits/ai-adventure/commit/dbac42c882e6b820fd2ad80221c00447d4fb5989) removed the catalog submodule and prepared the author package. [040fea2](https://github.com/twiddlingbits/ai-adventure/commit/040fea2828641967c81e2fc6e1bd564568f5b15e) added public package verification and the Windows desktop check.

## Results

- A standalone checkout passed 713 tests and skipped eight cases that need catalog content. Ten catalog-only suites were omitted. An explicit full run failed as intended without the sibling checkout.
- With catalog revision `13a982133afedd3eeb082f015e42e312a9096f04` the full suite passed 914 of 914 tests. The type checks, nine-page authoring guide build and clean installation tests passed.
- [Preparation](https://github.com/twiddlingbits/ai-adventure/actions/runs/51386250318) and [owner-approved staging](https://github.com/twiddlingbits/ai-adventure/actions/runs/51386729655) produced the same 138-file archive. The owner approved [0.3.1 on npm](https://www.npmjs.com/package/@twiddlingbits/ai-adventure/v/0.3.1). The public download matched SHA-256 `caff5fa0663835e8330b2483eec08b2abf4d353551667082af31882c07b8cd6d`. The temporary npm token and corresponding GitHub secret were removed.
- [Public install and Windows test](https://github.com/twiddlingbits/ai-adventure/actions/runs/51389025369) passed. The released package created and built both starters. Packaged Electron 45.8.2 played one move through each UI against scripted responses. No model was evaluated, no paid calls were made and no website was deployed.

## Limits and follow-up

The website remains at `d0da5a9` with toolkit 0.3.0 and its independent catalog lock. Keep the website release process separate. The desktop test checks a packaged runtime with the preview interface. It does not create a signed installer or preserve saves after exit.

At the next toolkit review, evaluate a one-game player with persistent saves (#62) and a public host interface that avoids duplicated storage files (#63). Before the next npm release, obtain approval and configure the stage-only trusted publisher as described in [development](../../development.md#npm-releases).
