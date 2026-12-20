# Step 3E.4 · Named object properties

[Requirements](../../../GAME_REQUIREMENTS.md#3e4-name-object-properties) · [Decision 016](../../decisions/016-named-properties.md)

**Goal.** An author can write a gate and a chest that both respond to “open”. The chest stays unlocked when closed. An author reading the route and victory rules can distinguish seeing a way through, permission to use it and carrying the prize.

## Contract

1. Cut over to format 5. Reject old and mixed definitions with actionable paths. Incompatible saves need a fresh run. Keep earlier results intact. Do not migrate a player’s live database.
2. Objects may declare Boolean initial values, for example `"properties":{"open":false,"locked":true}`. Use the object ID grammar for each key. Validate own entries, no dotted names or undeclared reads and writes. Read `{"is":"chest.locked","not":true}` and write `{"type":"set","property":"open","value":true,"success":"The lid rises."}` on the target. A prerequisite prevents opening while locked. Effects retain existing sequencing, cost, first-use and interruption semantics.
3. Initialize an independent private map per run. Container visibility tracks only `open`, supply power only `on`, once-only refill consumption only `spent` (initially false, engine controlled). Validate these declarations and incompatible refill uses. Other names have only author-defined meaning. Preserve inventory, light, fuel and item positions. Keep property names and private rules out of the model and player protocols.
4. Replace the condition `held` with `carrying` everywhere. Keep internal position tags. Rename only the outer route condition to `visibleIf`. Nested `requires[].if` still explains a blocked route and `finish.if` still checks arrival. Preserve the starter's hidden south exit until the gate opens.
5. Give each authored action on a particular target its own ID and distinct `choiceText`. For example, `open-gate` and `open-chest` share the alias `open`, and `close-chest` also targets the chest. The Game Master selects an ID and target or asks for clarification. Aliases guide the model. Test explicit choice, clarification with pending choices but no world change, selection and a mismatched ID and target. No new interpreter, property-writing model tool, generalized expressions or Adaptive behavior.

## Build and verify

- Get an independent plan review before coding. Capture deterministic turns on the old format. Migrate the starter, catalog, test adventures and current fixtures. Compare replay results, scenes, tool requests and replies after normalizing only private state representation. Explain differences.
- Update types, validator, resolver, save boundary, change reference report and checks together. Index object references and property readers and writers. Keep archived examples historical. Exercise wrong types, unknown names, inherited keys, missing conventions, mixed vocabulary and errors in nested conditions.
- Prove unlock, open, close, reopen, repeat, wrong target, rejected actions, independent runs, undo and restore. Preserve transparent lids, access rules, darkness and reach. Changing an unrelated property on an empty device or spent source must still work and cannot restore fuel. Test route discovery versus refusal and carrying on arrival. Verify the existing save version check rejects stale saves before receipt replay or restore and permits a fresh start.
- Update the author guide, reference, principles, examples and generated site. Include how to choose names, shared player verbs and tests. Use the real callable path for a focused synthetic language check if available. Distinguish model behavior from deterministic guarantees.
- Run all offline adventures, `npm run check`, `npm test` and the docs build. Get an independent implementation review before integration, fix findings and record evidence and commit in results. Newcomer acceptance is separate. No deployment.
