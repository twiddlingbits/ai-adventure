# 023 · Conditional action results

[025](025-automatic-properties.md) extends these rules with bounded arithmetic and a separate reaction phase.

Accepted for Step 3E.8. [Decision 024](024-integer-properties.md) replaces the counter syntax and transition test in format 11. Format 10 supersedes the success wording in [022](022-containers-and-effects.md). Its atomicity and storage rules stand.

## Why

The bell has two different jobs. It increments a counter, then reports what the player hears or sees. For the second and third rings, the tram is at the platform in both cases. Only the second ring brings it in. A room description can check `{"bell-rings.complete":true}` on every visit, but that check alone cannot describe the arrival.

## Decision

Separate a successful change from its public observation. Every authored single or grouped state change uses one sibling `onSuccess`. Give it a string for a fixed observation or an ordered list of `if` and `text` entries ending in an unconditional `text`. Select the first match once, after this action's changes and costs, before appending any ending. Require a final default so a valid move always has an observation. Give the model only the selected observation. It may paraphrase it. No branch writes state or instructs the engine to run another action.

Use ordinary conditions over the resulting state. Only in the results of an `advance` can `justCompleted` compare that counter before and after the current action. It fires once when crossing the limit, even if the player rings three times in a single request. Keep the limit and unselected branches private. Report how many repetitions actually succeeded. Repetition stays legal unless a blocker prevents it. A one-shot press can block when its counter is complete.

```json
{
  "effect": {"type": "advance", "counter": "bell-rings"},
  "onSuccess": [
    {"if": {"bell-rings.partial": true}, "text": "The bell rings. The tram hasn't moved."},
    {"if": {"justCompleted": "bell-rings"}, "text": "The tram glides up to the platform and opens its doors."},
    {"text": "The tram stays at the platform. Its doors stay open."}
  ]
}
```

Blocked attempts, requests for clarification and unchanged properties never earn success text. Discoveries retain their own evidence and journal semantics. A terminal action with only an ending needs no additional result. Generated actions continue through the same rule checks. Keep exact inscriptions, warnings and endings separate.

## Read-only counter properties

Use the same dotted spelling for state comparisons on objects and counters. A counter and an object cannot share an ID. Resolve the owner before interpreting the property name. An object's declared Boolean `complete` or `value` remains an ordinary object fact. A counter exposes exactly three computed reads. `value` tests an exact nonnegative safe integer, `partial` tests whether the count lies strictly between zero and the limit and `complete` tests whether it reached or passed the limit. A Boolean comparison with `false` replaces a negative predicate. Zero is neither partial nor complete.

Keep the count as the only saved quantity. Only `advance` changes it. Do not expose private thresholds or add counter setters. Unlike a lasting property, `justCompleted` needs two states, so it remains an action-local test. This replaces the four older counter condition names from [017](017-condition-syntax.md).

## Verification

Test a repeat, a jump across the limit, undo, a failed offer and a group whose result depends on its last change. Compare observable facts and recovery across all built-in games. Check that rejected calls reveal no unselected text or hidden thresholds. See the [plan](../build-plans/03e8-conditional-results/PLAN.md).
