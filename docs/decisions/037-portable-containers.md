# 037 · Portable containers

[Step 3E.21](../build-plans/03e21-portable-containers/PLAN.md) supersedes the fixed-only restriction of [010](010-visible-and-reachable.md), [022](022-containers-and-effects.md) and [034](034-object-transfers.md).

The Bees adventure checked that the player held a basket but placed the swarm in direct inventory. Examining the basket missed the bees and dropping it left the swarm in bare hands. More descriptive narration cannot fix that state.

## Decision

Use the existing `portable` flag on a container. Store each item once using `inside`. Carrying the parent moves its contents with it. Keep `carrying`, ordinary inventory effects and inference about what the player has in hand direct. The inventory display and the Game Master's briefing show visible contents under their parent. Never identify hidden items, even when the parent is held. The rules for light, reach and stored-item timing still apply.

A conventional container uses `properties.open`. Set `container.access` to `"always"` for a lidless container open to both deposit and retrieval. Existing one-way deposits remain distinct. Keep acceptance and capacity independent. Forbid nesting and self-placement, including through parameters. A lost or spent parent takes its contents out of reach with it. They keep their position inside it. Rewind restores the entire arrangement.

Use `take.into` on an object whose pickup requires a particular carried container. It applies to pickup, including an equivalent put into its carrier. Check the ordinary blockers, destination, capacity and access in one step. A generated put may transfer a visible, accessible item directly from a carried container. Do not broaden all inventory effects. Preserve existing explicit sources and the special authority of authored recoveries from deposit-only containers.

## Verification

Exercise a lidless basket, a lidded portable box, both hive routes, lost contents, rejected transfers, privacy, recovery and independent action order. Keep the same tool vocabulary and [lifecycle](../architecture/execution-lifecycle.md).
