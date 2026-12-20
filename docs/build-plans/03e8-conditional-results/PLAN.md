# 3E.8 · Conditional action results

**Goal.** Let authors separate what changes from what the player observes, using one result selection rule. Follow [requirements](../../../GAME_REQUIREMENTS.md#3e8-conditional-action-results) and [decision 023](../../decisions/023-conditional-results.md). Obtain independent plan review before coding.

## 1. Establish the contract

- Capture the same 82 deterministic turns as format 9. Include the first ring, crossing, overshoot and repeat in targeted tests.
- Cut over to format 10. Every authored state-changing interaction (`set`, `advance`, `store`, `remove`, `refill`, `divert` or grouped `effects`) requires a sibling `onSuccess`. Accept nonblank text or a nonempty ordered array of closed entries with an optional `if` and required `text`. Require exactly one unconditional final entry. Reject misplaced fields, obsolete success keys and old drafts with a precise path. Keep discovery evidence and ending-only interactions separate. Reject `onSuccess` on those forms.
- Use the existing condition evaluator for single tests and all-of lists. Allow `justCompleted` only for the same counter in an advance result. Compare the immediately preceding count with the new one. Reject it elsewhere, including normal location details. Update the author reference report.
- Keep `advance` to type and counter. Eliminate `countPhrase`, `progress`, effect `complete` and `onRepeat`. Repetition is allowed. Migrate any one-shot rule to an explicit complete blocker. No changes to player commands or the tool argument schema.

## 2. Resolve each action once

Apply all checked changes together. After encounter changes and costs, choose the first matching observation before adding ending text. Keep extra scene changes, discoveries, costs, warnings, capture, ending precedence and the single undo boundary intact. Never select a success branch on a refusal, clarification or no-op. Never evaluate results against the end of a later step in the same order.

Expose the successful repetition count as a public number on the tool result. Use the requested count or one for a successful advance, independent of lifetime total. Preserve coherent offline narration with the confirmed observation and a count when needed. Do not disclose private limits, hidden branches or author IDs through results. Preserve public blocked-attempt observations and the original retry semantics.

## 3. Migrate and prove

Migrate all eight games, the starter, generated container verbs, fixtures, validation and author tooling. Exercise ordered results in The Last Tram and Telling the Bees. Add a non-counter example in tests that reads the final state of a group and a single transfer or property change. Keep fixed outcomes concise. Update the authoring guides, examples, migration notes and engine overview. Label historical recorded transcripts and identify differences from the current format.

Test ordering, fallback, visibility, counters, explicit repeat blockers, invalid expressions, groups, first-use warnings, undo, receipt replay and interrupted compound orders. Verify the actual public evidence through a recorded provider exchange. Compare saved scenes and observations with baseline and explain differences. Run `npm run check`, `npm test` and `npm run docs:build`. Verify the served guide and starter. Have a separate reviewer examine the integrated implementation before committing. Record evidence, deviations and implementation commit in RESULTS.md. No live provider calls, hosting, release or Adaptive work.

## 4. Read-only counter properties

The user approved this additional format 10 change after the first implementation passed. Review before coding. Replace `partial`, `notPartial`, `complete` and `notComplete` predicates with dotted reads. Accept nonnegative safe integers for `value` and Booleans for `partial` and `complete`. Preserve `justCompleted` as an action-only transition and the first-match rule. Require distinct object and counter IDs. Resolve by owner, preserving ordinary declared Boolean properties including those three names. Keep save state, increment mechanics, exposure and tool arguments unchanged. No comparison language or new setters.

Migrate examples, historical test translators and authored tests. Teach the difference between field order and branch order. Check zero, exact, partial, crossing, overshoot, repeat, negative Boolean, legacy syntax, numeric strings, bad numbers, collisions, undeclared properties, write attempts and author reference paths. Compare the format 10 run before and after this syntax change. Review the integrated change and rerun all checks.

## Independent plan review

The independent reviewer found the design ready and identified three checks to add before implementation.

- Reject an empty condition array anywhere in the list. Only the final entry omits `if`.
- With the last unit of fuel in use, select the branch for the extinguished lamp. Preserve warnings and any ending.
- Return `performedCount` for this successful advance even when a shared counter hides `observedCount`. Check two separate rings, a duplicate call ID and an unpaid click. A duplicate returns the original fact without repeating the change. An unpaid click supplies only its failure evidence.

The independent review of section 4 added checks for quoted reference paths, an object with the same Boolean field names, the actual total after overshoot and ordering when both a continuing state and a crossing event match.
