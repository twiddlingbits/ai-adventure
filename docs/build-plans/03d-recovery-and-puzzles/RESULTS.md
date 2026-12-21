# Step 3D · Recovery and puzzles

[Plan](PLAN.md) · [Callable play results](../03c1-callable-tools/RESULTS.md) · [Author examples](../../../authoring/classic/FORMAT.md)

Implemented locally in `529a82f` and `00b0d79`. No deployment or public catalog changes.

## Recovery

Each guest has up to five named saves per story version, a separate safe point and up to 20 command boundaries for undo. A bookmark preserves the current state, player, visible transcript, hints, discoveries and any pending choice. Restoring starts a new branch. The special case of a question midway through a command keeps the original command's undo point. A revision change prevents a stale tab from replacing the restored state. Names stay out of model requests.

The Engine and Experience sessions delivered the puzzle and recovery controls in separate worktrees. Independent review caught a lost checkpoint on undo, a pending question whose undo could split a command, and a confirmation that needed a better return target. Cancel now returns focus to the selected save. The ending still offers two primary choices.

## Word puzzles and item destinations

Classic uses one checked answer argument for a switch. The engine verifies that the submitted answer occurs in the player's command. Exact answers preserve spelling and leading zeros while ignoring case. Concepts accept only explicitly listed alternatives after normalization. No semantic grader or special tool per riddle is needed. The model still decides whether the player is offering an answer. A matching span alone cannot prove intent.

A transfer can land in a named room or permanently remove an item. Only an explicit defeat rule ends the game. It runs after the action's costs. An incomplete tool request cannot silently pick both the item and its destination. The private tram variants demonstrate a reachable ledge, an alternate footpath and loss of the only fare. The ordinary tram still refuses an unsupported throw. These variants and the word puzzles are fixtures for developers and authors. They do not add stories to the menu.

## Evidence

- Type checks, build and all 195 automated tests passed. Offline order, expedition, supply and discovery checks found no failing cases. The author guide builds five pages. Its [seven-move live tram example](../../../authoring/classic/TRAM.md) replays the actual tool arguments and replies offline, including the zero-request east move.
- Verified named saves and recovery across process restart in PGlite, a pending choice, retries, isolation, stale requests and recovery after loss. An additional disk run restored a bookmark after 82 inventory commands and a pickup, then checked 20 undos after 22 moves. Browser checks covered saving from the keyboard, restoring the earlier inventory, 390-pixel layout with a 32-character unbroken name, Escape and focus return.
- A reviewer reproduced incomplete transfer arguments, a defeat checked before fuel use and a whitespace-only answer. Regression cases cover those errors, empty quotes, natural throw phrasing and a visible objective for the alternate route. Two different hidden solutions produced identical opening requests.
- The expanded live suite passed 86 of 87 checks. A subsequent 17-trial serial check passed 14, including all three ravine outcomes and all three ambiguous food offers. The other three timed out before a ruling. A focused run of the affected word cases passed all four attempts. Repeats are separate observations. A passing rerun does not erase a timeout.
- The local Vertex allowance increased from $5 to $10 without resetting prior usage. The cumulative meter reached $6.515244, including reservations for missing receipts. It is not an invoice. No provider billing setting changed.

## Remaining risk and next step

Intermittent provider requests still reach the 25-second turn deadline without HTTP headers. Timing evidence alone cannot identify the cause. Retry one eligible initial failure within that deadline. Report confirmed actions if a later call fails. Synthetic batches now stop scheduling work after a double timeout. Check latency and failures again before any public play.

Next, test Adaptive play in a short rescue. Begin with one character who responds to different offers and remembers a promise. Keep consequences explicit and reuse existing operations before adding another tool.
