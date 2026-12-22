# 049 · Moving characters and automatic transfers

[Decision 051](051-classic-step-resolution.md) supersedes the dedicated patrol and contact rules. Checked automatic transfers remain in use.

The [3E.23 comparison](../build-plans/03e23-classic-rules/RESULTS.md) showed the limit of a fixed encounter. A dwarf should be able to follow a player who turns back. The pirate should take several treasures and leave the same objects where the player can recover them.

## Decision

Use the [approved sequence](../architecture/execution-lifecycle.md) and the existing object placements, conditions, dice and endings.

1. Allow checked item transfers at world step end and at contact. The hook makes a transfer automatic. Evaluate eligibility and all placements before committing effects, including draws. A failed group leaves independent events alone. Derive the direct inventory count from the resulting placements.
2. Give a group an optional route through the world. Use a finite itinerary with staggered starts or a table of possible neighboring rooms. The adventure author controls which verbs advance it. Keep the previous room, delay, pursuit and progress private. Use the actual placement for sight and targeting.
3. After travel and entry, advance the groups together. Check contact once per advancing group. A new arrival can give a warning while a character who was already there can attack. One matching rule can transfer an item, assign a roll to each stationary member, speak or send the group away.

## Trade-offs

An author with one guard at a fixed doorway can still use a route blocker. A timed flag and different room descriptions can suggest a patrol. The author would also have to coordinate which character can be targeted, which retreat it can block and how it follows. An entry rule alone misses a thief who arrives while the player waits. A stolen flag alone leaves the item in the inventory, while a voluntary handover requires a player action.

The additional code buys consistent placement, fair timing and repeatable consequences. It also adds validation and explicit route maps. For the larger Cave game, the guards and the pirate have different legal passages. A room's exit list alone cannot supply either map. Keep game-specific rules such as the protected pyramid, odds of a hit and the treasure cache in the adventure.

## Checks

Run the [transfer tests](../../tests/classic/automatic-transfers.test.mjs), [movement tests](../../tests/classic/roaming.test.mjs), [format tests](../../tests/classic/roaming-validation.test.mjs) and [Cave comparisons](../build-plans/03e24-roaming/RESULTS.md). A refused action can still advance a patrol. A shortcut cannot skip a consequential pickup. A group that fails to move an item cannot announce success or advance the random sequence.
