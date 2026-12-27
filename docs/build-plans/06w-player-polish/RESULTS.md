# 06W · Simpler audio and game layout

In `f2edcc4` the player uses system volume for speech. One-time sounds play at 55% and the background has three choices, 10%, 20% and 40%. The middle setting is the default. Speech halves both background and event levels. The browser remembers the two switches and background choice. An earlier high background preference maps to Loud.

Removed the generic new journey notice from Thinking starts and Classic restarts. Kept the wait indicator and added space around the desktop hosting credit. No change to exit markers.

## Verification

Both test suites passed all 1,070 tests on the final runs. Type, guide, installed package and 42 focused tests passed. One earlier run reported two successful concurrent replies in the local assistant test. Subsequent runs passed. The toolkit lead will investigate the intermittent result separately before release.

An independent review covered mute, playback continuity, fixed-volume devices, fades and the responsive layout. A silent browser test used the local website shell with a synthetic opening and checked keyboard selection, the menu, the footer and the absence of the notice. At widths of 1280, 949, 921, 820 and 390 pixels the two controls fit side by side. At 320 pixels the second control wrapped with its three squares. Gaps measured 3 pixels. No horizontal overflow was observed.

No live GM calls, listening session or physical phone test were needed for this interface check. GM feedback was off. No issue, entertainment or optional difficulty suggestions were collected. The local catalog preview was restarted. No release or deployment.

## Follow-up on desktop audio and site credits

The desktop player places the audio group beside the Game Master selector. The same inputs move into the illustrated game menu on smaller screens. Standalone previews without a desktop selector keep audio in the game. The website supplies the credit line and version. The player moves that line to the bottom of the compact menu and restores it on return to desktop or the catalog.

In a scripted Dragon session, the audio group and credit line fit at 1280 and 921 pixels. At 800 and 390 pixels, the game menu showed the credits after the task. Changing the background to Quiet and resizing in both directions preserved the selection. The check used a simulated opening with no GM feedback. Independent review identified the website's matching menu template as a dependency for the next package upgrade. The website README records that check.

## Follow the spoken words

The Thinking player scrolls the transcript or page when the highlighted phrase would fall outside the visible area. Scrolling back pauses following while the reading continues. **Follow narration** returns to the current phrase. The timing estimate is unchanged.

A scripted Dragon opening and reply used a silent 45-second playback track. At 1280 × 730 and 390 × 780, the reader could scroll back, stay there and resume following. At 1240 × 480 the page moved to keep the phrase below the header. Independent review identified two cases covered by regression tests, a keyboard that reduces the visible height and a playback tick arriving before a scroll event. All 35 voice player tests and 1,107 full-suite tests passed, along with type, guide and installed toolkit checks. No live GM ran, so there was no feedback on issues, entertainment or difficulty.
