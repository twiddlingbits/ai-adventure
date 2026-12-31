# 06N · Mixed Thinking narration

Implementation commit `943cbca`. The [narration guide](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/authoring/thinking/NARRATION.md) and [decision 061](../../decisions/061-thinking-narration.md) describe the author and GM contracts.

## What changed

The reusable cast stays in `voices/voices.json`. Approved MP3s and their transcripts live in `narration/` with a named `narration` array in `narration.json`. The old readings field, implicit hashed filenames and numbered or image-based preparation flags are rejected. Use a fresh build directory and start a new game after conversion.

The GM can select passages in spoken order through `performance.reply`. Exact recorded lines can sit between live descriptions. The narrator returns automatically. Without live speech a reply needs complete recording coverage. Object and handout clips are tied to their public image captions. The same private history records the selected clips and speaker changes. Replay can reuse the whole mixed stream.

## Verification

Run with a sibling catalog checkout or set `AI_ADVENTURE_CATALOG` to its location.

```sh
node --test tests/thinking/voice.test.mjs tests/thinking/media.test.mjs tests/thinking/effects-player.test.mjs tests/thinking/game-master.test.mjs tests/thinking/elevenlabs.test.mjs
npm run check
npm test
npm run test:all
npm run toolkit:test
npm run docs:check
```

The 44 focused tests and final full catalog suite of 1,037 tests passed, including offline adventure regressions. Type checks, installed Classic and Thinking starters and author guide checks passed. One additional test initially supplied a custom narrator only at playback after starting live speech with a preset. Supplying the binding at game start, as a host does, verified the same narrator on both sides of a recording.

Independent review reproduced and verified corrections for auditioning before MP3s exist, starting without a live narrator binding, oversized GM briefings, isolated quotation marks causing extra speech calls and impossible mixed byte budgets. The reply briefing has the same 12,000-byte limit as illustrations. An author should keep these passages short. Caption recordings stay outside this limit.

The local HTTP test used simulated GM and speech responses. Only the surrounding live text went to synthesis. Replaying after Undo used the cached mixed audio. A separate Windows codec check encoded three 44.1 kHz MP3 test signals, sent the first and last through a mock speech transport and inserted the middle from local bytes. Decoding the result recovered 320, 610 and 900 Hz in order. This verifies the stream with one decoder. Browser and phone listening, acting quality and real model choices were untested.

The synthetic GM returned empty issues, entertainment and optional challenge lists. No paid generation, publication, real save or deployed service was involved.
