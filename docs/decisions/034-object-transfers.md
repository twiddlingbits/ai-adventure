# 034 · Object references and transfers

Accepted for [3E.18b](../build-plans/03e18b-object-transfers/PLAN.md). Updates [022](022-containers-and-effects.md), [026](026-action-parameters.md), [029](029-movement-and-consequences.md) and the transfer examples in [033](033-shared-verbs.md).

[037](037-portable-containers.md) supersedes the fixed-only restriction.

## Why

Five uses of `store` hid four different intentions. Two hives receive bees. A dog eats. A fare is paid. A rock disappears into a river. The earlier format made the rock a deposit with a special landing, and storing meat inside a dog doubled as evidence of feeding.

## Decision

Keep `targetId` for the thing acted on. Put additional objects under `parameters` using `type: "object"`. Call one such parameter `item` by convention. Distinguish roles such as `tool` and `surface` when there are several. The Game Master identifies visible objects. The author fixes allowed consequences. The engine validates identity, access, placement and blockers at each step.

A fixed container owns its capacity and acceptance rules. Omit `accepts` for any eligible portable object and omit `capacity` for no count limit. Depositing never implies permission to retrieve. Use a deposit-only hive with explicit recovery on the painted hive. Derive contents from positions. No second list of contents.

Use `moveObject` with a declared ID or a checked object parameter. A destination is fixed by the author. Movement between positions is immediate. `movePlayer` still settles after step end. Test placement directly, and set durable properties for progress. `lost` is outside play but still identifiable, including for defeat and recovery. `consumed` spends an object without marking it lost. Neither can return via a normal move. Undo restores prior state.

## Consequences

Format 23 is a hard cut. Remove special transfer verbs in effects and their error fields, old tool arguments and stored-by-verb tests. Preserve player actions, costs and recovery. Validate bad author references early, and check dynamic collisions and capacity before committing any group. No object cloning. A second copy needs a distinct identity and decisions about references, counts and save size. Use distinct predefined objects until a game demonstrates the need.
