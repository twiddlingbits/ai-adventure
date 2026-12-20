# 021 · Write the obstacle directly

[022](022-containers-and-effects.md) updates container actions and distinguishes spending a fare from storing an item in format 9.

Accepted for Step 3E.6. Format 8 supersedes the refusal syntax in [012](012-route-conditions.md), the reach names in [017](017-condition-syntax.md) and the version in [019](019-endings.md). Keep [single conditions and lists](018-single-condition.md).

## Why

A description appeared when its condition passed, while a refusal appeared when its condition failed. Reading a rule about an unpaid fare meant reversing its meaning. A separate field for remote attempts hid the first reason an action could fail.

## Decision

Interactions and routes have an optional ordered `blockers` list. Objects put the same list under `take.blockers`. Each entry pairs a nonempty `if` with public `text`. The first match stops the attempt. A local interaction can also supply a `failureEvent`. A list within one `if` means all its tests must hold. When converting an old prerequisite that required two things, write two separate blockers, one for each missing thing.

The engine always enforces reach. `reachable` and `notReachable` query the same rule as actual handling, including light, touch and container access. Neither can determine light itself. An interaction may publish its verb and a refusal away from the target by putting a sole `notReachable` check for that target first. One-element lists count too. Reject a misplaced remote rule or one with a failure event. This explicit opt-in keeps the engine from evaluating local blockers or publishing private details at a distance. Concealed contents remain concealed. A check on another object, such as a stove needed for a smoker, is a local puzzle condition.

Placement is independent. In the Tram, `{"stored":"insert"}` checks whether the box currently holds any item accepted by the insert rule. It can block paying twice. Its inverse blocks ringing before payment. Neither test moves the token or creates a paid flag.

## Verification

Replay successful and refused actions, compare facts and tool availability, and test malformed drafts and hidden contents. Confirm a sealed glass case can reveal an item the player cannot take. Reject older versions and start new runs.
