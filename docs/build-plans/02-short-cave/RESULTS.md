# Step 2 results

## 2A · The Last Tram

**Playable locally · 18 December 2026.** Started at `46e3d24`. Implementation through `3766a67` on `codex/step-2a-tram`. This is the first stop in the [plan](PLAN.md). Step 2B has not started.

The [tram definition](../../../adventures/classic/test/the-last-tram/adventure.json) now supplies the interactions, prerequisites, thresholds, feedback and ending. One item position determines possession and payment. The engine checks reach and typed arguments, applies a transfer, advances a bounded counter or finishes the game. The same facts drive the scene and Game Master briefing. A new session starts fresh. The Step 1 reader and tram-specific state are retired.

The tram is a **test game**. The development entry points select it explicitly. The private package contains one server-side definition. Neither its hidden rules nor the [command fixtures](../../../adventures/classic/test/the-last-tram/tests/commands.json) belong in the browser. The production handler stays disabled. The [catalog](../../../adventures/classic/catalog/) is empty.

### Comparison with Step 1

| Route | Original offline trace | Step 2A |
| --- | --- | --- |
| Direct | Won in six moves. Examining the box revealed the exact inscription. | Same inventory, location, objective and win at each step. The platform mentions lettering before it can be read. |
| Detour | Won in 16 moves. An unpaid attempt clicked. A paid ring survived travel. | Same progression. Drops and retrieval work in either room. The first paid ring describes what the player can hear and see. |
| Nine commands | The offline adapter missed the conversational payment and ring. It gave a generic answer to the question and never won. | Wins in nine. Inventory shows Brass token only on turns 2–4. The first platform visit is new. The observation reports a stationary tram. The inscription stays unread. |
| Missed clue | No second chance on bell inspection. The offline adapter missed the reference to writing. | Inspecting the bell after a paid ring reveals a glint once. Reading preserves the first ring. Leaving and returning never renews the extra cue. |

**Offline checks.** A clean install, type checks and 25 original tests passed before editing. After integration, `npm run check` and `npm test` passed with 40 tests, including a packaged build, disposable PostgreSQL-compatible storage, session isolation, malformed files, clue visibility, clarification, stale work and model failures. A variation renamed the item, counter and interaction and required three strikes. After the changed clue was read, two strikes still left the tram across the gorge.

**Recovery.** On turn seven, injected a slow-model timeout, malformed proposal and lost commit acknowledgment separately. Retrying the same request produced one saved observation and a nine-entry win. In Edge at 1366, 390 and 320 CSS pixels, dropped the browser response after the server committed. Checked inventory every turn, original request ID on retry, the ending and replay control. At 320 pixels keyboard retry and a fresh start also passed. These are simulated viewports. The cause of the original playtest interruption remains unknown.

**Independent review.** A reviewer reproduced accidental payments with a different method or destination, unrelated speech ringing the bell, visibility questions revealing the inscription and mismatched retry references. Added checks for each and reran the independent review successfully. Guarding explicit offers may reject unusual wording. Keep testing paraphrases with the live interpreter.

### Live comparison

Local engine calls through Turn Zero requested Gemini 3.8 Flash at low effort. Responses reported `gemini-3.8-flash`. The response did not confirm thinking effort. These are the final completed runs for each script, including model thinking in reported output counts. The live detour uses 17 turns including reading the box.

| Script | Moves | Calls | Input tokens | Output tokens | Median turn | Slowest |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| direct | 6 | 11 | 10,098 | 269 | 3.75 s | 4.09 s |
| detour | 17 | 31 | 28,839 | 679 | 4.25 s | 12.30 s |
| nine | 9 | 15 | 13,234 | 293 | 3.08 s | 4.11 s |
| clue | 10 | 18 | 16,577 | 402 | 3.03 s | 6.88 s |

All four reached the ending. Each row represents one run. The account balance changed by about $0.18 across the evaluation window including earlier attempts and reruns. This is an aggregate estimate. No per-game billing breakdown was available.

- Earlier runs had one narration fallback and two interrupted interpretations at the original 12-second deadline. Replayed the interrupted routes. Kept the overall 25-second model budget and allocated up to 18 seconds to interpretation and seven to optional narration. The final detour still had two turns over ten seconds. Interpretation took 8.73 and 12.30 seconds respectively. No cause was established. Latency remains above the three-second target.
- The Game Master recognized the typo and the aside and made a natural callback to the snack. In one trial it repeated the status answer. In another it volunteered that one chime was insufficient. Focused status answers now stand alone and the tram author requests exact bell feedback. No prose filter is used. The final nine-turn run preserved discovery and answered the motion question in 1.23 seconds. Some reactions still embellished incidental scenery.
- Updated the [authoring principles](../../../authoring/classic/PRINCIPLES.md) with near misses, testing the whole response and separating the author's expectations from the game's implementation. The future creator-facing runner and optional MCP interface are specified in the [requirements](../../../GAME_REQUIREMENTS.md#how-an-authoring-assistant-tests-a-draft).

### Still open for Step 2

Review this playable checkpoint before the cave. The catalog picker, persistent resume, undo, full narration comparison, private hosted checks and newcomer playtests remain for later work. No public deployment, new database subscription or new testers were involved.
