# 3E.13 · Player properties and sublocations

[Requirements](../../../GAME_REQUIREMENTS.md#3e13-player-properties-and-sublocations) · [Decision 028](../../decisions/028-player-and-position.md). Review before coding. Format 16, fresh saves, no compatibility layer, deployment or paid calls.

## 1. A player can own facts

```json
"player": {
  "description": "A traveler on the way to the fair.",
  "properties": {"strength": 1},
  "status": [{"if":{"player.strength":{"gte":2}},"text":"You feel strong enough to lift a boulder."}]
}
```

All fields optional. Share object property declarations, bounds, comparisons, local onStep and onChange, public gauges and conditional status. The player is always present. Show description and matching public status in the scene and GM facts even in darkness. Never serialize private values, IDs or rules wholesale. Reserve player as an object ID. Keep it out of targeting, placement and containers. Permit player.nameOfProperty in set (including valueFrom), increment and decrement, alone or in an atomic group. Keep unqualified writes target-local and existing object write restrictions. Validate malformed drafts with field paths. Index player references in the author report.

Toll Bridge keeps potion.drunk to prevent a second dose. Its drink group also sets player.strength to 2. Lifting checks strength, independently of the bottle. Verify dropping the bottle, refusal, undo and retry.

## 2. A position shares its surroundings

```json
{"id":"bench-seat","name":"Wooden bench","parentLocation":"waiting-room",
 "description":"You're sitting on the wooden bench.",
 "routes":[{"id":"stand","to":"waiting-room","label":"Stand up","aliases":["stand","get up"]}]}
```

- Append the bench to The Last Tram. Keep the examinable bench object. Give the waiting room an ordinary route with id sit, label Sit on the bench, to bench-seat. Use move with targetId sit or stand. Remove seat, seatedOn, posture and built-in sit/stand everywhere. Update tool documentation, fixtures and evals. Other games take the format bump.
- Require an existing top-level parent. No self, cycles, grandchildren, child dark overrides or duplicate effective route IDs. Parent routes except entry to the current child remain available with their normal visibility, blockers and aliases. Add local routes. No automatic reverse paths. Movement uses existing costs and stop rules once. Preserve exact location, visits, drops and return memory. A failed exit leaves position unchanged.
- At the child, combine parent and child names, descriptions, details, guidance and exits without repeating shared objects. Keep child-only fixtures, hints and details out of the parent and siblings. Parent at tests, hints, light, step scopes and hazards apply throughout. Child at tests are exact. Shared darkness must not reveal secrets or create unearned shortcuts. Keep encounters on the parent map and prevent an internal move bypassing danger.
- Initial child objects are local. Loose floor items share reach across parent and children, including ordinary pickups and drops. Identify the exact placement in public facts, retaining authored descriptions when appropriate. Never reveal a hidden route, object or container content by merging locations. Carrying and ordinary touch, light, container and blocker rules still apply.

## Independent review decisions

Use the location declaring each route to remember darkness and travel, so crossing from the bench teaches the return to the room. Do not carry child-only exit knowledge between siblings. Reject authored landing.location on a child. Unlike a drop, a remote landing could name a secret area the player has never seen. A player step cost also requires a separate pickup when an implicit transfer would skip it. Compare parent rooms for encounter arrival, danger and retreat. Require top-level encounter home and distraction. Player status uses the first matching entry like object status.

## 3. Prove generality

- Play the bench, pick up and drop a token, stand, recover it, try blocked and successful exits and win. Verify clarification, questions, interruption, undo, named restore and retry. Test two positions at opposite ends of a lair and a driver's seat offering a local control. Check disabled and hidden paths, a dark room, a private status, bounds, parameter writes and atomic group failures.
- Update the author guide, principles, reference, walkthrough, reports, local cases and developer notes. Compare the 50 offline checks against the prior version and replay all recorded cases through both adapters. Run TypeScript checks, the full suite and tzDocs. Obtain independent implementation review and record evidence.
- Defer generalized movement effects, NPCs, new encounters and Adaptive. The project owner decides when Classic is ready.
