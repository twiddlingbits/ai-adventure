# 3E.11 · Action parameters

Implemented locally in `d2e5259`. [Plan](PLAN.md) · [Decision 026](../../decisions/026-action-parameters.md)

## What changed

Format 14 uses typed parameters scoped to a single action. Eight adventures and the starter now use the new format. Begin with a fresh run. The old effect fields and top-level tool arguments for answers, beats and counts are rejected. The existing single counted increment provides a standard integer input with a default of one.

A player can give a password and an item together. Private blockers test answers and ordered lists. A clock can copy two checked integers atomically with `valueFrom`. A string of words can describe how firmly to pull a cord without making force a permanent property.

Following author feedback, the adventure uses `inputGuidance`. Each tool schema supplies that text in the provider’s standard description. The briefing lists parameter names for each local verb. Shared names must have the same type. The public schema combines ranges or choices while the engine validates the selected verb. The clock example in the guide is executed by the tests, including a check of the serialized schema.

## Evidence

- TypeScript checks, the five-page tzDocs build and all 442 offline tests passed. The preview served the format reference, walkthrough and starter. A transient Windows rename failure on one docs build cleared on retry.
- Compared 14 resource scenarios, 22 discovery scenarios and 14 compound commands before and after. All 50 records matched apart from timings.
- Replayed the ten recorded cases from the test adventures and starter on both provider adapters, 20 runs and 198 turns. No live model requests, deployment or change to saved data. Replays exercise rules, request shape, recovery and budgets. They do not assess live language understanding.
- Independent plan review caught potential bypasses through generated container verbs and retained puzzle answers. Tests cover both. Implementation review found mismatched remote parameter validation, mutable pending choices, different no-op timing for single and grouped writes, and a solved puzzle prompting for a missing beat. Input visibility, choice isolation, timing and ordered blocker checks now cover these cases. A known obstruction placed first can answer before requesting more input.
- The two providers use the same input descriptions and boundaries. An invalid second hand after an earlier pickup can be corrected within the same turn. Undo restores the original state. A missing or fabricated literal answer clarifies without changing the puzzle. An incorrect supplied answer can still cost time.

## Follow-up

Try live paraphrases for time, force and rhythms during the next authorized model evaluation. No provider performance conclusions were drawn here. Optional objectives, encounters, one-time warnings and legacy narration fields remain outside this step.
