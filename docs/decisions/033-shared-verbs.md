# 033 · Match interactions by verb and target

[Decision 034](034-object-transfers.md) supersedes earlier object transfer examples and object movement syntax in format 23.

Accepted for format 22 and [Step 3E.18a](../build-plans/03e18a-shared-verbs/PLAN.md). Updates the unique verb convention, [generated actions](022-containers-and-effects.md), [comparison spelling](024-integer-properties.md), [parameter comparisons](026-action-parameters.md) and [local testing](013-author-testing.md).

## Why

A player putting bees in either hive is doing the same thing. Requiring a second verb like `house-box` leaks implementation detail into the Game Master’s vocabulary. Requiring a player label for every action duplicates information. Guessing the label from the verb and object alone can turn “throw at the troll” into “throw the troll”.

## Decision

Use one interaction per `verb` and `targetId` pair. The verb describes intent, the target identifies the recipient, and `item` selects what moves. A `store` effect lists accepted items and normally puts the selected item inside the target. That does not grant a general container capability. The item’s position is authoritative. Use `item` and `inside` for specific placement checks.

Keep a unique authored verb as its own reference. For a repeated verb use `verb@targetId` wherever a rule must refer to a particular interaction. Neither component can contain `@`. For example `"after":"put@straw-hive"` selects one successful transfer. This is a reference in adventure data, never a new verb to send to a tool. Reject ambiguous references. Generated container operations use the same public verbs and remain unavailable as authored event references.

For recovery, remember the actual verb and target together even for a generated action. If the player takes a kite and then needs to answer a question about a gate, opening a chest instead begins a new order. Undoing it leaves the kite in hand.

Remove `choiceText`. Use differences between validated public options to construct numbered choices. When two options cannot be distinguished safely, ask the player to specify what they mean. Never use a private reference or Game Master instructions as a label. Keep the option itself for selection and revalidate it.

Use `<`, `<=`, `>`, `>=`, `==` and `!=` in place of the existing operator words where supported. Keep direct equality, membership, `becomes` and `crosses`. One compact mechanics entry drives one real command through the engine. A recorded exchange still tests the provider protocol and narration separately.

## Consequences

Hard cut to format 22. Migrate the active games, starter, recordings, examples and tests together. Begin fresh runs. The [approved lifecycle](../architecture/execution-lifecycle.md) stays unchanged. Verify the same game with reversed rule order, failed attempts, hidden alternatives, undo and complete recorded solutions. A mechanics replay cannot establish how a live model interprets language.
