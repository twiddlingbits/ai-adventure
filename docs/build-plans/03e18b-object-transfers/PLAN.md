# 3E.18b · Object references and transfers

[Requirements](../../../GAME_REQUIREMENTS.md#3e18b-object-references-and-transfers) · [Decision 034](../../decisions/034-object-transfers.md) · [Lifecycle](../../architecture/execution-lifecycle.md)

Start at `fc978ae`. Independently review this plan before implementation. Migrate all active definitions, guides and examples in one cut to format 23. Preserve history and keep Classic independent of providers. No live spend, deployment, object spawning, nested containers or timing changes.

## A. Object inputs

- Replace top-level tool and internal proposal `item` with `parameters.item`. Reject old shapes. For “give a pear to the ferryman” use `{"verb":"pay","targetId":"ferryman","parameters":{"item":"pear"}}`. A single object is conventionally `item`. Test two different names on one action. Preserve built-in drop and its method/destination.
- Author `{"type":"object","required":true,"gmInputGuidance":"What is offered?"}`. The tool schema uses strings with current public object IDs. Validate exact per-target types and current public scope on both adapters, direct resolution, choices, correction, movement and replay. Never publish hidden IDs, correct solutions or private eligibility. Keep parameter names and values separate from verb/target. Choices show public names.
- Optional private `inferFromInventory` lists candidate portable IDs for an omitted argument only. One carried match fills it, two or three ask for a selection, none produce the ordinary missing-item refusal. Never replace an explicit wrong item. Ordinary missing required inputs clarify. Use standard parameter comparisons in blockers to reject wrong objects and ordinary `notCarrying` checks for specific possession. Keep private eligibility out of the model. Require explicit target and item for direct handling of a loose object. Preserve evidence, stale scope and the existing no-cost correction rules.

## B. Fixed containers

- Normal lids, visibility and access remain. Add positive integer `capacity`, distinct portable `accepts` IDs, and `access:"depositOnly"` for a lidless recipient with no default open, close, look inside or extraction. Omission of accepts permits any eligible portable object. A generated put takes the item by object parameter. Check capacity from positions, including initial contents, on every path. No nesting. Reject impossible initial states, unknown IDs and duplicate deposits. Use optional `container.onSuccess` for a distinct deposit observation, with a generic fallback. Do not expose private constraints.
- Bees uses `"container":{"access":"depositOnly","capacity":1,"accepts":["swarm"],"onSuccess":"The bees settle."}`. Delete both put rules. Keep the painted hive's `empty-box` blockers for location of the swarm and possession of the basket. An authored move from the matching hive can recover the swarm. Ordinary take must never bypass this puzzle.

## C. One object movement effect

- Replace fixture `move`, `store`, `remove` and `consume` with `{"type":"moveObject","objectId":"parameters.item","to":"consumed"}` or a fixed object ID. Use `to` equal to `{"location":"dock"}`, `{"inside":"chest"}`, `"inventory"`, `"lost"` or `"consumed"`. Only the author chooses destinations. Allow the effect alone or in an atomic list. Preserve existing fixed scenery moves. No additional player movement or new time phase.
- Portable source defaults to inventory. `from:"reachable"` also allows direct handling if the ordinary pickup checks pass, otherwise require a separate take when pickup would need its own step. `from:{"inside":"painted-hive"}` checks actual placement and access. Support explicit location sources for authored transfers. Respect object and container type, reach, visibility, lid, capacity and acceptance. No resurrection, hidden ID disclosures, remote theft or duplicated object. Preserve ordinary action checks on costly failures. A rejected transfer changes no intended effect. Reject duplicate moves statically or at runtime if two references resolve to the same ID. Preserve the approved lifecycle and tests on grouped effects.
- Remove `stored` and `notStored`, action-specific missing/rejected and landing branches. Keep `{"item":"swarm","inside":"straw-hive"}` as a condition on a fixed object. Keep ordinary parameter missing prompts. Prefer facts, first-match blockers and `onSuccess`. Preserve conditions, hints, evidence, references, unsupported-action behavior and copy-free recovery.

## D. Migrations and evidence

- Toll Bridge uses consumed meat plus `dog.fed`, and a reachable boulder moved to lost with pickup restrictions intact. Night Ferry consumes the chosen snack and sets `ferryman.paid`. Tram consumes the token and sets `box.paid`. The cave moves its fixture. Migrate Bees as above. Update all ten games, starter, fixtures, recordings, both adapters, references, tools, author docs and examples. Compare old and new routes and explicitly record changed internal state. Keep archived evidence untouched.
- Test unfiltered storage, constrained/full containers, wrong and absent objects, recovery from the wrong hive, ambiguous payment, hidden IDs, parameter-driven destinations rejected, ordinary and direct pickup, groups and undo. Replay compact and recorded cases, old saves rejected, updated Game Master schema and confirmation. Run `npm run check`, `npm run docs:build`, `npm test`. Independently review integrated changes. Document evidence and deviations in RESULTS with commit. Track creation separately as an idea. Classic acceptance remains the owner's decision.

## Review decisions

- A generated put must not bypass a lock. Suppress it for any authored move into that container, including a differently named verb or grouped effect. The new Bees put remains generated. Explicit deposit-only recovery uses a fixed object ID from the exact reachable target. Do not expose the swarm as a public parameter while inside. Test the missing basket and subsequent retrieval.
- Validate all sources against the original state and capacities against the resulting positions. Test a two-object swap in both orders, two deposits into one free slot and duplicate subjects through different parameters. Keep a no-op fixture relocation harmless in an otherwise effective group.
- Preserve the remote movement of fixed cave scenery. For the synthetic battery insertion test use a fixed socket. Keep separate portable light tests. Recheck the paid ferry blocker before the missing-item fallback. Verify no substitution of a pear for an explicitly requested bun.
- The owner approved the lifecycle wording distinguishing moveObject, movePlayer and the move verb. No timing semantics changed.
