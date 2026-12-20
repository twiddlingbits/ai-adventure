# 026 · Action parameters

[Decision 034](034-object-transfers.md) supersedes earlier object transfer examples and object movement syntax in format 23.

[Decision 033](033-shared-verbs.md) changes comparison spelling and selects the parameter schema by verb and target.

Accepted for Step 3E.11. Format 14 supersedes the specialized answer, beats and count arguments and extends [024](024-integer-properties.md) and [025](025-automatic-properties.md).

## Why

A spoken password, a rhythm and a time all supply information for one action. Nesting a puzzle inside a Boolean assignment prevented a correct answer from guarding a group of changes or a discovery. Requiring the engine to recognize a wrong answer by comparing its prose also made hints depend on wording.

## Boundary

The adventure declares a small typed vocabulary per interaction. The model sees public descriptions and constraints for available actions and fills in a nested `parameters` object. The tool schema carries each author’s `inputGuidance` as the provider’s standard `description`. List `parameterNames` in the briefing without duplicating guidance. Label any shared field instructions by verb. For example, convert “a quarter past three in the afternoon” to hour 15 and minute 15. A literal puzzle answer instead needs evidence in the current player input. Keep accepted answers and blockers private. An enum is public vocabulary, never a secret solution. Keep item and target IDs separate to preserve reach, concealment and ownership checks.

The engine checks the exact verb’s contract, applies defaults, verifies literal evidence and resolves ordinary blockers. Values last for that action only. An author can explicitly copy a checked integer or Boolean into a compatible property via `valueFrom`. Grouped writes are atomic. Time, reactions and ordered results follow the existing action rules. An incorrect answer is a game refusal. A missing answer calls for clarification. A malformed tool call uses bounded correction. No expressions, implicit persistent state or automatic guessing.

## Evidence

Use the [plan](../build-plans/03e11-action-parameters/PLAN.md). Check literal answers, leading zeros, near misses, ordered rhythms, count overflow and repeated calls, two clock hands, optional force and Boolean switches. Verify identical behavior through both local provider substitutes. Use fresh runs only.
