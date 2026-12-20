# 025 · Automatic property changes

[031](031-execution-lifecycle.md) supersedes the timing and event names for format 19.

Accepted for 3E.10. Extends [024](024-integer-properties.md) and [023](023-conditional-results.md). Format 13 replaces the supply fields and refill effect. Earlier builds remain in Git.

## Why

A fuel gauge, a fuse and a rising water level all need a number that can change as the world advances. A separate map of device charges duplicated integer state. Device rules also gave the engine special knowledge of switches and spent flasks.

An action's `onSuccess` cannot cover a failed attempt that costs time. It also ties a consequence to one cause. When walking uses the last oil, the lamp owns that consequence. Keep `onSuccess` descriptive, including for a successful action with no time cost. Explicit effects already let that action set a switch. Let an object react to a change caused by any step.

## Contract

Use one property map. The author can opt a bounded integer into a visible gauge. A counted increment uses the checked repetition count. A fixed adjustment never accepts a quantity from the model. A capped gain can restore less than the stated amount. A full meter cannot spend the last flask. Qualify the integer path for a shared effect and use ordinary blockers to require access. Preserve concealment.

Object-level `onStep` rules schedule local, bounded arithmetic once per costly step using a common starting snapshot. Apply it to post-action values. Object-level `onChange` rules compare the resulting Boolean or integer with the value before this step. An exact new value can produce a public message or set a local Boolean once, even after a free action. No callbacks from callbacks, arbitrary scripts or general event queue. Decide endings and describe the final state only after these reactions. Replaying a receipt does not run the step again.

A plain equality always tests state. Use `becomes` for a change to an exact Boolean or integer value. Within one `onChange` rule combine one or more local transitions with ordinary conditions. Every rule sees the same snapshot after costs and before reactions. For instance, the timer can reach zero during disarming, so test whether the bomb is still armed. In `onSuccess`, a transition on a property the action writes compares the original and settled values. Keep `crosses` for a number that can skip past a threshold.

## Check

Replay the cave and test three other uses. Verify interruption, recoil from failed attempts, stored and remote objects, ordering, simultaneous expiry, repeated receipts and undo. Reject invalid declarations and conflicting automatic writes with author paths. The [plan](../build-plans/03e10-automatic-properties/PLAN.md) defines the limits.
