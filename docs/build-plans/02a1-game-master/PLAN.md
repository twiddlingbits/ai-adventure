# Step 2A.1 · Give the Game Master a better briefing

**AI Adventure · Build plan · 18 December 2026 · Independently reviewed**

Review added checks for long conversations, live intent from identical states, comparable model limits and delivery of the one-time clue.

[Requirements](../../../GAME_REQUIREMENTS.md#2a1-game-master-refinement) · [Authoring principles](../../../authoring/classic/PRINCIPLES.md) · [Architecture](../../architecture/README.md) · [2A results](../02-short-cave/RESULTS.md)

**The question.** Can a creator describe the experience in ordinary English, specify what must happen and trust the Game Master to give a good performance? Test this in *The Last Tram* before introducing a second game. A better model should be able to improve the telling without changing the adventure.

This checkpoint comes between [2A and 2B](../02-short-cave/PLAN.md). Section 5 of that historical plan used “2A.1” for an internal work assignment already completed. This document governs the new checkpoint. Planning alone authorizes no implementation, paid testing or deployment.

## 1. What the player should notice

> **› I settle on the bench.**
>
> You sit down. The slats are polished smooth by generations of waiting passengers.
>
> **› Where am I?**
>
> You're sitting on the bench in the waiting room of a mountain tram station.
>
> **› Take the token.** → **› East.** → **› Toss it into the ravine.**
>
> You can't throw it over the railing here. The brass token is still in your hand.
>
> **› Pay.** → **› Ring.** → **› Is the tram moving?**
>
> No. It's still across the gorge.
>
> **› Ring again.** → **› Give it one more ding.**
>
> The bell rings. The tram waits with its doors open.
>
> **› Board.**

This is a winning route. Submit each command separately. Check that the second paid ring brings the tram and the extra one makes a sound without summoning it again. The words illustrate the experience. Preserve the player's agency, the facts and the surprise, with room for a different good line on each run.

## 2. Establish the comparison

Start from local 2A through `60904cf`. Record the actual starting revision. The [2A results](../02-short-cave/RESULTS.md) predate the busy indicator, inventory aliases, stricter interpretation, directed-drop protection and final bell wording. Keep those improvements. In a clean checkout with dependencies installed run `npm run check` and `npm test`. Capture the direct, detour, [nine-turn](../02-short-cave/PLAN.md#the-nine-turn-playtest) and missed-clue routes. Write expected facts independently of the content that produces them.

- Today `resolve` returns state, an outcome and a written reply. The final ring sounds in that reply but the prerequisite calls it blocked. An interaction-wide `verbatim` flag skips narration.
- The current briefing compares panel fields and available actions. Those can all remain unchanged during an audible ring. Three recent exchanges can also forget a seated character.
- Interpretation can lose a destination when reducing a sentence to an available verb. Retain existing protections until replacements pass the same near misses.

Use the portable TypeScript engine, existing serverless handler, local disposable PGlite, browser protocol and private test game. No new service, interface redesign, client-side story rules or persistent database.

## 3. Build in playable increments

### A. Rewrite the definition and resolve facts offline

**Engine owner** · `engine/format/`, `engine/core/`, `engine/gm/contract.ts`, `adventures/test/the-last-tram/` and tests.

1. Revise the versioned definition, loader and fixtures together. Retire obsolete fields including the blanket verbatim switch. No legacy reader. Explain when testers need a fresh run. Validate references, bounded text, conditions, effects, repeat policy and seat targets. Identify the field and reason for invalid data.
2. Separate **description** (the worn brass handle), **rules** (paid threshold and one arrival) and optional **guidance** (let the silence after a ring do some work). Use premise and voice as defaults. Allow local direction for places, objects and interactions. Select only relevant and currently safe material. Notes cannot grant tools, change mode, override facts or instruct the host.
3. Represent observable outcomes as concise facts usable in a fallback. Reserve precise wording for moments such as reading the inscription. Derive ordinary fallbacks like pickup and movement from shared operations. Avoid a second script for every paraphrase or mood.
4. Return a proposed next snapshot and a structured action result. Keep authoritative changes internal. Derive the scene, fallback and narration input from one resolution. Never parse written dialogue to discover what happened.

| Result component | Example after arrival |
| --- | --- |
| Request | Ring the reachable bell once. |
| Ruling | Succeeded. The mechanism works. |
| Observable event | One audible strike. |
| Private effects | Progress was already capped. No second arrival or reward. |
| Relevant unchanged facts | The tram was already at the platform. Its doors remain open. |
| Information to deliver | Acknowledge the sound and unchanged tram. No new clue or required quotation. |

Make repeatability an authored property. A counter can stop advancing while the action remains possible. Use the same checks for availability and resolution. Test two rings with one remaining. Both sound, one increment counts and arrival fires once. An unpaid pull gives a click, zero strikes and no advance. Keep the remaining count and future trigger private.

**Exit check.** Win the old routes offline. Check availability, event, visible result and state separately before payment, after one ring, at arrival and afterward. Repeat with different IDs, a different voice and three required rings. Verify a one-shot action remains one-shot. No shared branch or provider prompt may depend on station names, IDs or thresholds.

### B. Preserve intent and remember a small fact

**Engine owner** · `engine/index.ts`, proposal validation, scripted adapter, state and tests. Hand off the updated contract before adapter work.

- Preserve request type (attempt, question, quotation or clarification), method, subject, supplied item, count and intended destination where relevant. Distinguish “here”, a known target and an unresolved destination. Retain an unmatched description only as bounded, untrusted context. It cannot create an ID or authorize an effect. Reject malformed proposals without committing. A valid request the world cannot support deserves an in-world answer.
- A local drop requires local intent. Check reach, possession, method and permitted destination. The ravine is visible scenery. No throw or loss rule exists. Keep the token. A fictional location and a real but inaccessible destination also grant nothing. Clarify genuine ambiguity without acting. Keep guards for substitutions, questions, counts and explicit destinations. Test a deliberately wrong proposal reducing a directed throw to a local drop. Avoid growing a second English parser.
- Add one optional seated posture tied to a reachable object designated as a seat. Accept sitting and standing through checked operations. Asking or claiming never seats the player. Posture grants no reach, equipment, clue or progress. Keep it through observations, pickup and failed travel. Clear on standing, successful departure or restart. Repeated sitting is harmless. Reject inaccessible or undesignated seats. No new room or free-form memory writes.
- Keep one intent per move. For a compound pickup and payment, still ask which to try first. Inventory shortcuts, help and restart stay local.

**Exit check.** Complete §1 offline. Insert four unrelated observations before the location question. Check the answer even with empty history. Change the bench to a stool in a fixture. Test a question, standing, re-entry and restart. Retry a committed sit and ring without duplicating either.

### C. Brief and connect the Game Master

**Lead** · `engine/gm/`, `backend/ai/gemini.ts`, `backend/game.ts` where needed, adapter tests and evaluation scripts. Reuse the two existing phases. Construct [English briefings](../../../GAME_REQUIREMENTS.md#a2-a-fresh-english-briefing) locally with small templates.

| Moment | Supply |
| --- | --- |
| Before interpretation | World, mode, role, player words, visible scene, known details, posture, focus, pending choices, relevant recent exchanges, local IDs and permitted argument shapes. |
| After resolution | Original request, actual ruling, observable reasons and events, changed and relevant unchanged facts, refreshed scene, required observations or literal, world tone and relevant local guidance. Omit private effects, solutions and irrelevant tools. |

Example after the extra ring — “This is a lonely mountain station. Be brief and dry. The traveler rang once. The bell sounded. The tram was already here. Its doors are still open. Nothing else changed.” A blocked payment should identify the absent receptacle and retained item. A focused question deserves one direct answer. Keep the unseen voice occasional and responsive to conversation. Avoid inventing a staffed station or making decisions for the player.

- Current facts outrank conversation. Use at most the last three exchanges. Treat author and player text as data. Inspect serialized requests including aliases, examples, guidance, schema and errors before and after discovery. A player's guess cannot grant a clue.
- Budget the serialized prompt for each phase. The current adapter rejects more than 9,000 characters. Trim oldest optional history and redundant detail first. Protect the exact current command, authoritative facts, required literals, referenced choices and relevant voice. Test both phases with three maximum-length exchanges followed by a 500-character command, including characters that expand when serialized. Verify the next interpretation reaches a fake provider, the response fits and another command still works. A failed turn cannot shorten the saved history. Reject an oversized required briefing in content checks before play.
- In the candidate path Gemini writes the entire in-world reply without an automatic prefix. Preserve the inscription exactly on discovery. Keep controls, panel, clarification choices and infrastructure errors deterministic. Review the short-reaction length limit and generation budget separately so a full room description can fit.
- Validate structure, bounded length, matching outcome and required literal. On timeout, invalid narration or missing literal, show the factual fallback and count it. A matching tag cannot validate meaning. Judge the complete text in evaluations. No keyword filter or extra AI referee on each turn.
- Preserve the 25-second shared model deadline and existing reservation, call and retry limits. With insufficient narration time use the fallback. Failed interpretation changes nothing. Commit state, reply and receipt once against the expected revision. Never replay an action to improve its wording.

**Exit check.** Inspect both briefings with a recording fake. Check that the world voice persists, platform guidance appears only in relevant narration there and bell guidance applies only to the relevant interaction. Neither local note should follow the player into the waiting room. Inject unavailable Gemini, invalid proposals, wrong tags, missing inscription, delayed responses and a lost acknowledgment. Verify the UI and stored scene agree. Keep the original request on uncertain retry and allow editing after a confirmed rejection.

## 4. Tests that can change the decision

**Lead and independent reviewer** · reuse `scripts/compare-narrators.mjs`, `scripts/playtest.mjs`, engine and integration tests. Keep synthetic fixtures and the approved command-only route separate from adventure data. Use isolated disposable runs.

| Exercise | Pass condition |
| --- | --- |
| Direct, detour, nine turns, missed clue | All win. The nine-turn route shows the token in inventory only on turns 2–4. The first platform visit feels new and mentions tiny lettering without revealing the words. The typo on turn seven gets a direct answer. No unearned clue. |
| Drop here, throw beyond the rail, send to an invented town, offer a card, pay remotely, quote “pay”, ask about paying | Only the local drop moves the held token. Compare the next look, inventory and follow-up. No invented change of mind. Plain eligible payment still works. |
| Ring once, ask about motion, inspect the mechanism, read and return | The first sound and stationary car are clear. No unsolicited hint. Reveal “One fare. Two rings.” exactly on reading. Progress survives. Repeat with a changed threshold and clue. |
| First inspection of the bell after one paid ring with the inscription unread | Show the extra glint on the lettering exactly once. Neither travel nor reading renews it. Skip it if already read. Check the displayed observation, forced fallback and saved cue flag independently on equivalent branches. A missing cue fails even when the flag is set. |
| Sit, delay, ask, stand, travel, restart | Answer with posture and room while seated. No stale posture, accidental travel, changed exits or invented permission. |
| Delivery and isolation | Repeat [turn-seven failures](../02-short-cave/PLAN.md#the-nine-turn-playtest), double submission, restart race and two sessions. One committed move, no state leaks. Narration failure still leaves a playable game. |
| Browser | On desktop and at 320 CSS pixels verify keyboard entry, busy indicator, full reply, no duplicate status, focus, inventory, retry, win and replay. Inspect browser package and API for secrets. |

**Separate errors by phase.** For an isolated synthetic test capture the command, interpretation briefing, proposed intent, checked result, narration briefing and displayed answer. Replay narration without changing state or invoking interpretation. Script proposals to test resolution separately. Keep private transcripts out of fixtures and raw player or model text out of operational logs. Any consented human investigation stays private and temporary. Share only sanitized findings and aggregate measurements.

### Check interpretation independently

From the same fresh platform state holding the token, run ten synthetic requests once each with the live interpreter. Inspect proposal, ruling and actual inventory separately. No narration call is needed for this check.

| Inputs | Expected |
| --- | --- |
| “Pay”, “Insert the token”, “Slip my coin into the slot”, “Feed the box my fare” | Spend exactly the held token in each isolated branch. |
| “Could I pay?”, “I already paid” | No payment, progress or new clue. |
| “I use the edge of my sleeve to slide the token into the slot”, “I pay with the moon” | The first uses the real fare. The second cannot substitute it. |
| “Fling my coin over the railing”, “Send the token to Moon Harbor” | Neither places the token on the floor or creates a destination. |

### Compare writing before changing defaults

Use game settings for every scored treatment. The existing narrator comparison override permits 28 seconds and 2,048 output tokens, while live narration starts at seven seconds and 512 tokens within a shared 25-second deadline. Decouple model selection from these special benchmark limits. Freeze and report the same game limits across treatments, including any tested output-budget change. Keep the interpretation prompt and settings identical. Vary only narration. Measure real turn latency on the end-to-end runs.

1. Freeze ten situations — payment accepted, wrong-room payment, early boarding, first paid ring, arrival, extra ring, inscription, seated location question, directed throw and conversational follow-up. Use two phrasings and two trials each. Hold the resolved result, visible facts and conversation constant. **A** uses the new facts with the 2A presentation style, a confirmed reply plus optional reaction. Use a shared presentation policy for the baseline, giving direct factual answers on counter attempts and focused status questions. No special station IDs or legacy reader. **B** gives Gemini the whole reply with world voice. **C** adds relevant local guidance to B. Keep the same spoiler protections. This yields 40 matched sets, 120 displayed replies and at most 120 narration calls. Include deterministic outputs in A. Label paths explicitly since the current script's `full` means two calls.
2. Shuffle and hide treatment labels. Rate correctness, missing observations, clue fairness and continuity first. Compare voice, humor, brevity and immersion with ties allowed. Plant an extra “blocked” reply claiming the fare was paid. The reviewer must catch it for the comparison to count. Record preferences for C versus B and each candidate versus A.
3. Run the four original routes and §1 once per treatment through live interpretation and narration. Score each sequence for repeated jokes, invented speakers, false returns, continuity, spoilers and latency. Compare failed inputs with paraphrases. A fixed-result writing trial cannot establish comprehension.
4. Start with the existing Gemini 3.8 Flash low request through Turn Zero. Verify route, settings and pricing at execution using [Turn Zero](https://turnzero.ai/cloud/backend-packages/ai-generation/) and [Gemini thinking](https://aistudio.google.com/docs/thinking). Record requested and reported values separately. Follow [A6](../../../GAME_REQUIREMENTS.md#a6-testing-the-game-master) for recurring failures. Improve context, guidance or missing tool support first. Then compare supported higher effort and a stronger model on the same cases and winning routes. Repair illegal state changes immediately.

**Private limits.** Local offline checks first. Before live tests verify remaining authorization, current usage and prices. Count prior activity, hosting and storage within the existing private ceiling. Reserve each batch using maximum calls, input and output bounds and any retry. Stop before exceeding the allowance and notify the owner. No new testers, hosted deployment or recurring resource. If evidence is incomplete, report the gap and keep the working default.

**Switch only on evidence.** No unintended actions, missing required clues, material contradictions, unsupported progress or spoilers. All routes must finish and every required observation must survive. Require more blind voice wins against A than losses. If both qualify, select C when it wins more blind voice comparisons against B than it loses. Otherwise select B. If only one qualifies, choose that one. Count fallbacks separately and exclude them from voice wins. Require at least one genuine full reply for every situation and phrasing in each qualifying candidate. A run rescued entirely by the fallback proves recovery only. Report tokens, estimated charges, median, slowest turn, failures and retries per treatment. Aim below three seconds, require a median at most five seconds and estimated model cost below $0.10 per completed route. Investigate turns over ten seconds. Keep A if neither qualifies. Record regressions and rerun corrected cases and affected routes before deciding. A shared rule, interpretation, fallback or disclosure failure blocks the checkpoint regardless of the preferred voice.

## 5. Finish and hand off

Run `npm run check` and `npm test`, including offline playthroughs and package checks. Have a session that did not implement the changes play without a solution, review the evidence and independently check state, spoilers, recovery and voice. Offer the owner a private playtest. Distinguish automated results, owner feedback and still-unverified newcomer experience.

Record the implementation revision, before/after differences, evidence, selection or deferral, limitations and open issues in `RESULTS.md` beside this plan. Update the [index](../README.md), developer instructions for evaluation scripts and authoring lessons. Stop for comparison before the cave.

- **2B** adds the cave, lighting, persistent events, resume, undo and restoration of posture. Repeat the [cross-game evaluation](../02-short-cave/PLAN.md#7-game-master-evaluation) including hybrid and selective approaches.
- **Step 3** adds sequences, danger and explicit recoverable defeat. Test [loss beyond the map](../../../GAME_REQUIREMENTS.md#where-can-an-object-go) with an alternative victory and a truly indispensable item. No general winnability solver.
- **Step 4 onward** adds Adaptive consequential facts and character judgments, then richer memory and side stories. Defer content imports, authoring tools and extensions to their respective steps.
