# 06L · Thinking sound effects and keys

Completed locally on top of 06K. See the [plan](PLAN.md), [requirements](../../requirements/thinking.md#sound-effects-and-account-ownership), [author guide](https://github.com/twiddlingbits/ai-adventure-kit/blob/89159b12e8bddba0725c5fe8ab1fce74a3d9d22f/authoring/thinking/EFFECTS.md) and [playtest guide](../../../authoring/PLAYTEST.md#check-sound-effects).

## What changed

- `3ed1dab` and `b32e206` add optional author preparation. Previewing a request is free. Explicit generation uses the author's private ElevenLabs key. A clip becomes eligible only when the author lists it. Authoring and play share one key per environment. A host supplies its own key. Playing a finished effect needs none.
- `b32e206` gives the GM the approved list and current ambience in its usual request. It can pick a loop and an event or leave the scene quiet. The private save and playtest history retain selections. An authorized request for the current turn serves only the selected clip. No change to the gameplay lifecycle.
- `d6ce845` and `1e7feba` add an independent Sound effects checkbox. The player lowers effects when speech actually starts, keeps mobile narration following and offers an explicit retry for unavailable sound. `30014d6` supplies the guides and checks the installed command.

## Verification

From the repository root with the local adventure catalog available, run the following in PowerShell. Set `AI_ADVENTURE_CATALOG` to the local catalog checkout if needed.

```powershell
npm run check
npm test
npm run toolkit:test
npm run docs:check
```

Type checks passed. The full suite passed 1,023 of 1,023 tests including existing offline adventure replays. The installed package passed both starter checks, the public provider import and the dry run of `prepare-effect`. The authoring documentation check passed. For focused regression coverage run the following.

```powershell
node --test tests/thinking/effects.test.mjs tests/thinking/elevenlabs-effects.test.mjs tests/thinking/effects-player.test.mjs tests/thinking/voice-player.test.mjs tests/thinking/mobile-player.test.mjs
```

Independent review found two issues. Undo could expose an earlier event again and the build copied discarded duplicate description fields. Regression checks now verify the event is absent after Undo, the loop returns, and only parsed, approved descriptions reach the build. Review also checked guest isolation, origin, revision, recording requests and mobile following during volume changes.

A disposable effects-only preview at 1070 × 720 and 390 × 770 verified the silent default, keyboard toggle, an intentionally damaged clip, Retry sounds, command access and clearing the error on switch-off. Automated tests used simulated audio and GM responses. No paid generation, listening assessment of real recordings, physical phone test or production deployment was performed. Changing a module’s sound files changes its story hash. Start a fresh preview to test a new collection.
