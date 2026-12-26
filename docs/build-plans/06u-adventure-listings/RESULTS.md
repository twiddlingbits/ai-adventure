# 06U · Adventure files and menu checks

The independent design review preceded implementation. [Decision 063](../../decisions/063-game-identity.md) records the choice. Commits `60093a4`, `b930b16` and `d15e1e2` separate identity from listings, return each shelf from its own handler and document migration. Both installed starters work without listings. All six local catalog entries use the same listing shape. Classic rules and content versions were preserved.

Both regression commands passed 1,064 cases with the migrated sibling, including the revised front matter errors and shared difficulty documentation. A subsequent layout check brought the engine suite to 1,065. An isolated catalog check using the candidate package passed eight checks, including six games and 22 Classic cases. The installed package check ran both starters.

The private menu originally inherited the one-game preview width and hid its shelf headings. Those styles now require the standalone header. The shared grid displayed one, two and three cards in each row at 390, 800 and 1280 pixel viewport widths. The separate website owns its Classic card treatment.

The public card derives its `sound` flag from the available media. Illustrated & Sound and Text & Sound need no new listing fields. The website passed 39 checks against its published dependencies.

## Before a release

Keep the hosted site on published npm dependencies. On upgrade, update the catalog validator and lock, preserve reviewed game IDs, check save compatibility, package authorized media privately, and update the website's file allowlist. Pass Classic listings keyed by ID, drop the cross-engine cover map, and verify both interactive shelves against their static cards. Check the sitemap and analytics before deploying. The private combined preview does not update any pin.
