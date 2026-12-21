# Step 3A results

**Playable locally at `d199700`.** Both Classic stories offer graduated help and a journal. A story can also choose a built-in visual theme. The short cave is still a prototype. Ordered actions, the full expedition and deeper recovery remain in [Step 3](../../../GAME_REQUIREMENTS.md#step-3-the-hollow-that-answers).

## What changed

- The story chooses the topic and three levels of advice using existing facts. The engine remembers the exact help and discoveries separately. After three relevant failures it can offer help. The player must specifically accept a pending solution. Asking does not solve the puzzle.
- Journal, hints, inventory, goals and exits work without the model. The live interpreter can recognize an indirect hint request. Quoted speech stays speech. A review caught an overbroad exception for “tell me” that could turn quoted words into a hint.
- Added after the plan for player feedback, the optional theme follows a story from the shelf into play. A lamp and lake accompany the cave. A mountain poster and a ticket accompany the tram. Swapping covers preserves a save, the rules and the prompt. Missing themes use the default. The client supplies all art and styles.

## Evidence

Type checks, production packaging and 96 automated tests passed. Coverage includes both winning paths, wrong and unclear rhythms, multiple applicable topics, stale confirmations, retries, undo, prior choices and disclosure boundaries. Independent review exercised a 175-entry journal sequence during a pending choice. It preserved the choice and made no model calls. Browser checks covered help, keyboard input, inventory, undo, resume and return to the shelf. Both themes were inspected at 1280 × 760 and 360 × 740. No physical phone or screen reader test.

Two synthetic runs of [the hint check](../../../scripts/classic/check-hints.mjs) passed. Each used four story positions with 24 inputs, eight Gemini interpretations and 16 local controls. The last sample used 19,947 input and 499 output tokens including reasoning. The median interpretation took 4.66 seconds. The [rhythm check](../../../scripts/classic/check-rhythm.mjs) passed 18 of 18 after adding hint support. These checks measure interpretation and game state, not prose quality. Aggregate account usage rose by about $0.10 during the evaluation interval. That is not an itemized bill for these calls.

A baseline for the next step exposed a separate problem. After taking the token and walking east, “put it in the slot” failed even with the correct verb. Travel cleared the reference. Step 3B needs to handle an unambiguous carried item without guessing between several items.
