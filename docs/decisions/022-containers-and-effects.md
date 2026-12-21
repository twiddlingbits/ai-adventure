# 022 · Containers and atomic effects

[037](037-portable-containers.md) supersedes the fixed-only restriction.

[Decision 034](034-object-transfers.md) supersedes earlier object transfer examples and object movement syntax in format 23.

[Decision 033](033-shared-verbs.md) replaces generated verb suffixes with ordinary verb and target pairs.

Accepted for Step 3E.7. [Decision 023](023-conditional-results.md) supersedes the success wording in format 10. Format 9 extends [010](010-visible-and-reachable.md) and [012](012-route-conditions.md). It supersedes the Tram example and version in [021](021-blockers.md). Its reach and blocker rules still apply.

## Decision

A chest keeps recoverable things. A paid fare is an accomplishment that can outlast the token. Model these separately. Keeping a second list on the chest would let the list disagree with the player's inventory. Instead declare each starting item once with `inside`, derive contents from positions and use one Boolean property `open` on a fixed container. An empty `container` record selects an opaque, openable chest. Keep glass and sealed policies. Support one level only.

Give the Game Master ordinary checked actions through the existing tool. Generate open, close and put actions for a usable container. Examine inspects its contents and take removes an accessible object. An authored lid change or deposit replaces the corresponding default for that target. This prevents a default action from slipping past a lock, deposit restriction or alarm. Keep generated verbs distinct across containers and authored interactions. Never publish or infer concealed item IDs.

An interaction can still use one `effect`. For several simple changes, use `effects` with one success observation. Start with target-local Boolean `set` and at most one `consume` spending one portable item. Allow the same one-to-three accepted alternatives as a physical transfer, with a choice when more than one is held. These operations have no intermediate observations or choices. Validate the whole group and all arguments before committing anything. Reject duplicate writes. Apply costs, warnings, encounter movement and [endings](019-endings.md) once. Undo restores the entire move.

Use `consume` for an item spent in play. `delete` suggests erasing its definition and history. `removeFromWorld` does not distinguish spending a token from losing it. Keep a consumed position for undo. It cannot satisfy `lost`, count as held, appear in scenery or be targeted a second time. Keep `remove` for retrieval, `store` and `stored` for real transfers, and `landing.lost` for actual loss.

## Examples and checks

In The Last Tram, one payment consumes the token and sets `box.paid`. The bell tests the paid property. The Night Ferry still accepts either physical offering. In The Customs Shed, opening reveals a jewel, taking it clears the chest and putting it back removes it from inventory. Compare both sides of a closed lid and a glass case. Verify atomic failure, ending order, recovery and author references across the full catalog.
