# Step 3E.4 · Named object properties

**Implemented locally through `539a54a`.** [Plan](PLAN.md) · [Decision 016](../../decisions/016-named-properties.md) · [Author reference](../../../authoring/classic/FORMAT.md)

## Follow-up · Single checks without brackets

[Decision 018](../../decisions/018-single-condition.md) keeps both forms valid in format 6. The games and starter now use a single object for 130 `if` checks, seven `visibleIf` checks and two `givesLightIf` checks. The 19 multiple-condition lists and one empty list stayed intact. The engine also accepts a single condition in `noisy`. Author diagnostics and reference reports preserve the actual input paths.

The 82-turn replay matched exactly. Independent review compared 17 offline scenarios with 167 turns and 150 recorded requests against the prior version, verified 106 reference reports and exercised 1,434 malformed inputs. Two archived Bees drafts that used to fail on the shape of a condition now reach the ending. Type checking, all 363 tests, nine opening checks and the five-page docs build passed. All 102 local URLs checked at desktop and mobile widths resolved. No new model calls or save conversion were needed.

## Follow-up · Readable conditions

[Decision 017](../../decisions/017-condition-syntax.md) updates the original syntax below to format 6. The starter now says `{"gate.open":false}`. Conditions on IDs have explicit opposites such as `notCarrying` and `notInside`. A detail still uses `if` and `text`. The effect, save contents and model tools are unchanged. The version check requires new runs.

All 82 recorded turns matched without normalization. Independent review verified all nine files and 273 reference links. It caught a circular light rule using `notNear` and an inherited field that could override an explicit placement in a programmatic draft. Both were corrected and covered. Type checks and all 358 tests passed. All 115 synthetic cases loaded. The five generated guide pages passed desktop and mobile checks with 102 local URLs. The earlier live trial below was on format 5. We did not sample a new model response for this syntax-only change.

## Original format 5 implementation · `4772d88`

All eight adventures and the starter use format 5. A chest can remain unlocked when the player shuts the lid. An author can trace readers and writers with `node scripts/try-adventure.mjs authoring/templates/starter.json --references gate.open`. The tool schema stays the same. The engine validates a declared Boolean and restricts each write to the chosen interaction’s target.

## Checks

- An independent plan review clarified how several actions can share a target and how a single player verb can apply to different objects. It added checks for transparent lids and unrelated properties on empty devices and spent sources.
- Independent implementation review reverse-mapped all nine definitions to the earlier format. The files preserved their semantics. In 82 recorded turns across the starter, Bees, print shop and Tram, the only differences were the private switch map and first-use field names. After normalizing those fields, rulings, state, scenes, briefings, requests, tool results and nonterminal hint and journal responses matched. No story changes were intended.
- The review also caught an incorrect test assumption about a private object ID. Direct choice matching recognizes the public name, object aliases, choice labels and numbers. A short phrase outside that vocabulary goes to the model. Tests now exercise both numbered choices, a name, an alias, a choice label, wrong-target refusal, undo and named restore. The loader rejects a non-enumerable declaration from a programmatic draft.
- The documented throw example runs in a regression test. Failure to carry the item leaves it in place. A successful throw removes it. Only the optional defeat rule ends the game.
- `npm run check`, `npm test` (354 passed), all nine opening size checks and `npm run docs:build` passed. All five pages fit at 375 and 1280 pixels with no missing local links or assets among 102 distinct URLs. The local game and health endpoints responded after a cold restart.

## Shared verb trial

A private synthetic scene put a gate and a sea chest side by side. Both interactions advertised “open”. In six live GPT-6.1 Terra turns, two each for “Open the gate”, “Open the chest” and “Open it”, the four named requests changed only the intended object. Both ambiguous requests offered the two correct choices and changed no world facts. There were no fallbacks. Named requests used two model requests each and took 2.59–4.22 seconds. Clarifications used one and took 1.50–1.65 seconds. Estimated total cost was $0.012438.

This small trial supports keeping distinct interactions with shared aliases. The model still decides when to ask. The engine enforces the target once an action is proposed. No new multi-target syntax, game parser or public API was necessary.

## Remaining work

Incompatible saves require a fresh run. No save conversion or deployment took place. Newcomer playtests of the cave and Bees remain before Adaptive. The open Gemini timeout issue remains separate from this Terra trial.
