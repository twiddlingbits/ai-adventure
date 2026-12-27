# Interrupted narration

Implemented in `e8a37b5`. The provider accepted the first part of a reading and refused the next. An isolated request reproduced a quota refusal with HTTP 401. After the operator approved an allowance change, all four parts completed in a separate test. The tests exercised speech only. There was no new GM turn or feedback.

The provider now distinguishes a quota refusal from an invalid key. The private history records the reason, part number and HTTP status when available. If the player already received audio, it can check a recent refusal without repeating the request for speech. The check is scoped to the provider instance, session and revision. After one minute or on another worker the player can still show a generic failure.

Both test suites passed 1,126 checks. The local HTTP test interrupted a real response with a simulated provider, recovered the reason and verified the save and call count. The player tests covered streaming and buffered playback. Independent review checked cancellation, privacy and request counts. Type checking, the guide checks and a fresh installation of both players passed. No release or deployment was made.
