# 06AB · A repeating ending in one video

The local player and toolkit use a single optional `loopStart` in seconds. With no value the final frame holds. Zero repeats the file. A positive time repeats the ending. Older manifests must replace `loop: true` with `loopStart: 0` and remove `loop: false`. Check earlier defaults too. The player no longer changes illustration playback for the operating system motion preference.

## Dragon trial

Catalog revision `df821ab` keeps all five original introductions and their separate sound cues. The eight Veo 3.1 generations total 46 seconds including discarded takes. Billing was not measured. Looping requires no generation, extra sound or game move.

| Scene | Keyframe in seconds | Direction |
| --- | ---: | --- |
| First bend | 8 | Keep the eye open after the pebble |
| High ledge | 8 | Let the original approach finish once |
| Warning | 8 | Leave a small pulse after the flare |
| Stirring | 5.958 | Hold the poised paw above the gold |
| Fire on the floor | 4.417 | Sustain the jet with outward smoke |

A blind review of the 22 illustrations caught smoke drifting backwards. A new fire take starts from the last frame. Overlapping one second of forward motion softened the smoke briefly and removed the reversal. Independent review checked the replacement again including every frame within half a second of the join. Other review samples leave intervals unchecked. The leap still finishes on the open eye. The ledge blast still finishes on the pebble.

## Checks

- Verified the five WebM keyframes against their authored timestamps. All five returned twice within 0.002 seconds of the requested time in the browser at 1280 × 800 and 390 × 840. These are local seek positions, not network or frame-display latency. Physical phones remain untested.
- With a scripted narrator, the climb showed Replay at the loop point. Replay returned to the start. Closing the menu and a picture dialog resumed the ending. Independent review prompted the fix to show Replay as the introduction finishes.
- Passed all 1,116 engine and site tests, toolkit tests, documentation checks and installed catalog checks (nine tests, six games, 22 Classic cases). This was a playback check, with no new live GM assessment of the puzzle, optional challenges or entertainment.
- No publication. Recheck the integrated package and deployed range responses before release.
