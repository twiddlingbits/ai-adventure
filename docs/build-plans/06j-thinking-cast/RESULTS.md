# 06J · Adventure casts and narration results

Implemented locally through `9cf1781`, including the library adapter in `a294933` and player in `7b3b575`. See [requirements](../../requirements/thinking.md#voices-and-narration), [decision 059](../../decisions/059-thinking-cast.md), [author guide](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/authoring/thinking/VOICES.md) and [playtest history](../../../authoring/PLAYTEST.md#check-narrator-and-character-voices).

## What changed

- A cast can name a narrator and describe other performers. The GM can direct the narrator, switch to a character, then return to the same narrator. A keyword request searches a synced workspace list. A host can explicitly allow new designs. The local limit is two per game and two per process. The first authorized listen chooses the first preview for live design. Author auditions let a person choose among three.
- The toolkit checks and exports matching object captions, handouts and exact reply readings. Bundled narration works without a speech key. An existing private recording can serve a matching live request. A different account needs its own bindings or the preset fallback.
- Play and Stop are available on replies, handouts and inside item details. The arrival reply speaks for the location. Two independent autoplay choices start off. Preferences for recorded-only play cannot silently enable paid live speech.
- Voice and picture choices share a private history. A listen points back to an accepted state and reports the source, speaker changes, cues and outcome. The server cannot observe a speaker device. The old playtest logs did not identify the performer, so the cause of an earlier perceived narrator change remains unknown.

## Checks

Run with Node 24 and the sibling catalog configured through `AI_ADVENTURE_CATALOG` when using a linked worktree.

```sh
npm run check
npm test
node --test tests/thinking/elevenlabs*.test.mjs tests/thinking/voice*.test.mjs tests/thinking/playtest*.test.mjs
npm run toolkit:test
npm run docs:check
```

- Type checks, 990 repository tests including the catalog with zero skips, 45 focused tests, installed toolkit and docs passed. The installed TypeScript check caught the missing page argument on library search. The corrected declarations passed a separate app fixture.
- The UI reviewer and implementer checked recorded-only, partial and live options. The implementer exercised eight mocked browser modes on desktop and phone, including keyboard controls, blocked audio, handouts, item details and silent location views. Independent review also exercised two sessions, stale requests, replay, Undo and rebuilds.
- Review reproduced a second charge risk for privately prepared reply lines, a missed stream failure, a saved design falling back when new designs were disabled and concurrent custom host design calls. The fixes passed the reproductions and regression coverage. Hosts still need atomic, durable design reservations across sequential requests and processes.
- A packaged dry run against *The Dragon’s Small Lair* counted seven possible readings, 397 input characters and no locations. No catalog, preview, saves, website or account changes. No API calls to a real voice or GM provider in this milestone. Synthetic tests check routing and continuity. Listening quality, live design permissions, availability, cost and cross-account voice matching remain unverified.

## Rehearse

After packing, run from the checkout with a private draft and your own credentials. The first command is a dry run. The second enables paid speech on request. Keep the assistant loop running in the draft.

```sh
node dist/npm/toolkit/cli.mjs prepare-voice path-to-draft
node --env-file=.env dist/npm/toolkit/cli.mjs play path-to-draft --assistant --voice --playtest
```

Listen to one reply with dialogue between two passages by the narrator. Replay it, inspect an item, move and Undo. Compare the narrator codes and follow the listen events in the same private history as the images. Check a build without `--voice` for recorded-only playback. The assistant GM and the text remain available if a voice cannot play.

**GM feedback.** No live GM playtest was run. Issues, entertainment suggestions and optional challenges were all unavailable. Test observations were scripted. No sound effects, public release or deployment in this step.
