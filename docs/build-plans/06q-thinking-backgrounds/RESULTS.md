# 06Q · Results

Implemented locally in `e7f59a0`. [Decision 062](../../decisions/062-thinking-backgrounds.md) records the media contract. The Classic execution lifecycle is unchanged.

## What changed

- Music and environmental sounds use the same `effects` choices. Repeating the background filename across a location change preserves the playing element. The player can mix a loop, a one-time event and a reading. Both effects fade to half their ordinary gain in 120 ms and recover over 500 ms. Speech loading alone leaves the mix alone.
- Keep public image words once in `caption`. Handouts, reverse views and recorded objects need those words. Other images can omit them. An authorized public quote can give a silent object a live reading. An image recording points to its picture. Reply recordings keep their own script and description.
- Older image fields and duplicated image scripts fail validation. Rebuild converted drafts and start fresh saves. The private local Lair copy checked all seven image scripts against the new captions before dropping the duplicates. All 12 readings were ready without generation. The two loops and six events remain listed.

## Reproduce the checks

Use a sibling catalog converted to the new field, or set `AI_ADVENTURE_CATALOG` to that checkout. The staged data commit `b4f1ecd` in the separate catalog changes only the field name on 68 entries in three games.

```sh
npm run check
npm test
npm run test:all
npm run toolkit:test
npm run docs:check
```

Both engine test runs passed 1,052 checks each, including game replays. Type checks, both installed toolkit modes, packaged music preview and documentation checks passed. In a disposable catalog worktree, install the locally packed tarball with `npm install --ignore-scripts --no-save --package-lock=false <tarball>` and run `npm test`. The six validator tests, all six game folders and 22 Classic cases passed. The catalog's pinned published package already failed the prose opening test on the unmodified base. Keep the migration staged until the compatible package, validator and website can move together. No pin or release changed.

## Player observations

An isolated Chrome run used actual Lair MP3s and scripted replies, at 1366 × 850 and 390 × 844. Start a loop, use Enter to play and stop a recorded passage, then move to a new location with the same loop and let the next reading finish. The same unmuted element advanced throughout. Gain moved from 0.20 to 0.10 and back after Stop and natural completion. A failed location image with no caption offered Retry and opened successfully after retry, with no empty reading. Escape closed the viewer. No changes to the running user games were needed.

With fixed media volume simulated in Chrome, the first run timed out waiting for the loop to start during concurrent tests. Two isolated repeats passed using real Web Audio gain. Automated checks also cover delayed speech, interruption, decoding failure, fallback without Web Audio and switching Audio off. Physical phone audio and subjective loudness remain unverified. Music generation was tested against a simulated provider. No paid requests were made.

Independent review passed 44 focused checks and verified the catalog conversion, public words, Undo and playback identity. It identified a misleading fallback on failed images and unclear migration instructions. Both were corrected before the final checks.

## GM feedback

The scripted player check collected no GM critique. Issues, entertainment and optional challenges were all unassessed. It verifies playback and interface behavior only.
