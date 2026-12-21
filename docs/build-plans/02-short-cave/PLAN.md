# Two Classic adventures, one engine

**AI Adventure · Step 2 build plan · Step 2A ready to build · 18 December 2026**

First play *The Last Tram* again. The player should still recognize the same puzzle and the same dry voice. Underneath, the station's rules now live in the adventure file. Then open *The Hollow That Answers*, a three-place cave where the most useful thing you can take underground is a sound you noticed on the way in.

**Two playable checkpoints.** 2A rebuilds the tram on the shared engine and can be tested on its own. Stop there for a comparison with the original game. 2B adds the cave, a choice of adventures, light, discovery, resume and undo. Both are Classic. A new way of *saying* a solution should work. A new solution must follow an authored rule.

**Plan review complete.** Independent reviews covered the shared engine, recovery, clue discovery and narration. Before starting 2B, compare all three tram routes and the missed-clue branch with the expected outcomes. Resolve any regressions and record the results.

**Key checks** · [The nine-turn playtest](#the-nine-turn-playtest) · [How a player finds the clue](#make-the-inscription-discoverable) · [The cave](#3-checkpoint-2b--the-hollow-that-answers) · [Narration evaluation](#7-game-master-evaluation)

This is a plan only. It authorizes no implementation, paid service, deployment or production change. Follow the [Step 2 requirements](../../../GAME_REQUIREMENTS.md#step-2-short-cave), [architecture rules](../../architecture/README.md) and [engine independence decision](../../decisions/001-engine-independence.md). Specific story details, limits and evaluation targets below are proposals.

## 1. Starting point and risks

Start from the [Step 1 closeout](../01-the-last-tram/RESULTS.md) and the latest requirements on main. Record the actual commit at implementation time. The last code checkpoint is `e3b5c22`. Type checks, a build and 25 tests passed. Both live routes finished. The local server uses temporary PGlite through the PostgreSQL adapter. The public Turn Zero site still serves the starter.

- **What to keep.** The English prompt, transcript, journey notes, pending indicator, browser-safe API boundary, offline Game Master, server-side Gemini adapter, session isolation, request receipts, reservation checks and spending limits.
- **What to replace.** The single built-in import in the handler, tram-shaped state, fixed verb list, story-specific checks in the interpreter and prompts, fare and boarding fields in narration, hard-coded station UI and the assumption that one session is one game.
- **Evidence to carry forward.** Questions and substituted payments previously spent a token. Narration invented markings and sometimes volunteered advice. Median turns on the final live detour took 3.71 seconds. Keep wrong actions, false prose, spoilers and latency as separate measures. Hosted behavior and two newcomer sessions remain unverified.

Before editing, check the shared board and project issues, run `npm ci`, `npm run check` and `npm test` in a clean checkout, then record a scripted trace of each tram route. Capture expected outcomes, visible facts, hidden clues and the ending. Keep synthetic test inputs and the approved command-only regression case in Git. Leave private player transcripts out.

## 2. Checkpoint 2A · Rebuild the tram first

**First demonstration.** Play the station from its rewritten file through the existing browser and API. Keep the opening, two rooms, commands, clues, voice, rejection reasons and ending. No new setup screen is required at this checkpoint.

| Story decision in the file | Operation the engine supplies | What must remain true |
| --- | --- | --- |
| One portable token starts under the bench | Transfer an accessible object between places, holders and receptacles | There is one token. The glint disappears on pickup. A dropped token stays where it fell. |
| The box accepts that token once on the platform | Check reach, possession and accepted input. Move it into a receptacle that disallows retrieval. | Derive payment from where the token is. Failed payment leaves it untouched. |
| The bell works after payment | Advance a bounded counter by a positive count, stopping at its limit | An unpaid ring gives a click. One paid ring survives travel. |
| At the threshold the tram arrives | Derive the scene, available action and objective from the same condition | The second ring brings one tram. The player is still on the platform. |
| Board at the platform after arrival | Check conditions and apply the authored ending | Award victory once. Play again creates a fresh run. |

### The smallest shared format

Use one versioned JSON definition per story, with stable entity IDs and a content version distinct from the format version. Separate public catalog text, starting state, places and routes, objects, interaction descriptions, authored constraints, feedback and endings. Keep unrevealed information server-side. Define small typed data structures only for operations needed by the playable examples.

1. **Describe an interaction.** For each offered action give it a local ID, plain-English meaning, target and argument types, availability, prerequisites, consequences and failure feedback. Reuse standard movement, inspection and transfer behavior. For example, accepting a particular offering belongs to the box in the file. Possession, reach and one location per item belong to code.
2. **Resolve a turn.** Build the English briefing and offered actions from the current scene. Gemini identifies the player's intent or asks for clarification. A request may name an action, target, item and typed arguments. It cannot set state, reveal a secret or declare victory. Reject substitutions, invented IDs and invalid counts. An attempted remote action gets a useful observable refusal without leaking its destination.
3. **Apply and describe.** Validate the complete change against one revision. Produce the outcome, reason, changed and relevant unchanged facts, required literal text and refreshed view. Supply those to the same Game Master. A narration failure uses the factual result without repeating the move. Commit once. Never use transcript prose as a source of state.
4. **Constrain the format.** Validate IDs, references, placement, valid states, argument ranges and supported operations on load. Test malformed definitions. Give the author the location and reason for a failure. No embedded code, arbitrary expressions, story-specific prompt branches, provider-specific tool dependency or unrestricted property editor.

The interpreter can use object aliases, contextual references and pending options. Avoid implementing a parallel English parser. Keep named verbs and sample lines in the content where possible. The scripted adapter may use narrow fixtures for predictable tests. Both adapters must exercise the same resolver. Remove the old reader and specialized resolver when the rewritten tram works. No legacy file or save migration.

**Make a failed turn diagnosable in 2A.** Step 1 showed “Connection interrupted” during an observation. The cause was never established. Distinguish browser transport failures, interpretation timeout, invalid proposal, provider refusal, storage failure and an uncertain commit. Give the player an honest, actionable message and a short reference. If interpretation timed out before any change, say “The Game Master took too long. Nothing changed. Try again.” If the reply was lost, say “We couldn't confirm your move. Retry to check the result.” For private diagnostics retain only the reference, phase, elapsed time, safe error category and whether a retry recovered an existing receipt. Exclude commands, replies, prompts, cookies, credentials and raw provider errors. Keep narration fallback separate. Verify with injected failures before live play.

### The nine-turn playtest

Add this route to the permanent regression suite alongside the direct route and the detour. In this route the player never examines the box. Keep the shorthand, conversational lead-ins and typo. Use only the commands and expected behavior below as the fixture. Do not copy a session dump or require the model to reproduce a particular joke.

| Turn | Player input | Expected result |
| --- | --- | --- |
| 1 | `examine token` | Reveal the tram emblem. The token stays beneath the bench. Inventory is empty. |
| 2 | `get token` | Exactly one brass token enters inventory. The glint under the bench disappears. |
| 3 | `e` | First arrival on the platform. Mention the lettering without revealing its words. No “back” or “again” implying an earlier visit. |
| 4 | `eat the token` | A playful refusal fits. The token remains in the bag. No new item, transaction or puzzle answer. |
| 5 | `okay, put the token in the slot` | Accept payment once. Inventory becomes empty. A brief callback to the attempted snack is welcome. |
| 6 | `funny.  ring the bell` | The aside is commentary. Ring once. The tram stays across the gorge. Give perceptible feedback. |
| 7 | `look arrond, is the tram moving?` | Answer the question first, despite the typo. The tram is stationary. No second ring, movement, recital of the platform or unsolicited solution. |
| 8 | `ring the bell again` | The second intentional ring brings one tram. The objective becomes **Board the tram**. |
| 9 | `board the tram` | Finish once, show **Journey complete** and offer replay. The inscription has never been revealed. |

**Three checks.** Replay the commands offline through the resolver with scripted interpretations. Run the same words through live Gemini to assess intent and voice. In a browser, verify the visible inventory after every move, including on a phone. It must show **Brass token** only on turns 2–4. Check the panel against the saved result on retry.

**Retry turn 7.** Separately inject a slow interpretation, a malformed action and a lost response after commit. Keep the pending text and retry with the original request ID. Require one committed observation, one paid ring and a usable prompt. Finish turns 8–9. A recovered game has nine transcript entries regardless of delivery attempts.

### Make the inscription discoverable

Winning by experiment is valid. The risk is a player who stops after one ring and has no lead. Use the [authoring principles](../../../authoring/classic/PRINCIPLES.md) to test a small change to the platform description. Keep the two-ring rule and exact inscription intact.

> A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it.

**First paid ring.** Start with observable feedback. “The note fades. Across the gorge, the tram hasn't moved.” Contrast it with the dry click before payment. Leave the next move to the player. A response like “That single ring didn't seem like enough to get its attention” points directly to the count. Reserve that stronger nudge for requested help in Step 3, or for a separate playtest if the introductory puzzle still causes frustration.

**A second chance to notice.** If the player looks closely at the bell or mechanism after a paid ring and has not read the inscription, describe a glint on the lettering beneath the slot. Use this extra detail once per run. Track whether the detail was shown and whether the inscription was read. Restore both with undo in 2B. A focused question about the tram deserves a direct answer. Keep the writing visible on a full look. Reading the lettering or examining the box reveals **“One fare. Two rings.”** Neither action rings the bell. Keep general stall detection and progressive hints in Step 3.

**Branch from turn 6.** A player who missed the inscription inspects the bell, asks “What does that writing say?”, gets the exact clue, rings once more and wins. Verify this branch separately from the nine-turn route. In a separate variation, leave and return after reading but before victory. Inspect the bell again and check that the extra cue does not repeat. Repeat with the three-ring fixture. Reading the changed inscription preserves the first ring. The next ring leaves the tram across the gorge. Only the third summons it. A win without reading proves the puzzle is solvable, but tells us little about whether a stuck player can find help.

### Give the Game Master better context

- **First visits.** In 2A derive first arrival, return or still here from confirmed movement in this run. A look, failed move or retry cannot count as an arrival. Check a genuine return via the waiting room and a fresh start. In 2B restore visit history with saves and undo.
- **Focused questions.** Give the Game Master the specific observation requested and the relevant fact. For turn 7 a good answer is “No. The tram is still across the gorge.” Allow a short flourish. A standalone **LOOK** can still describe the full scene. Apply this distinction to the authored fallback as well as the AI reply.
- **Voice over several turns.** Provide recent exchanges and ask for a natural callback when earned. Keep the snack exchange possible without scripting it. Review turns 3, 7 and 8 together for repeated phrasing such as calling the tram “stubborn” three times. A deliberate callback should build on a player's choice. Avoid vocabulary bans and forced jokes.

### Stop and compare

- Play **take token → east → examine box → pay → ring twice → board**. Compare against the original trace. Preserve “One fare. Two rings.” exactly on discovery and keep it hidden until then.
- Go east first, ring unpaid, try boarding, return for the token, drop and retrieve it in each room, pay, ring once, leave, return, ring again and board. Also try paying in the waiting room, a credit card, “Could I pay?”, a quotation, “Use it”, “pay and board” and a short clarification reply. Verify state, briefing and rendered reply independently.
- Replay the nine-turn route and its clue-discovery branch. Change names, IDs and the threshold and clue to three rings in a fixture. Adapt the winning routes to the new count. Check restart, duplicate delivery, stale response, failed narration and isolated sessions. Inspect the shared engine, live prompts and handler for residual station assumptions.
- Run the offline suite and the live tram comparison within the approved test allowance. Record intentional differences. A broken route, lost clue, unintended payment or special case in shared code blocks the checkpoint. Review the playable tram before building the cave. Include the clue-discovery branch in the newcomer sessions in §7 after unaided play, subject to the private testing limits in §8.

## 3. Checkpoint 2B · The Hollow That Answers

**Proposed opening**

> Daylight comes through the survey hut's roof in more places than the surveyor probably intended. A brass lamp hangs beside a field notebook. Chalk on the door reads BRING BACK THE SUNSTONE. A path leads east into the rock. A barred shaft descends beside the stove.

| Place | What the player can discover | Rules in the adventure |
| --- | --- | --- |
| Survey hut | Daylight, lamp, notebook, blocked shaft. Ordinary examination reveals pinpricks in the paper. | Holding the page up to a lit lamp reveals two short marks and one long one. East leads to the ledge. Return here carrying the sunstone to win. |
| Drip ledge | Water falls beyond the reach of the lamp. A call comes back in two short notes and one long note. | West returns to the hut. East leads directly to the vault. Shouting or calling produces the echo. The player can return for it. |
| Sunstone vault | A resonant slab holds the stone. “ANSWER THE HOLLOW” is cut into the rim. A release lever sits beside the shaft. | West returns to the ledge. Reproduce the rhythm to release the stone. Pulling the lever opens the shaft both ways. Taking the stone and returning home are separate actions. |

**Winning route.** Take the lamp → light it → east → shout → east → “Tap twice quickly and once slowly” → take the sunstone → pull the release → climb the shaft. For the second route, discover the rhythm with the notebook, skip the shout, sing the pattern and walk home via the ledge. No command requires the player to copy a specific verb.

**Apply the [authoring principles](../../../authoring/classic/PRINCIPLES.md).** Give each clue a visible or audible invitation. For example, a drip at the ledge comes back louder than it landed. A page of pinpricks invites a closer look against the light. Test a player who reaches the vault having missed both clues. After a wrong attempt, a faint answering sound from the ledge can give them somewhere to investigate without spelling out the rhythm.

**Make discovery fair.** Convert a clear performance into ordered short and long beats. Compare exact order and length privately in code. Tapping, singing or ringing a suitable object can convey the same pattern. An explicit correct performance works even without a discovery flag. A question, an unclear rhythm or “solve it for me” does not count. Wrong beats give audible feedback and allow another attempt. A second success cannot duplicate the stone. Keep the ordered pattern, its two clues and the release effect in the file. The engine only needs an ordered comparison with repeats preserved. Until the player discovers a clue, keep the answer out of model-facing action descriptions, aliases, error text, metadata and the browser.

**Keep light local.** Add conditional description layers and a shared visibility calculation. A lit lamp illuminates its location, including when dropped. It never burns down. Below ground in darkness, keep sound, carried items, relighting by touch, recovery of a lamp at the player's feet and retracing a known route available. Do not require blind guessing. Keep undiscovered visual exits and details out of the panel and briefing. Prevent entering a new dark passage without usable light. The freed stone can light the return. The shaft has one shared state. Opening it in the vault updates the hut and undo closes both ends.

**Prove reuse.** Add the [flashlight fixture](../../../GAME_REQUIREMENTS.md#independent-object-state) using the same transfer and light operations. Insert the battery, save, close and resume. The battery is inside and the switch is off. Undo insertion and verify the same battery is back in the bag. Insert it again, switch on to reveal a latch, ask a question and undo. The switch is off and the battery stays inserted. Removing the power source removes the light. Run the [glowing chest example](../../../GAME_REQUIREMENTS.md#a2-a-fresh-english-briefing), including undo. Neither test adds a public adventure. Extract a minimal starter file and format notes under `authoring/` and validate the example with the same loader.

## 4. The player and the save

**Choose and return.** Open a compact catalog with the two titles, premise, Classic mode, approximate duration and any saved location. Offer Resume and New game. Ask for a name with a default. Keep a separate guest run for each adventure. Confirm replacement of a run and let a player cancel. Switching adventures must preserve the other run. Use the selected story's identity and voice everywhere, including help, title, opening, ending and the status panel.

**Play.** Keep the prompt and transcript central. Show current location, exits, inventory with useful state and objective. Make Undo and Return to last safe point discoverable by keyboard, touch and text. Preserve input during errors. Announce pending work, results, restores and conflicts without rereading the transcript. Show a short explanation of what goes to Gemini before first live play. Distinguish offline, live and unavailable service. Display the authored fallback when narration fails.

**Save and resume.** Replace the temporary one-run assumption with one opaque browser identity and independently versioned runs. Keep identity in an HTTP-only cookie. Use the same server-side PostgreSQL adapter locally and in development. Add a numbered migration and a private, ignored, persistent PGlite directory for local play. Keep automated databases disposable. The current 90-minute session and process-only database cannot promise resume after a server restart. Propose a rolling 30-day guest retention period for this private test, disclose expiry and test with a controlled clock. Clearing site data may lose access. Do not expose a save by ID alone.

- Pin each run to the adventure ID, content version and format version. Retain referenced definitions for the supported build. A pre-release incompatibility must offer a fresh start with an explanation. Reject corrupt or missing versions safely. A content edit must never silently rewrite an active game.
- Keep the current world snapshot, an ordered record of events, known facts, pending choices, focus, recent dialogue, transcript position and one previous resolved command. Each event identifies the turn, place, action, result and observable changes. Keep the model context bounded. Load saves without replaying the events through Gemini. Save the starting state and a separate safe checkpoint, initially at the hut or waiting room. Refresh the safe point before the ending so the player can explore again. Offer restoration after victory alongside Play again.
- **Undo** rolls back one resolved command and its linked effects. A clarification and its answer belong together. Questions, hints and interface commands do not displace the undo point. Rewind the active history, clues, references and dialogue to match the snapshot. Keep the server revision increasing and never refund model usage. Disable Undo with a clear reason when exhausted. A restore needs no AI call.
- Commit the new snapshot, event, undo point and receipt together. Scope reads and writes to the browser owner and run. Reuse request IDs on retry. A duplicate after a restore must not reinstate an abandoned future. Reject stale workers, late responses and earlier tabs without changing the new scene. Avoid holding a database lock through model calls. Test the transcript and receipt size limits, including a long run that needs a way to finish.

## 5. Work order and ownership

| Order | Owner and files | Demonstration before proceeding |
| --- | --- | --- |
| 2A.1 | Lead with engine owner · `engine/`, `adventures/the-last-tram/`, `engine/tests/` | Lock down the Step 1 traces. Agree on the minimal definition and turn contract. Complete the rewritten tram offline through the shared resolver. |
| 2A.2 | Lead · `backend/ai/`, `backend/game.ts`, `contracts/`, `scripts/`, `tests/`, `web/` | Reconnect the current web game and live adapter. Compare all three tram routes and the inscription branch. Remove obsolete code. Review 2A. |
| 2B.1 | Engine owner · `engine/`, `adventures/the-hollow-that-answers/`, `authoring/` | Add visibility, discovery, rhythm comparison and reversible route changes. Play both cave routes offline. Recheck the tram and both lighting fixtures. |
| 2B.2 | Lead · `contracts/game.ts`, `backend/`, `scripts/`, `tests/` | Freeze the public catalog, start, switch, resume, submit, undo, restore and restart contract. Prove persistence across a process restart and a failed commit. Package both definitions server-side only. |
| 2B.3 | Experience owner · `web/` | With the agreed contract, play both stories on desktop and phone. Switch games and recover a run. Test loading, retry, keyboard, screen reader and small-screen behavior. |
| 2B.4 | Lead and independent reviewer · integration, checks and milestone evidence | Run the complete suite, live comparisons, private hosting checks and human playtests below. Record results, decisions, implementation commit and limitations. |

One owner edits each shared file at a time. The interface can proceed with fixtures once its contract is agreed. Keep the website independent of adventure rules and the shared protocol free of cookies, browser controls and story secrets. A future mobile client uses the same backend. Keep `/api/health` working. Update packaging tests and development instructions along with the files they describe.

## 6. Acceptance and recovery

Run `npm run check` and `npm test` after changes. Keep the default suite offline and include every built-in adventure. Compare world state and player-visible facts at meaningful steps. Match exact text only where the adventure requires it.

| Risk | Acceptance check |
| --- | --- |
| Hidden information | Inspect the initial browser bundle, catalog responses, interpretation and narration briefings. No unseen inscription, rhythm, private condition or hidden route. After discovery, preserve exact clues. After undo, remove abandoned knowledge from future context. |
| Unfair darkness | Drop the lit lamp on the ledge, retrace a known path into the dark vault and return to the illuminated ledge. Separately drop the unlit lamp at your feet, retrieve it by touch and relight it. Check the notebook in daylight and against the lamp. Leaving a lit lamp at the hut must never light the ledge. Verify the UI, English briefing and result agree. |
| Brittle sound puzzle | Try too many, too few, wrong order, an ambiguous attempt and a claimed victory. Try two valid phrasings and a direct correct guess. Require an actual performance. A failed attempt leaves the stone recoverable. |
| One-sided change | Save before opening the shaft, open it, reload, undo and check both ends. Reopen, traverse, return and win. Use a separate run without the stone to test travel both ways. |
| Bad recovery | Close the browser during a clarification and resume. Simulate lost replies, duplicate actions, expired reservations, two tabs, concurrent restart and a delayed old result after undo. Restore the pre-ending checkpoint with Gemini unavailable. Confirm inventory, scene, goal, history and focus match. |
| Privacy and isolation | Two browser profiles cannot inspect or change each other's runs. One player's cave and tram remain separate. Test guessed IDs, expiry, cleared cookies, wrong origin, invalid inputs, paused calls and exhausted limits. Verify zero unauthorized model calls. |
| Interface | Check phone widths down to 320 px, virtual keyboard, screen-reader announcements, reduced motion, focus, draft preservation, failed request and retry, ending and restart cancellation. Keep exits, objective and inventory usable. |

## 7. Game Master evaluation

Use [A6](../../../GAME_REQUIREMENTS.md#a6-testing-the-game-master) and the recorded [Step 1 baseline](../01-the-last-tram/RESULTS.md). Begin with Gemini 3.8 Flash at requested low effort via Turn Zero. Verify the available model and response settings at implementation time. Record what the provider reports and what cannot be verified. Use synthetic fixtures and the approved nine-command regression case for automated evaluation.

**Writing comparison.** Hold the resolved facts and conversation fixed. Compare the authored consequence plus AI reaction against Gemini writing the entire in-world reply. Use eight cases with two phrasings each and two runs per phrasing per approach, for 64 samples. Use payment accepted, wrong-room payment, early boarding, one paid ring, exact inscription, lost light, conversational follow-up and the first look after undo. Undo itself is deterministic. Include one additional planted false payment labeled “blocked.” The reviewer must flag that false claim before the comparison can count.

**End-to-end comparison.** Run five scripts once per approach. Use the direct tram route, the detour, the nine-turn playtest and both cave routes. Include the baseline, full narration, AI interpretation with authored routine replies, and a few locally resolved exact commands with AI for the rest. Record requested and served model, input and output usage, time by phase, median and slowest turn, errors, retries and estimated spend per game. Compare interpretation from the same state using a direct action, three paraphrases, a question, a bluff and an absurd suggestion. Replay failures separately.

**Read a whole session.** Score the nine-turn playtest as a sequence as well as individual replies. Record first-visit errors, unnecessary scene repetition, repeated stock phrases and whether the answer to the specific question was easy to find. A well-timed callback earns credit. A missing joke is fine. Flag a false return, a false claim of motion or a leaked answer as accuracy failures. Use the clue-discovery branch to verify recovery independently.

**Proposed decision rule.** Shuffle the writing pairs and hide the approach. Have a reviewer score accuracy, fair clues, continuity and voice. Any unintended action, material contradiction, missing literal or spoiler requires correction and a rerun before promotion. Full narration must win more pairs for voice than it loses, preserve the confirmed outcomes and complete both games. Target median under 3 seconds, accept up to 5, investigate any turn over 10 and target under $0.10 per completed short game in model charges. Measure across the same sample for each approach. Require the latency and cost limits for promotion. Record the sample, failures and decision in the step's results. Keep the working path if the richer one falls short and repeat the comparison at the next playable step. Try better context, a factual reminder or a stronger model on the failing cases before introducing more rules. Avoid word filters and extra model calls by default.

**Human play.** Have two newcomers try the tram without the solution, one exploring the platform first. Without pointing out the box, observe who notices the lettering, reads it, experiments or stalls. Afterward ask “What did you think you could try after the first ring?” Review a stretch of three attempts without new information as a possible stall. Exclude productive experiments, time spent thinking and retries. Ask what the player was trying to learn. If neither finds the clue, test its placement with someone who misses the first cue. If someone stalls with no lead, try making the lettering clearer before giving stronger advice. If a player says the clue solved the puzzle for them, test a lighter touch. Record where help felt premature and where it came too late.

**Cave playtest.** Observe the first cave experience too, giving each player a chance to discover a different clue without naming it. Record time, sticking points, recovery, unprompted discoveries and whether the voice helped. Verify unaided completion and a restart. Ask whether the echo or the notebook made sense in hindsight. Get consent for transcript review. Keep private transcripts outside Git and operational logs.

## 8. Private hosting and completion

Start locally. The existing approval covers private testing only. Before paid evaluations, verify the current tester group and spending ceiling on the private board. Account for earlier usage, hosting and storage, then reserve a bounded batch. Keep the test private. Do not treat another milestone as a budget reset. Stop and notify the owner at the agreed limit. Verify who may join before admitting newcomers. Confirm recurring database charges, the environment and a cleanup plan before provisioning. No production deployment.

For the deferred hosted check, verify the current Turn Zero development configuration, package layout, function quotas and database behavior. Test private access, storage and a counting fake first. Confirm a second worker can resume a run, reclaim an expired reservation and reject a late commit. Check isolation, transaction rollback, shared call limits and model pause. Measure one application deadline including storage and both model calls. Start from the [Step 1 time budget](../01-the-last-tram/PLAN.md#5-hosted-testing-and-timeout-protection). Test actual cutoffs and recovery before enabling limited live requests. Verify production has not changed.

**Finish** when both games run through the shared engine, the regression and recovery matrix passes, the author example validates, independent review findings have been resolved and the evaluation and hosted evidence are in `RESULTS.md`. Update the milestone index. If hosted access or newcomer testing is blocked, record exactly what remains unverified. Never substitute local results for hosted evidence.

**Later steps.** Defer lamp fuel, flock, pool, extra treasure, death, compound actions, named saves, repeated undo, scoring, progressive hints and journal to Step 3. Adaptive facts, rope bindings, the hill hazard and the [ambiguous lock test](../../../GAME_REQUIREMENTS.md#open-design-problem--when-the-author-accidentally-specifies-the-method) start in Step 4. Defer accounts, imports, guided creation, images, native clients and extensions to their respective later milestones.
