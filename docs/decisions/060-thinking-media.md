# 060 · Use the same conventions for Thinking media

[062](062-thinking-backgrounds.md) supersedes this record on background audio and public image captions.

This supersedes the file location in [059](059-thinking-cast.md) and extends [045](045-illustrated-thinking.md) and [058](058-spoken-thinking.md). The owner requested a hard cut. No compatibility reader or save migration is provided.

[061](061-thinking-narration.md) extends these conventions to pre-recorded narration and replaces the cast’s readings.

## Why

A bare effects array, a separate cast file and several names for the same collections made an author learn a new convention for each guide. The same single-line description could also pass one loader and fail another. The image builder copied the raw source, including values that parsing had discarded.

## Decision

Use the [three named lists](../../authoring/thinking/MODULE.md#images-voices-narration-and-sound-effects) at predictable paths. A WebP or effect MP3 has one exact filename and a purpose. A voice has a portable name because the same performer can read many lines. Keep `narration/` separate for finished readings. Reverse views, image alternatives, actor fallbacks, pre-recorded readings and loop behavior each serve a particular medium.

Share the private description and file naming rules. Build and identify each collection from validated metadata and approved assets. Include stable descriptions in the ordinary GM briefing. Keep private account bindings out of it. Keep existing turn boundaries. Log the selected images, voices and effects together. Distinguish a game with sound effects from one that offers speech.

## Consequences and checks

Use a fresh build directory and new playthrough after updating a draft. Old media saves may have a different story hash. The [combined guide tests](../../tests/thinking/media.test.mjs) load the published examples, exercise one request and observation, compare rebuilt adventures and reject old shapes. The separate image, voice and effects tests cover access, discovery, replay and Undo.
