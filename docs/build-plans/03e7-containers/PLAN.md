# 3E.7 · Containers and atomic effects

**Goal.** Simplify a chest and a fare without giving the Game Master a state writer. Follow [requirements](../../../GAME_REQUIREMENTS.md#3e7-containers-and-atomic-effects) and [decision 022](../../decisions/022-containers-and-effects.md). Review this plan independently before implementation.

## Containers

Use `"container":{}` with `"properties":{"open":false}` on a fixed object. Keep optional `reveal` and `access` policies, both defaulting to `"open"`. Items use `inside` once. Keep the existing condition and position representation. No duplicate contents array, nested storage, portable containers or new lock system.

Project ordinary open, close and put actions for accessible container fixtures. Use existing examine and take for inspection and retrieval. Use the same checked action channel in play, rehearsal, clarification and provider requests. Prefer short IDs when unambiguous. Disambiguate multiple containers and authored names without exposing hidden contents. Authors use explicit interaction IDs for action-based endings. For automatic opening they can check the lid property.

An authored set of the same lid in the same direction replaces that default, including when blocked. An authored store to that container replaces generic deposit. Never generate actions for sealed displays. Allow generic deposit only for an explicitly named held portable item and the correct open target. Disallow nested transfers, hidden or absent items and wrong destinations. An implicit pickup is still a separate checked take. Refresh visible facts after every success. A closed opaque container must not leak contents through prompts, tool arguments or speculative calls.

## One action, several changes

The current single `effect` remains available. An alternative `effects` list holds one or more simple writes. Support `{"type":"set","property":"paid","value":true}` and at most one `{"type":"consume","item":"token"}`. Put a single `success` observation beside the list. Allow optional `missing` and `rejected` there for the item. Validate nonempty lists, target declarations, distinct writes, portable items, text and unknown fields. Reject mixing forms. Defer other kinds of effects in groups.

Use the existing item argument only for a group that spends an item. Honor an omitted item when the sole specified item is held. Validate wrong offers, remote reach, authored blockers and possession before applying changes. No consumption of a concealed item or direct writes from the model. Apply one state transition with one result. Repeated property-only assignments that change nothing do not complete an action. A consumed position is distinct from loss and remains recoverable via undo. Verify one cost, one warning cycle, final-state endings, no partial commit and retry.

## Migration and acceptance

1. Move the eight adventures and starter to format 9 in a clean cut. Convert the Shed to automatic actions and Tram to payment plus spend. Preserve physical transfers in the Ferry and Bees. Preserve the bottle that remains after drinking in Toll Bridge. Reject older drafts and begin fresh saves.
2. Update the reference report, validation errors, author guide, principles, format reference, worked Tram and provider fixtures. Exercise the new verbs against recorded transport and verify author examples. No release or paid traffic.
3. Compare 82 baseline turns from the starter, Tram, Bees and Last Proof. Document intentional differences. Exercise two containers, explicit overrides, glass, darkness, placement, undo, duplicate payment, malformed groups and victory after a successful action. Run the complete built-in offline suite, type checks and HTML guide build.
4. Obtain independent implementation review. Resolve findings and record evidence and implementation commit in the results.

## Independent plan review

Apply these checks before integration.

- Include automatic deposits in placement and retrieval validation and in the restriction on multi-item stores with concealable items. Exclude portable storage recipients from automatic deposit and consumption so their contents cannot be nested or stranded.
- Grouped writes must honor empty supplies, protected single-use refill state and replacement of built-in lid actions.
- Reject unmatched offers before inferring a held token. Exercise a credit card through recorded provider calls, and verify restore and retry for deposits, lid changes and payment.
