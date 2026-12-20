# 3E.18a · Shared verbs and simpler author tests

[Requirements](../../../GAME_REQUIREMENTS.md#3e18a-shared-verbs-and-author-tests) · [Decision 033](../../decisions/033-shared-verbs.md) · [Review evidence](../03e18-architecture-review/RESULTS.md) · [Lifecycle](../../architecture/execution-lifecycle.md)

Start at `5de8686`. Keep 3E.19 for independent creation and Classic acceptance. Review this plan independently before coding. Implement only the four approved changes. No deployment, live comparison or lifecycle change.

## A. One public verb, several checked targets

- Cut to format 22. Validate unique (verb, targetId) pairs and ordinary ID rules. Reserve built-ins. Shared references use `verb@targetId`, including `action:verb@targetId` for discoveries. Distinguish endings, repeated failures, first use, evidence and storage. Reject ambiguous, stale and unknown references. Keep reference search useful for a bare verb and each qualified entry.
- Use one selection rule for validation, preview, available parameters, execution, pending choices, recovery and hints. Explicit targets never fall through to a different rule. For an omitted target choose the only public match or request clarification. Never infer from hidden contents, private blockers or list order. Preserve unique-verb remote refusals. Never expose an unavailable sibling to distinguish two local options. Generated open, close and put use ordinary verb/target pairs. Respect target overrides and prevent collisions.
- Send one schema verb per distinct name, one briefing entry per available pair and parameter instructions for that pair. Preserve both adapters, corrected invalid calls and refreshed facts after movement. No English parsing.
- Remove `choiceText` from data, schema, validation and all active examples. No replacement author field. Use public object, route, item or parameter differences for clear numbered choices. If still ambiguous ask for a specific action. Preserve numbered and uniquely named selection, cancellation, hints, no extra tick, stale target checks and hidden-state privacy.
- Migrate Bees to `put` with `straw-hive` and `painted-hive`, keeping `swarm` as the transferred item. Replace its 16 placement references with `inside` and `notInside`. Preserve both successful routes, mistaken placement, removal and recovery. Distinguish a recipient from a general container. Update the starter and other active adventures. Keep the historical evidence intact.

## B. Readable comparisons

Replace `lt/lte/gt/gte/eq/ne` with `< / <= / > / >= / == / !=` in the domains where they are valid, including typed action parameters. Keep direct equality, symbolic bounds, membership and exact changes. Reject obsolete spellings, multiple operators and incompatible types with paths. Check below, at and above bounds, exact array comparisons and threshold jumps. Verify all current games.

## C. Mechanics without dialogue

Allow a version 1 `--case` entry with `steps` and `expect`. Steps are explicit tool arguments such as `{"verb":"put","targetId":"straw-hive","item":"swarm"}`. Allow optional player `text` and require authentic wording for literal inputs. Keep existing recorded replies and controls. Reject mixed steps/replies, malformed fields and silently skipped steps. An explicit `expect.stop` may acknowledge an early stop. Keep schema and engine checks, time, retry and undo identical to a single command. Use one `play` loop, never one order per step. Never parse English or invoke a provider. State and outcome assertions work without authored narration. Keep shortcut and adapter coverage separate.

Replay the two Mouse Matinee routes with compact cases and compare turn state and outcomes against the original recordings. Test counted versus repeated actions, a blocked step, a premature success attempt, missing literal evidence, movement followed by a new target, recovery and extra actions after a stop. Retain full recorded exchanges for dialogue and protocol testing.

## Independent review clarifications

Count blocked but public targets as candidates. For shared verbs omit remote variants and never use a verb-only remote shortcut. Recheck the exact public pair even if the old target and another use of that verb remain visible. A stale or invalid pair spends no step. A real refusal spends one. Clarification spends none. Inferring which rule might apply never substitutes for explicit consent where a penalty, movement or transfer requires it. Pending alternatives must identify their target unambiguously and cannot rebind on later turns. Test two variants with different parameter bounds, reversed order and concealed options.

Only authored interactions count when qualifying a reference. Check that a generated chest opening cannot trigger a gate ending or a hint. Verify format 21 retry and restore rejection. Test compact case completion outside the play loop, including shortcut interception and malformed later steps.

## D. Verification

Run targeted tests, all built-in playthroughs, the three Bees recordings, both Mouse Matinee paths, provider substitutes, reference reports, author examples, `npm run check`, `npm run docs:build` and `npm test`. Independently review the implementation, guides and evidence. Document changes to player wording, decisions and remaining limits in results. Keep calibration of live storytelling, unrelated audit findings and Adaptive for later.
