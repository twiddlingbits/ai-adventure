# Can an author make a different game from the guide?

**Yes, for a short Classic puzzle.** The author completed a new game without changing the engine or asking how to use the format. We have yet to measure the cost or quality advantage over a coding agent building the same game from scratch.

## Independent authoring trial

A fresh session received only a copy of the five author pages, their starter and examples, and the documented offline command as a black box. Its [One Night at the Cat Cinema](../../../adventures/classic/test/cat-cinema/adventure.json) uses two rooms, a poster, a keypad and a projector. The screening time is a clue. A correct guess also works without examining the poster. The player still has to start the film.

- The first draft loaded. A deliberate misspelling produced a useful field error. The author changed one wrong-code response, from a beep to four blinking windows marked SHOWTIME. Both [routes](../../../adventures/classic/test/cat-cinema/tests/commands.json) still won. Undo cleared the journal or relocked the projector as appropriate.
- The author estimated about a minute for the exercise. That is a single self-report. There was no matched from-scratch trial. A different session won blind in eight commands, including an unsuccessful attempt to pet a cat. Both live routes won with Terra.
- The guide now shows the complete keypad interaction and explains the difference between an observation and a change that counts toward progress. An automated test compares the example with the actual game. The game stays outside the website and deployment package.

## Audit of the earlier games

| Adventure | Decision and evidence |
| --- | --- |
| The Customs Shed | Give the narrator a public name, Kit. Retain the existing save version because the change affects voice alone. Compare named and unnamed dialogue and a four-action win. |
| The Toll Bridge | Record the boulder as lost in the river instead of inside the troll. Four checks now refer to that single consequence. Bump content version to 2. Direct and explicit pickup routes won. If another action can lose the boulder later, separate the crossing condition before adding it. |
| The Last Tram | Keep the fare stored out of reach and the bell counter. Both routes won. Preserve the real Gemini walkthrough and label its provider. |
| The Hollow That Answers | Keep the warning policy, deliberate finish and optional prize. Both expeditions won. Balance still needs a human judgment. |
| The Kite Line | Keep it as a minimal unnamed starter. The live compound trip and offline return routes passed. |

## What the two format reviewers found

The generality reviewer tried citrus substitutions in a pie contest, a quiz and an orbital salvage mission. The mechanics reviewer tried alternative tolls, locked routes, concealed objects and an exchange. These were local experiments. No new game type or tool was necessary to test them.

One concrete defect was safe to fix immediately. An optional recorder could start on a bay floor but moving it into a locker in the same bay failed validation. The validator now follows one existing fixed container. A follow-up review caught the impossible prize behind permanently sealed glass. Tests cover concealment, different rooms, inaccessible contents and both scores.

## Recommended order for the next design discussion

1. **Try one reusable condition for alternative solutions.** In two independent examples, accepting either food meant repeating checks across refusals, scenery, the objective and the exit. Let the author define “toll paid” once from the items the dog holds. Compare with a simpler list of accepted items. Add a third food and count edits. Check neither, either, both, repeat payment and undo.
2. **Distinguish a visible obstacle from a hidden route.** Keep an undiscovered tunnel absent. Keep a visible barred gate on the map and give a factual reason crossing fails. Test both sides, relocking, a revealed wall lever and undo. Keep shared door state in one place.
3. **Try one action with two guaranteed consequences.** Trading a badge for a key should transfer both or neither. A correct answer could record a clue or finish the game directly. First try reusing the existing answer check on those outcomes. Require replay and undo tests before adding a more general mechanism.

Defer a scripting language, arbitrary property maps and extra Game Master tools. Starting possessions, visit conditions and a two-sided fixture are useful candidates when a real adventure needs them. The next major phase is Adaptive play. None of these proposals was added to the file format by this review.
