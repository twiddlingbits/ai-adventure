# 036 · Use meaning and existing facts before adding fields

Accepted for [Step 3E.20](../build-plans/03e20-classic-language/PLAN.md). Extends [006](006-language.md) and [033](033-shared-verbs.md). Supersedes the conditional primary directions in [027](027-objectives.md). Keeps the private hint boundary in [035](035-contextual-hints.md).

## Decision

Before adding an adventure field, ask whether the Game Master can already do the job from public facts. The model interprets intent and phrases an answer. The engine determines what is observable and what happened. A fact necessary to act, solve a puzzle or understand an ending must survive loss of narration.

Format 25 removes interaction `aliases`, primary objective `when`, object `possibility` and adventure `banter` in one cut. Preserve aliases for objects and routes. Match a verb and target using `gmActionMeaning` and the schema. Give the player one enduring primary purpose. Keep optional goals conditional, preserve discovery timing and derive progress from ordinary observations. Give the narrator one `gmVoice`. Critical warnings and exact quotations stay protected.

Keep story-specific blockers. Use ordinary transfer checks for missing possessions when they give equivalent rulings. Return the visible item's identity and the obstacle, with a readable fallback and no private IDs. The author still controls acceptable items, consequences and payment. Do not let prose authorize an action.

## Evidence and follow-up

Test paraphrases with the live model since a prerecorded choice cannot demonstrate understanding. Measure whether `preconditionsMet` helps on the same states with the same model, separately from format changes. Retain it unless removing it preserves correctness and cost without extra calls or guessed results. No change to checks, turn timing, hints or player controls. See the [original alternatives](../architecture/narrator-options.md).

Keep `preconditionsMet`. The matched trials were mixed, and the omitted flag did not reliably prevent a missed call. The clearest improvement came from giving a verb a purpose that is understandable away from its target. The Tram uses `insert-fare`. In the waiting room the model can see that verb and the shape of a remote attempt. It cannot see the box’s ID, local meaning, parameters or private rules. Keep this distinction in the tool schema as well as in the briefing. Check both “Pay my fare” and “Can I pay here?” whenever that boundary changes.
