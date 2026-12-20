# 3E.14 · Movement and consequences

[Requirements](../../../GAME_REQUIREMENTS.md#3e14-movement-and-consequences) · [Decision 029](../../decisions/029-movement-and-consequences.md). Review before implementation. Use format 17, fresh runs, local checks only. Include the [3E.15 cave trial](../03e15-cave-trial/PLAN.md) in this build.

## 1. A refusal can matter

Pull the press lever with the paper guide crooked. The print fails and a sheet goes to waste. Checking the lever beforehand does nothing. Fixing the guide still lets the player win. Use The Last Proof to demonstrate a public count of spoiled sheets.

```json
{"if":{"guide.aligned":false},"text":"Only the tail prints. The guide sits crooked.",
 "effect":{"type":"increment","property":"press.spoiled","amount":1}}
```

- Permit a single optional property effect on any interaction, pickup or route blocker. Use a fully qualified path, a literal set or fixed adjustment. Reuse type checks, bounds and saturation. Keep private inputs out of writes. Reject remote refusal effects. Do not add a second failure handler or turn player text into rules.
- The first matching blocker supplies the reason and any change. Apply exactly once for a concrete local attempt, including a wrong answer to a puzzle. Never on inspection, preparation, a missing parameter or item choice, invalid or misdirected calls, prior stops, inaccessible targets, darkness refusals, already held pickups or implicit transfers. Require a separate take where its failure has a consequence.
- A refusal still stops the order. Suppress success effects, success observations and after-verb endings. Use normal state endings after consequences. Charge one physical step for a consequential pickup or route refusal. For a consequential interaction refusal spend one step unless cost is zero. Preserve existing costs without effects. Show the reason, warnings and updated facts even on narration fallback. Undo the whole order, retry once without repeating effects.

## 2. Move something without inventing a new tool

```json
{"type":"move","objectId":"guards","to":"dock"}
```

A successful interaction can move a nonportable object (a guard, a lift) from its authored position or current location to a top-level location. No containers, deposits, handheld items, resurrection, arbitrary tool destinations or teleporting the player via an object ID. Keep one placement record and avoid floor text for relocated scenery. Require an explicit interaction target for object movement. A standalone move to the current destination has no effect. Moving an already positioned object alongside another change is harmless. Reject duplicate destinations for the same subject within a group. Check local details tied to a moved object.

```json
{"type":"movePlayer","to":"cellar"}
```

Provide authored relocation for a chute or portal. Share visit, focus, danger, destination observations, light, objective, ending and recovery handling with travel. A relocation teaches no route or way back. It does not let a model choose an unlisted destination. Ordinary movement still respects routes, light, exits and blockers. Combine moves with property changes or spending an item using existing atomic groups. Validate everything against the original snapshot. Commit once and spend at most one step. A confirmed move refreshes the next tool vocabulary.

## 3. Entering a place

Compare a haunted room that extinguishes a lamp against existing onStep and onChange. Neither is a general arrival trigger. Support an optional ordered onEnter list on a location. Use the same property effect as blockers. A rule has optional if, required effect, public text and optional interrupt (default false). Use the first match per newly entered layer, parent before child. Run only after actual travel or relocation, never at initialization, on a look, while staying in the same layer, on blocked movement, restore or retry. A parent fires once when entering the shared room. Prevent cascades by excluding movement, scripting and additional hooks. Apply arrival changes before the ordinary cost and reaction pass, then check results and endings. Do not announce a change when its value stays the same. Test muted and interrupting entries, darkness and cross-position travel.

## 4. Alternatives

Keep an if list as AND. Allow {"anyOf":[{"stored":"house"},{"stored":"house-box"}]} as one condition anywhere ordinary tests are permitted. Require two or more single tests, no nested groups. Preserve each context's restrictions, diagnostics, visibility, parameter handling and reference indexing. A transition trigger must still be required in every onChange rule. Never hide a reach check inside light conditions. Use the shared objective in Telling the Bees and verify both solutions.

Review all eight adventures and the starter for duplicate results, ordered choices and restrictions that could be simplified safely. Preserve different hints, clues and endings. Record the reasons to merge or leave each case.

## Independent plan review

- Validate an attempt before applying any consequence. Preserve ordinary refusals and legacy event costs. An OR arm satisfied by state alone is no evidence of a wrong guess. A preview cannot infer the answer. Keep hidden writers out of observed totals.
- An onChange rule must still require a transition. Only standalone exact AND terms prove writers exclusive. Include every possible watched property when checking self-writes. Reject ambiguous or conflicting drafts. No alternative may bypass light or access checks.
- Spend a single step on physical effects, including zero-cost relocation for purposes of arrival and danger detection only. Neither a portal nor an approaching threat creates a retreat path. Preserve the museum's interrupting recall with a crown onChange warning, and the cave's advisory observation in its public success result.
- Apply first-match entry effects before costs. Use explicit numeric amounts for rule adjustments. Movement is available on successful interactions, alone or in a group. Use authored IDs only. No chained effects.

## 5. Acceptance

Update validation, reference reports, the eight adventures and starter, affected cases, author guidance and architecture checks. Reject malformed references, wrong types, legacy fields, invalid combinations and hidden information leaks. Exercise a different story using movement, a consequence and entry together. Check saves, retry, undo, state loss, hints, first matching order, repeated failures, public briefings and budget. Compare 50 offline checks against 3E.13, all three cave paths, recorded cases on both adapters, TypeScript, tzDocs and the full test suite. Have independent review verify the changes. Document differences and cost in complexity.  No Adaptive, NPC scheduling, deployment or live calls.
