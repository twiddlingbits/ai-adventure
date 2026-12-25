# 061 · Select recordings within a spoken reply

[062](062-thinking-backgrounds.md) supersedes this record on image-bound recordings.

This replaces the recording layout in [059](059-thinking-cast.md) and extends [060](060-thinking-media.md). The owner requested a hard cut.

## Why

A reusable performer and a finished recording serve different purposes. Bundling readings with the cast left the GM unable to select a character’s recorded line in the middle of improvised prose.

## Decision

Give pre-recorded narration its own [named list](../../authoring/thinking/NARRATION.md) with files, kinds and private descriptions. The transcript anchors a choice to the public reply. Match in order, return to the narrator between recordings and save only accepted selections. A caption recording follows the visibility of its object or handout.

A player can listen to a complete recorded reply without a speech account. A mixed performance uses the existing private streaming and cache path. Charge only for the live parts. Reject the old layout. Leave private bindings, credentials and unused audio outside builds.

## Verification

Check [combined examples](../../tests/thinking/media.test.mjs) and [speech playback](../../tests/thinking/voice.test.mjs). Exercise exact words, authorized selections, replay, Undo, missing live speech and private observations. Rebuild in a fresh folder after migrating.
