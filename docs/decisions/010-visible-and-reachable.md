# 010 · Separate placement, visibility and reach

[037](037-portable-containers.md) supersedes the fixed-only restriction.

[022](022-containers-and-effects.md) updates container actions and distinguishes spending a fare from storing an item in format 9.

Accepted for Classic play. [016](016-named-properties.md) replaces the switch with a named property. Extends [the adventure boundary](005-adventure-boundary.md) and [callable turns](007-callable-tools.md).

## Why

A player who guesses “ruby” should learn nothing from a closed wooden chest. Glass lets the player examine the same ruby before opening the lid. Simply making every stored item accessible could also let a player take back a spent fare. Describing the ruby twice, once in room prose and once in the object list, lets those descriptions drift apart.

## Decision

An object starts in one room or inside one fixed container. Keep placement authoritative. Derive what the player can see and what they can reach from that placement, the lid, the container policy and the light. Preserve the existing behavior of ordinary transfers. Reuse the checked pickup rules for accessible items, including any authored restriction. Reject nested placement and transfers whose shared public choices would expose concealed items.

Refresh public facts and allowed arguments after each ruling. A newly visible object can become a target inside the same turn. Seeing an item through glass, remembering it or mentioning its name confers no permission to take it. A record of a recent drop includes the public item and location at that step. It cannot establish the item's current location.

Use the existing switch for a lid. A first-use warning belongs to the successful switch interaction that triggers it. Save the fact that it fired with the switch change and honor the author's interruption policy before the next action. This also covers a machine that warns only on its first activation. The [authoring comparison](../build-plans/03e-engine-and-adventure-format/AUTHORING.md) found no need for an arbitrary property writer to express these examples.

## Consequences and checks

The tool surface stays small. Each action uses the same resolver, stopping rules, fallback facts and undo boundary. The offline interpreter may need separate commands when a target appears mid-turn. A general effect list would require conflict, ordering and rollback semantics. Reconsider it when several real stories need otherwise unrelated changes in one action.

Compare empty and occupied opaque chests through [engine projections](../../tests/classic/engine/containers.test.ts) and [the actual model request](../../tests/classic/callable-tools.test.mjs). Exercise glass, darkness, locked lids, duplicate attempts, a warning and a saved choice. Replay earlier adventures to guard the distinction between a reachable object and a completed payment.
