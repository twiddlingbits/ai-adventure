# UAI phases 8 and 9 · Local browser and server results

[Try the local rehearsal](../../local-development.md#rehearse-the-shared-browser-player-locally). The existing browser preview remains the default. Only `aak serve --uai` loads the separately installed reference host.

## Ownership

The shared host owns browser presentation, HTTP, cookies, ordered commands, receipts, leases, history and save slots. AI Adventure Kit supplies a factory for the selected adventure. The factory restores the private notebook, progress and the last two exchanges needed by the Game Master. It grants fresh media references for that position. The same transition handles portable language requests and the configured preview with tools, corrections and performance choices.

The CLI owns credentials, assistant messages and request limits. Its optional private logs observe a committed action once, including after a retry. A listen belongs to the revision that authorized it. A restart or a loaded checkpoint gets a fresh report. The shared preview keeps up to 16 reports open. If an older visit returns after eviction, its next move or undo starts a separate report without reopening an old path. Late playback observations with no matching open revision are ignored.

## Offline evidence

- The native baseline passed 36 checks. The final standalone suite passed 334 checks with one catalog-only skip. The full suite passed all 384 checks with the reviewed publisher source. Type checks, authoring documentation checks and the installed toolkit test passed.
- All 28 focused checks passed against the packed interface. The assistant CLI answered a real local request, used a tool and corrected a rejected notebook edit. A simulated lease clock advanced to 899 seconds while separate assistant processes read the same request. A competing start was refused. No 15-minute wall-clock wait was needed. Closing the preview invalidated the pending exchange.
- A simulated paid transport stopped before request 101, including tool and correction requests across restarts. Private observations stayed out of the browser and model correction. Cancelling while casting prevented synthesis. Damaged tracks were refused without changing the current position.
- Dragon exercised recorded narration, an event sound, continuing ambience, a scene change, still images, video and authorized range and cache responses. The other visitor and stale handles after a move or undo failed. In Chrome at 360 and 1440 pixels the video loaded, Climb opened the path and Undo returned to the lair. The reference host reviewer also exercised Listen. The three interactive Thinking cards fit at 360, 768 and 1440 pixels. The title shows the year in parentheses while the listing retains its original precision.
- A fresh offline npm consumer installed both kit candidates, the shared interface and the reviewed Orchard package. The packed Ferry reached victory on turn six. Orchard JSON and the prebound TypeScript edition each completed 18 inputs including a saved clarification, restart, restore, victory on turn eight, undo and redo. The installed AI CLI passed the assistant and simulated paid checks. Package versions stayed unchanged.

### Shared browser rehearsal

The kit supplies player commands for Examine, Take, Drop and Use on. It supplies percentages for exit markers and object targets in both views. An earned handout keeps its marker while the current scene still offers that route, even after the handout leaves the Game Master's two-exchange memory. The kit keeps a set of earned handout names in private state. An opaque key lets the browser recognize the same picture or video. Only the current authorized handle can open a file.

The shared player owns playback and browser preferences. The local package comparison used AI Adventure Kit archive `e06f4240` and UAI archive `311b6432` (SHA-256 prefixes). All 59 installed UAI distribution files matched the build. The shared audio tests passed 7 of 7. The separate Chrome comparison in `universal-adventure-interface/examples/parity` passed 19 of 19 using offline providers.

- Chrome played the Dragon clips and retained the background loop through Climb. The second narration began after seven seconds of the eight-second introduction. With narration at 1, the measured background and event gains were 0.1 and 0.275. Stopping restored the background to 0.2. Loud persisted at 0.4 after a reload. Replay reused the event sound without submitting a move.
- Followed text in the transcript and in a long caption inside an open dialog. Manual scrolling suspended following. Resuming and stopping restored the original text nodes. A historical Listen played the earlier turn. Undo replayed no event.
- Two simulated playback denials reused one recording. A voice limit before the first bytes returned HTTP 429. A limit during a partial MP3 stream used a status-only HEAD request scoped to that attempt. Both produced a limit message without another speech request. Stop canceled the stream without checking status. A simulated stalled background track offered Retry after 30 seconds.
- The rehearsal covered the standalone browser and mobile viewport emulation. It did not measure subjective listening quality or exercise physical mobile devices, live speech, branded layout or hosted persistence. The native preview and its package imports remain available.

### Local Take a Lantern integration

A host can now import [configuredGame](../../../package/APPS.md#use-a-shared-uai-player) directly from `ai-adventure-kit/engine`. The site no longer needs a path into the kit's session directory. The native preview still works independently.

The follow-up AI Adventure Kit archive `9e8d8654` passed the installed import, authoring and CLI checks. With UAI `38acff80`, the 28 shared checks passed again. The site's disposable PGlite rehearsal restored all four publisher editions after a database restart. Thinking used scripted responses with the games’ packaged media. Classic ran the JSON rules. Separate guests and the two Hollow editions had independent journeys. An expired media handle could not open a fresh copy of a scene. A stale request could not restart a completed journey. The expanded rehearsal also restored the six installed historical editions. Their local source links are for testing only. A release still needs reviewed immutable builds.

### Walkthrough coverage

[The comparison](../../../tests/uai/walk.mjs) ran every scenario below through the native session and the shared walkthrough runner. It compared the private input frame for each Game Master request and selected public fields and reply text. It used scripted replies, including mock labels for exits and objects and a separate staged low-oil fixture. It checks delivery of a player's command and continuity across branches. It cannot judge the puzzle solution, prose, model choices or full audiovisual experience.

| Adventure | Scenarios | Commands | Save and restore steps |
| --- | ---: | ---: | ---: |
| The Dragon's Small Lair | 2 | 43 | 56 |
| Telling the Bees | 11 | 69 | 0 |
| The Hollow That Answers | 10 | 79 | 36 |
| The Bell in the Fog | 14 | 35 | 0 |
| The Night Post | 2 | 27 | 0 |
| Total | 39 | 253 | 92 |

The Last Ferry ran separately through the portable and configured sessions. Both reached victory with and without saving the letter. The Classic maintainer recorded the 27-edition audit in Classic Adventure Kit's `tests/uai/README.md`. All 209 native walkthroughs passed, including 194 with structured actions. The 97 public routes exercised 1,082 inputs. Two of 555 authored messages remain unreachable in each format. The kit's native report identifies the Orchard and Mouse Matinee states.

All Game Master and synthesis responses were local fixtures. Game Master feedback on issues, entertainment and optional challenges was off except for deliberately supplied test observations. Those observations are synthetic. No live provider, hosted database or deployment was exercised.

## Before switching hosts

| Existing consumer | Required handoff |
| --- | --- |
| The CLI's native preview, `startPreviewServer` and the embedded launcher | Keep native fallback until browser controls, keyboard and pointer interactions, reverse views, audio mix, stream cancellation, preferences and error recovery are verified together. |
| The browser asset builder, package packer, `/player/web`, its body template and legacy player exports | Coordinate the shared browser assets with Take a Lantern's page builder and branded shell. Verify the installed package without a source checkout before retiring imports. |
| `/game-server`, guest handling, parser, speech, feedback routes and function packaging | Assign the provider integrations to the kit and generic transport to UAI. The site owns authentication, quotas, approvals and secrets. Keep existing public import paths for this rehearsal. |
| `/pglite`, `/postgres` and migrations | Verify persistent controls, cold media authorization, hosted concurrent requests and uncertain provider charges. Keep the pre-UAI Hollow save isolation check from [phase 3](../uai-3/RESULTS.md#before-a-hosted-switch). |

The reference rollout owns the remaining coordinated work, including the final documentation and import audit. Keep the reviewed publisher revision and the shared terminal example link in that release check.
