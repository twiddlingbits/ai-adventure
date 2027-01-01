# Complete games in the catalog

The [catalog](https://github.com/twiddlingbits/universal-adventure-catalog/tree/8d5ed0943e22d7510cdbd4fb336ca3a648b018b2) holds the complete source for every published adventure. Classic Hollow's three source files and 27 shared walkthroughs match the previous kit files byte for byte. Its MIT notice moved with them. Thinking Hollow, Bees and Dragon already had complete folders. The two starters and the unpublished test games stay in the kits.

## Regression checks

Both kits provide `npm run test:catalog` for the published games of their kind and `npm run test:all` for the full suite. Release workflows test a reviewed catalog revision separately from preparing the npm archive. Test data stays out of the hosted games.

- AI Adventure Kit `f2a8845` passed 46 catalog checks and 345 full checks. A standalone run passed 298 checks and skipped one catalog-dependent check. Both catalog commands rejected a missing checkout. All three published Thinking games opened and accepted a simulated move using their own sample scenes. These offline checks do not judge how well a live Game Master tells the story.
- [Classic Adventure Kit](https://github.com/twiddlingbits/classic-adventure-kit/blob/f0445747c928240c840f712889e33de43c30602b/docs/catalog-regressions.md) passed 236 combined checks and all 41 historical cases in four modes. Both editions of Hollow passed 27 walkthroughs. The catalog passed 14 checks and a separate run of both editions with the published engine.
- The host built the reviewed catalog with the prior engine versions. The 64 site checks and 48 preview checks passed, including saved games. The only change to the 302 packaged files was the location of Hollow's license. Game and save identities stayed the same.

## Review boundary

The catalog checks submissions as files. A maintainer reviews TypeScript before running it. The host checks the approved catalog revision and game source digest before loading code. A catalog submission alone cannot put new code into production.
