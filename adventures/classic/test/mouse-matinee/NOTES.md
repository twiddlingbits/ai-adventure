# The Mouse Matinee

Before playing I expected a wrong rhythm to leave the curtain down. One correct rhythm in the loft should raise the stage curtain halfway during that same action. Coming down the ladder should finish the lift before I see the stage. Only walking out to the audience should win.

The first load and first five-turn replay passed. I could attach the raising rule to the stage and leave the drum responsible for its own switch. Checking the exact height while upstairs was useful because I supplied the narration myself.

Late change to try next: make the second part an echo in reverse. I expect the old solution to stop at a half-set pawl with the curtain still down. Repeating the first rhythm should leave that progress intact. The reverse should start the same lift. The reference search for drum.running found its declaration and three links. I also need to revisit the rim clue and the case.

Both versions loaded on the first try. The first replay after the edit stopped at turn two on a missing drum.running assertion, before testing the new behavior. After converting the checks, both cases passed on the first run. The old solution left the exit blocked and the pawl halfway in on return. A wrong echo preserved progress. The reverse won in seven turns. The trace showed the winch result upstairs and the raised curtain on return.

I replaced a switch with a phrase count, changed the clue, feedback and lift condition, and kept the routes and ending. That took 16 added story lines and 18 added lines in the winning case, plus a new blocked case. Each drum attempt repeated the rhythm in words and structured beats and needed its own reply. I would add an offline case shorthand that accepts an action and arguments, then checks state without requiring invented dialogue.

Run either case from the checkout root with Node 24.

    node scripts/classic/try-adventure.mjs adventures/classic/test/mouse-matinee/adventure.json --case adventures/classic/test/mouse-matinee/tests/win.case.json
    node scripts/classic/try-adventure.mjs adventures/classic/test/mouse-matinee/adventure.json --case adventures/classic/test/mouse-matinee/tests/old-route.case.json

These are scripted mechanics checks. Live interpretation and narration remain untested.
