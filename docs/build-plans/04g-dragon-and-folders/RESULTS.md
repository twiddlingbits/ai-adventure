# Illustrated Dragon and local adventure folders

Implementation `60cc03e` is ready for human playtesting. The [local picker](http://127.0.0.1:5203/#adventures) opens three Thinking and ten Classic adventures. The first Thinking card starts *The Dragon’s Small Lair*. Each engine keeps its own saves and model settings. No public deployment took place.

## What changed

The combined preview builds the folders in [the local menu](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/adventures/local-menu.json) and runs the copies. Each has its own cover. Sharing requires only copying the playable folder. The author can compress it separately. It still contains private story directions. The separate engine previews and the hosted Classic release keep their existing workflows.

The Dragon has nine location illustrations and five object illustrations. See the [art prompts](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/adventures/thinking/catalog/the-dragons-small-lair/ART-PROMPTS.md), [menu cover prompts](COVERS.md) and [port notes](https://github.com/twiddlingbits/ai-adventure-kit/blob/5b0ad27b22d87d4160f2c8d3199efa1697151b23/adventures/thinking/catalog/the-dragons-small-lair/NOTES.md). Those files contain spoilers. The guide now asks authors to choose the intended source of difficulty, plan picture changes and make the order of timed consequences explicit.

## Evidence

- A blind playtest reached victory with Undo. The jump initially discarded a follow-up action without making that clear. The revised directions tell the player why the command stopped.
- Astra Low and Terra Low each passed the twelve scripted moves and branches using standard service. The 24 synthetic moves cost about $0.204 in total. The checks cover returning to the floor, carrying the sword, the last warning, a compound leap, a free question, victory and three ways to lose. They check outcomes and picture selection. They do not guarantee consistent narration on every run.
- Chrome opened each of the 13 entries, loaded the covers and returned from Classic with both engines’ saves available. Checked phone, tablet and desktop widths, invalid name handling and recovery after an unknown story. No model calls were needed to check menu navigation.
- Independent review identified a possible build overwriting another input, a broken path back after failed starts, private routes in the hosted bundle and evaluation fixtures depending on menu choices. The build now checks all destinations before replacing any files. Regression tests cover overlapping paths and unrecognized files. Fixed research fixtures and the recorded rehearsal are independent of the live menu.
- All 717 automated tests passed, along with `npm run check` and the nine-page author guide build. Both illustrated themes accept the public cover and deny unrevealed gameplay pictures. Folder tests check every menu entry against its source, including the save identity and all artwork.

## Scope

The combined picker is a private local preview. It does not accept public uploads. The Dragon port uses the Classic solution and timing. Its final illustration and inventory reflect the sword’s final position, which differs from the Classic end screen.
