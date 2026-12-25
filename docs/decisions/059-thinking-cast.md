# 059 · Separate a cast from its recordings and host

[061](061-thinking-narration.md) supersedes the format and selection of pre-recorded readings.

[Decision 060](060-thinking-media.md) supersedes the cast file location. The cast now lives in `voices/voices.json`.

A narrator can sound different across two replies because a GM changed voices, because the delivery changed or because synthesis varied. A recording made in the author's account can play on another host even when that host cannot reuse the same custom voice. This extends [058](058-spoken-thinking.md) and [056](056-package-interfaces.md).

Keep portable cast names, descriptions, fallback choices and optional exact readings beside the module in `cast.json`. Only matched finished clips in `narration/` enter a build. Store private bindings, audition samples, synced workspace lists and caches separately. Check the visible target and current revision before serving any audio. A prepared reply requires an exact match. Play the GM's arrival once. Give items a control in the close-up.

The server remembers the narrator and the first performer assigned to each character. The GM directs delivery in its existing response and can search the host-approved voice library by description. A host can explicitly allow limited Voice Design. Only an authorized listen attempts creation. Reserve by game and slot before doing paid work. Undo rewinds fictional choices and retains the spent allowance. Hosts are responsible for durable reservations, access and costs across processes. An unavailable design uses a fallback.

Keep observations in the existing private playtest file. Save directions beside picture choices and link listening events to the accepted revision without changing the current branch. Compare speaker labels and short performer codes without storing transcripts or raw provider identifiers. No observation proves that a player heard a particular sound.

Verify with the [server and toolkit tests](../../tests/thinking/voice.test.mjs), [player tests](../../tests/thinking/voice-player.test.mjs) and the [playtest guide](../../authoring/PLAYTEST.md#check-narrator-and-character-voices).
