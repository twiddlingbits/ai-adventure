# 06I · Optional speech for Thinking

Implemented through `057a601` on top of `aca1b80`. See [the plan](PLAN.md), [decision 058](../../decisions/058-spoken-thinking.md) and [toolkit instructions](https://github.com/twiddlingbits/ai-adventure-kit/blob/057a6010d6beb71285b87513977dafd7333e9828/toolkit/README.md#hear-a-thinking-adventure). No public service or release changed.

## Try it locally

From an engine checkout, run `npm run toolkit:pack`. Use an isolated copy of an illustrated Thinking draft for these checks. Set the server's `ELEVENLABS_API_KEY` privately. If the key is in the checkout's ignored `.env`, the following commands work from the root. Substitute your draft directory for `path-to-draft`.

```sh
node dist/npm/toolkit/cli.mjs prepare-voice path-to-draft
node --env-file=.env dist/npm/toolkit/cli.mjs play path-to-draft --assistant --voice
```

The first command counts missing recordings. Add `--generate` with a key only to pay for pre-rendering. Use the usual assistant bridge for the second command. Try a manual speaker, both opt-ins independently, a repeated selection, a newly revealed handout and Undo. The browser can fall back to downloading a complete clip when streaming MP3 playback is unavailable.

## What we verified

- `npm run check`, `npm test` with `AI_ADVENTURE_CATALOG` pointing at the sibling checkout (972 passed, zero skipped), `npm run toolkit:test` and `npm run docs:check` passed.
- `node --test tests/thinking/elevenlabs.test.mjs tests/thinking/voice.test.mjs tests/thinking/voice-player.test.mjs` covers 18 offline cases. A loopback test reads the first chunk before the provider finishes. Other cases cover duplicate listeners, cancellation, failed and oversized streams, limits, untrusted targets, saved revisions, session isolation, prepared audio and quiet undo. An independent review reproduced a changed reading on an unchanged object. The first reading now survives a later direction, with regression coverage.
- The UI author checked Journal and Storybook with mock responses at 1280×720, 960×540 and 390×844, including keyboard playback, interruption, errors, the picture viewer and restored preferences. Independent code and HTTP checks passed. An additional in-app browser inspection timed out.
- Two short live ElevenLabs requests returned MP3. A direct check reported a character cost of 7. A local preview with a scripted GM and the default Darian voice reported 5 and returned 20,941 bytes. Replaying the latter returned identical bytes and made no second upstream call. The API checks measured delivery, not subjective acting quality. No paid GM requests or live story text were needed.
- The packaged command counted 22 captions in Telling the Bees and 32 in The Hollow That Answers without generating them. No private recordings ship with the package. The local credit safeguard counts input characters and calls per process. The provider enforces the separate key allowance.

These were integration checks with test replies. Live GM playtest feedback was off for issues, entertainment and optional challenges. A listening rehearsal is still needed to judge casting, pacing and continuity across a full adventure.
