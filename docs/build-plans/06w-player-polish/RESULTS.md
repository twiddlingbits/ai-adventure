# 06W · Simpler audio and game layout

In `f2edcc4` the player uses system volume for speech. One-time sounds play at 55% and the background has three choices, 10%, 20% and 40%. The middle setting is the default. Speech halves both background and event levels. The browser remembers the two switches and background choice. An earlier high background preference maps to Loud.

Removed the generic new journey notice from Thinking starts and Classic restarts. Kept the wait indicator and added space around the desktop hosting credit. No change to exit markers.

## Verification

Both test suites passed all 1,070 tests on the final runs. Type, guide, installed package and 42 focused tests passed. One earlier run reported two successful concurrent replies in the local assistant test. Subsequent runs passed. The toolkit lead will investigate the intermittent result separately before release.

An independent review covered mute, playback continuity, fixed-volume devices, fades and the responsive layout. A silent browser test used the local website shell with a synthetic opening and checked keyboard selection, the menu, the footer and the absence of the notice. At widths of 1280, 949, 921, 820 and 390 pixels the two controls fit side by side. At 320 pixels the second control wrapped with its three squares. Gaps measured 3 pixels. No horizontal overflow was observed.

No live GM calls, listening session or physical phone test were needed for this interface check. GM feedback was off. No issue, entertainment or optional difficulty suggestions were collected. The local catalog preview was restarted. No release or deployment.
