# 062 · One background loop and one script per picture

This updates public image text in [045](045-illustrated-thinking.md), the effects collection in [060](060-thinking-media.md) and image recordings in [061](061-thinking-narration.md). The owner requested a hard cut.

## Background audio

The same MP3 player can repeat cave air or a score. Keep `effects/effects.json` and the two playback kinds. One `ambience` loops, one `event` plays once. Describe the mood and where it belongs in the existing private description or the module. Let the GM decide. Selecting the same file across locations keeps the same audio element running. Omission carries the sound in place and clears it on arrival elsewhere. An explicit null stops it.

Mix speech over both. A rapid fade down and a slower return keep voices clear while preserving the sense of place. Use an adjustable gain where the device fixes media volume. Keep playback running if neither control is available. The author may prepare original instrumental clips with `--music`. Generation choices stay out of the adventure.

## Public captions

The arrival reply and ordinary item names often say enough. A handout, a reverse view or a recorded object needs exact public words. Require `caption` in these cases. Elsewhere include it when it gives a reader information the prose leaves out. A live object reading may use an exact public quote. Private selection guidance stays private.

An image recording takes its words and availability from `image`. Only reply recordings need `text` and a selection `description`. Reject both duplicate fields on image recordings and the earlier `alt` image field. Recheck the audio after a caption edit. Validation cannot verify the words inside an MP3.

## Checks

Build all four authoring examples together. Test that a silent picture still opens, no private description becomes public, Undo discards quotes, and prepared readings use the single source of words. Check a loop across two locations and out of the group, during and after narration, on Stop and after a failure. See [06Q](../build-plans/06q-thinking-backgrounds/PLAN.md).
