# 06X · Recover interrupted openings and audio

Implemented locally in `e856a43`. A failed opening offers Try again on its card. Thinking waits 60 seconds for a network response and up to 16 minutes for a local assistant. An uncertain result keeps the same payload and ID. A confirmed failure releases the other cards. A recovered opening can play its narration on first display.

Narration now reports trouble by the relevant Play button. Manual Play respects a visible Narration/SFX mute. Restored pages and other tabs synchronize preferences. A 30 second stall releases playback controls. Time spent waiting for browser permission is exempt. The selected illustrated exit is one ivory arch with the existing 44 pixel target.

## Evidence

Both full suites passed 1,081 tests each. The type, guide and installed toolkit checks passed. Independent review verified 53 focused tests. It found and rechecked a stationary playhead refreshing the timeout, blocked audio missing a timeout on resume, stale cross-tab mute feedback, an unnecessary background request on page restoration and warnings affecting handout marker coordinates.

An isolated Chrome session exercised a simulated timeout, busy reply, lost connection, confirmed failure and successful opening at 1,280, 390 and 320 pixels. The retry stayed visible with focus on the selected card. The test compared request bodies, counted one recovered narration attempt and verified the Play control after failure, retry, mute and timeout. It checked the single arch and hit area at each width.

These checks reproduce possible causes. They cannot establish the cause of the original interruption. No live GM call, provider charge, physical phone or listening test was involved. Private GM feedback was off, so there were no reports on issues, entertainment or optional challenges. No release or production change.
