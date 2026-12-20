# 020 · Describe a visible object where it is

Accepted as part of [format 7](019-endings.md). Extends [010](010-visible-and-reachable.md) and [018](018-single-condition.md).

A single initial sentence forced the engine to describe a dropped kite on the dunes as lying on a floor. Reusing the opening line after a drop could instead put a token back beneath a bench. Authors know the surroundings. The engine knows the placement.

Replace `initialDescription` with an ordered list of `descriptions`. Use the existing detail shape and ordinary conditions. Choose the first matching line only after checking light, presence and placement. A final unconditional line covers all remaining cases. Without a matching line, retain the normal portable-object notice and let the location introduce fixed scenery. Never append an unmatched fixture's status solely because a list exists.

Use `unmoved` and `moved` for portable objects that start loose. The initial position already records whether the original placement survives. Examining does not count as moving. Dropping in the same location counts. Undo restores the prior position. No new saved field, model tool, special location name or separate prose for the model. Both format changes ship together in the pre-release format 7 cutover.
