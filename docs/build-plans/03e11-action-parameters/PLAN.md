# 3E.11 · Action parameters

[Requirements](../../../GAME_REQUIREMENTS.md#3e11-action-parameters) · [Decision 026](../../decisions/026-action-parameters.md). Obtain independent review before coding. Format 14 is a clean break. No old argument aliases or save upgrades. Preserve the public web protocol, current Classic games and turn budget. Defer encounter and objective changes. No hosted changes or paid runs.

## 1. One vocabulary

An interaction may declare 1–8 named inputs in `parameters`. Use property-style identifiers. Reserve `parameters` as an object ID. Keep verb, targetId, item, method, destination and description in their current roles. Keep built-in operations closed. No arbitrary maps or expressions. A declaration may include a short public description. It explains which information the model should extract. A declaration must require a value or provide a valid default. Use required:true with optional private missing text, or default with no required or missing. Unknown fields are errors.

- string, up to 80 characters. Optional public enum of 1–16 unique strings. For free-text puzzle answers require source:"player" to copy an exact span from this input. No defaults or enum for a literal answer. Preserve suppliedAnswer checks before using normalizeAnswer. Use match:"exact" by default for these strings, or "concept" for article and whitespace normalization. Other strings and enums compare literally.
- integer, nonnegative safe, optional inclusive min and max. Boolean uses type "boolean".
- array of 1–32 ordered string choices with items:{type:"string",enum:[...]}. Preserve order and repeated values.
- A single counted increment (no amount) supplies the standard count declaration automatically, integer min 1 default 1. No overriding it. Keep performedCount and safe observedCount. Fixed adjustments accept no implicit count.

Example declarations for a clock and a separate keypad

```json
{"parameters":{"hour":{"type":"integer","min":0,"max":23,"required":true,"inputGuidance":"Hour in 24-hour time."},"minute":{"type":"integer","min":0,"max":59,"default":0}}}
```

```json
{"parameters":{"answer":{"type":"string","source":"player","required":true,"inputGuidance":"Copy the player's code, including leading zeros.","missing":"Which code?"}},"blockers":[{"if":{"parameters.answer":{"notIn":["0015"]}},"text":"Four windows blink."}]}
```

## 2. Checked parameters beside checked state

Use `parameters.name` only within the declaring interaction’s blockers and conditional onSuccess. Allow typed equality, in/notIn lists, ordered array equality or ne and existing numeric comparisons against literals. Reject other scopes and undeclared or incompatible names. Conditions on parameters cannot be exercised to probe secrets at briefing time. Check only independent state blockers for availability. Skip parameter-dependent blockers entirely when no input exists. Keep wrong guesses distinct from missing data, lack of reach and malformed calls. Wrong guesses on cost:1 spend a step without needing a fake failure event. Use a structured failure marker for attempts. Do not compare authored prose.

Use set with either value or valueFrom:"parameters.hour" on the target, alone or in effects. Restrict sources to the same type, with the declared parameter range inside the property bounds. Validate before committing any writes. Preserve duplicate checks, no-ops, first use, transitions, time, reactions and final results. Check target and reach before disclosing a missing answer. Do not put literal answers in pending choices. Clear inputs between calls. Preserve replay of non-secret options. No general access to parameters in persisted facts, model telemetry, other actions, global rules or public API.

## 3. Tool boundary

Following author feedback, put public inputGuidance in the tool schema description. Local storyActions entries list parameterNames, without repeating the descriptions. The current tool schema exposes a nested parameters object with the union of visible inputs and public types, ranges, items and choices. Different verbs may use the same name. Represent conflicts safely or reject incompatible declarations with an author path. Require model arguments per selected verb in the engine. Keep secret answers and failure text out of model context until appropriate. Retain ID and reach protections. Both providers, corrections, retry, duplicate detection, shortcuts, author tests and the reference report use this contract. No special answer, beats or count fields on the wire. Parameters on a wrong verb or with invalid types must not change state.

## 4. Evidence

Capture the original replay results and compare after migrating the eight games, starter, test fixtures, scripts, case files and docs. Preserve the two rings, bee knocks, leading zeros, concept answers, hints and exact cave rhythm. Rehearse a clock, string force, Boolean setting, two-effect password, mixed blockers, malformed definitions and calls, private solution checks, pending choices, stale or duplicate calls, undo and public descriptions on both provider paths. Run npm run check, npm run docs:build and npm test, including offline winning paths. Review independently before integrating. Record results, differences, remaining risks and implementation commit in RESULTS.md.

## Independent review before coding

Adopt both review blockers. A Boolean valueFrom on a container’s open property reserves both opening and closing so generated verbs cannot bypass its password. Clarify an ambiguous offered item without saving a literal answer. Cover generated and proposed choices. Never let hidden IDs leak through parameter errors.

Use one optional nested schema on both providers. Require compatible types for shared names and merge public ranges or choices. Keep descriptions and defaults per verb. Do not treat a nested field named verb or targetId as routing information. Permit zero. Preserve item plus parameters. Compare parameter maps independent of key order but respect list order and repetition. Check both request budgets. Preserve ordinary non-puzzle hint attempts. Match puzzle failure by the parameter blocker, not its wording. No implicit parameters beyond the built-in repetition input.

For the adventure migrations use `parameters.answer` with source player and notIn for codes, and `parameters.beats` with an ordered array and ne for rhythm. Use the existing wrong and unclear messages as blocker text and missing respectively. Type tags are string, integer, boolean and array. Default matching of player strings is exact after evidence verification. Test mixed blockers and the two bypass cases in addition to the original checks.
