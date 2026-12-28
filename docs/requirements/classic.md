# Classic

**Players solve the author’s puzzles in their own words.** The pleasure comes from finding a clue, testing an idea and seeing the world respond consistently. The Game Master understands English, plays the characters and tells the story. The adventure defines what can work. The engine checks each attempt and remembers its consequences.

A general rule can admit an idea the author never anticipated. If a heavy blow can open a chest, a sword pommel might do it. If the chest requires a key, the narrator cannot let a convincing argument open it. Either way, the lid can suffer lasting damage only if the adventure provides for it. Explain a failed attempt in the story’s voice. Acknowledge limits honestly. Never invent an obstacle to defend a puzzle.

Classic is playable locally with **format 27**. See the [product overview](../../GAME_REQUIREMENTS.md), [author guide](../../authoring/classic/README.md), [file reference](../../authoring/classic/FORMAT.md) and [acceptance results](../build-plans/03e22-classic-acceptance/RESULTS.md). The examples below reveal solutions.

## Commands and time

Let an adventure start with equipment in hand and refuse an ordinary drop under authored conditions. A world rule may distinguish the object and result of a resolved action, including a blocked attempt. A game can preserve the engine's wording for resolved actions. A game that counts a deliberate inventory command as an observation must keep checking the inventory panel and internal model reads free. Preserve existing behavior when these settings are absent.

Accept short commands, ordinary sentences, synonyms, minor typos, pronouns and quoted speech. Follow the player’s meaning, including the method, target, destination and order. Use recent conversation to resolve a reference. After a mention of the quay, “Which way?” asks for directions. “Then go there” authorizes travel.

In live play, give the Game Master the whole instruction. It can answer directly, read public facts with `inspect`, try one step with `attempt_action` or use `game_control` for hints, clarification or cancellation. Handle exact controls, unambiguous bare directions and numbered choices locally. Use the same rulings for shortcuts, live calls and offline rehearsals. Only the live Game Master interprets free-form English. See [how a move works](../../authoring/classic/ENGINE.md).

| Player’s words | Expected response |
| --- | --- |
| “Could I pay here?” | Answer from available evidence. Leave the fare alone. A quotation, hypothetical or false claim of payment also changes nothing. |
| “Hold the page to the lamp and inspect the holes.” | One inspection by lamplight. Check the light. “Then go east” adds a separate action. |
| “Slide the bolt and go south.” | Open the gate, then use the newly visible route. Reversing the order stops at the failed crossing. Sliding the bolt alone leaves the player in place. |
| “Open the chest and take the ruby.” | Open first. Take the requested ruby if available. Ask which one if two different rubies appear. Leave other contents alone. |
| “Throw the bolder at the troll.” | Understand the typo if only one boulder fits. Take it if needed and then try the throw. Stop if lifting fails. Leave it in hand if only the throw fails. Never drink a strength potion on the player’s behalf. |
| “Ring twice.” | One counted action where supported. “Ring and ring” asks for two separate strikes. Report the repetitions just performed separately from accumulated progress. |

**Keep choices with the player.** A supported use of one clearly identified, reachable item includes an ordinary pickup if required, with all its costs and risks. Respect “without picking it up.” An authorized direct transfer checks access and leaves the item in place if it fails. Never substitute a different item or go hunting for missing prerequisites.

Ask before choosing between materially different items, targets, quantities or outcomes. Offer distinct public choices by name or number. Accept a short answer, cancellation or a replacement command. Recheck the selected option before acting. If a request mixes a game control with an action, ask the player to separate them.

**Resolve one step at a time.** Follow the [execution lifecycle](../architecture/execution-lifecycle.md) for all ordering and timing. Looking, examining, waiting and valid blocked attempts each spend a step. Questions, internal reads, controls, clarification, malformed calls and retries spend none. An automatic effect adds no step. “Look, take the rock, go west” can burn three units of oil. A stream that gains a fish at turn end gains just one.

A refusal, clarification, interruption, loss of sight, ending or execution limit stops later actions. Finish the current step, preserve earlier results and explain where play stopped. Never queue the rest. After a command with steps, end the turn once and prepare the next one unless play has ended.

Deliver interrupting warnings verbatim even if narration fails. An advisory can be paraphrased and allows play to continue. With five units of oil on the ledge, “Take the flask and head east” leaves three on arrival. If the author makes four an interrupting warning, the player stays on the ledge with the flask and four units.

### What the Game Master knows

Use the author’s voice and optional narrator name. A brief factual reply can be enough. Distinguish the narrator from the player and speaking characters. Remember who was addressed, respect what they know and answer follow-ups in character. In [The Night Ferry](../../examples/classic/night-ferry/adventure.json), the ferryman can answer “Would you like a pear?” Only a successful payment releases the chain. Either the pear or bun will do. If both are held and the player just says “Pay,” ask which.

Keep the original instruction, opening context, ordered calls and public results. Include up to three recent exchanges as space allows. Refresh the available actions and current briefing after each ruling. A remembered drop tells us where the kite was left. Only current facts establish where it is now. A partial inventory cannot establish that the bag is empty. Keep private rules, answers, thresholds and unseen targets out of ordinary briefings, tools and errors.

### Finishing or recovering a command

The [live turn budget](../decisions/011-provider-turns.md) allows six model requests in 25 seconds, reserving the last for narration. At most five tool calls fit. Reads, duplicates, retries and up to two [argument corrections](../decisions/014-tool-corrections.md) draw on that same allowance. Correct only a rejected call that did nothing. A blocked attempt has received a ruling and must never be retried automatically. Narration alone cannot request another action.

A failure before any ruling leaves the world unchanged. After a partial success or failed narration, deliver the confirmed facts once. Save the command, reply and state together. Replaying the same request on the same branch returns its saved result. Undo rewinds the last command that made meaningful progress, including interruptions, automatic consequences and a linked answer to a pending choice. A fruitless attempt with no change leaves the earlier undo available. Reject stale results after undo, restore or restart.

## Independent object state

Keep the adventure definition separate from each run’s changing facts. Give each fact one authoritative source. The panel, room description, inventory, Game Master and saved game must agree. Declare Boolean and integer properties on objects, locations or the player. Derive what follows from existing facts. A flashlight’s battery can be inside it while the switch is off. Unlocking a chest leaves it closed. Closing it again leaves it unlocked.

- **Visibility and reach.** A glass case can reveal a jewel without allowing pickup. Guessing a name reveals nothing behind an opaque lid. The player can see with a light source or with a personal ability such as night vision. A known exit can remain impassable in darkness. An author can allow a first step into darkness and make later travel risky. Only completed crossings count toward a travel counter. Keep unseen exits private. Keep a chained gangway visible. Explain the chain when the player tries to cross. The ferry’s service steps stay hidden until the chart is read.
- **Position and travel.** Allow one level of positions within a location, each sharing the surroundings and adding local opportunities. A seated traveler can see the waiting room and take the token. A blocked exit leaves the traveler seated. In midair the player can see gold below but cannot grab it. The failed attempt still spends the step and the player lands. Successful requested travel takes priority over automatic travel. Never chain automatic moves or infer a return route from a relocation.
- **Interactions.** Match verb and target together. Check typed inputs for that action, including additional objects. Only an authored effect can save an input as a lasting change. An entry in the available vocabulary never guarantees success. Apply the first matching blocker. Pulling the press with a crooked guide can spoil a sheet even when printing fails. Previewing the obstacle cannot.
- **Effects.** Validate related changes together and apply all or none. Spending a fare and recording payment belong to one ruling. Equivalent single effects under `effect` and `effects` must give the same ruling and stop. Select the successful observation from settled facts. A threshold crossing can bring a tram in once while later rings still sound.
- **Time.** Property timers run globally unless constrained. A distant leak can continue without announcing itself. In the cave, a lit lamp burns one unit of oil per step, including ignition, even on the ground. Switching it off costs no oil. Lighting it on the last unit extinguishes it in that step. Keep remote changes private unless an observable signal reports them.

### Where can an object go?

Track each object in one place. Derive contents from placement. A carried container keeps its contents through movement, drops and recovery. Show visible contents under their container. They remain distinct from items held directly. Keep containment one level deep. Portability, lid, capacity, acceptable items and retrieval are separate decisions. A deposit can be one-way. A required carrier can accept an item directly.

Honor the destination in “Throw the token into the ravine.” In the tram game the ravine is scenery, so the traveler keeps the token. Never turn the throw into a local drop. Another adventure may allow a landing on a reachable ledge or permanent loss while another route remains. Both loss and consumption send a portable item offstage. Track a lasting consequence separately. An explicitly issued replacement starts with fresh properties. If losing the only fare really ends the journey, define the defeat, explain it and offer undo or a named restore. Never leave an indispensable item quietly beyond recovery.

## Puzzles and hints

Give attention and experimentation a fair chance. A general search can show what stands out. Examining a particular object can earn evidence. “Look in the hives” requests both examinations. “Look in the hive” with two equally likely targets needs a choice.

Record each discovery once in the journal, independently of narration. Preserve the meaning, source and order of clues. Reproduce marked quotations exactly. A player can solve a puzzle without seeing the clue unless learning it is itself required.

The model identifies an attempted answer. The engine checks the player’s own words against private rules. A spelling puzzle can accept **WON** and reject **ONE**. A code can require **0015**. A riddle can accept “Is it a river?” and author-approved alternatives. Asking about the riddle or listing guesses must never solve it. Give useful feedback on mistakes without disclosing the answer.

Keep **HELP** distinct from puzzle help. Accept **HINT** or a natural request at any time during play. After three qualifying refusals of the same authored action, offer help when an outline is available. Start with a nudge, build on previous advice and ask when the subject is unclear. Only **HINT SOLUTION** during an active offer confirms the immediate answer. **HINT CANCEL** or continuing play dismisses the offer.

Only the [isolated hint request](../decisions/035-contextual-hints.md) receives private solution outlines for visible unfinished objectives. It has no action tools. Keep only delivered advice in ordinary history and the journal. Hints spend no time, grant no discoveries and never perform the solution. Failure leaves hint progress unchanged.

## Objectives and endings

Show one stable main purpose and up to eight optional goals. An optional goal may always appear, remain visible once discovered or appear only while relevant. Derive completion from current facts. Keep the panel, **GOALS**, **JOURNAL** and briefing consistent. Never infer a new quest from a passing remark.

Endings decide victory, defeat or a voluntary quit. Select the first matching ending after consequences settle. A state condition can hold even after a blocked attempt. An `after` condition requires the named interaction to have succeeded in this step. Capture has its own defeat. Put a special victory before the general one. Stop play and show the decisive act, its consequence and any score even on narration failure.

**Let the player ask how they are doing.** A story can report an integer property as a running score with optional ranks, or award fixed points at victory. A score inquiry costs no step and works in darkness without equipment. A low score does not imply defeat. Quitting need not imply victory.

**Give the author a natural home for shared rules.** A spoken spell can be an ordinary action without a target. Shared deadlines, flags and timers belong to the world. Authors can make a deadline take precedence over successful travel while preserving the standard escape rule everywhere else. Allow bounded integer and percentage draws in assignments. Keep them private, stable across reads and recoverable on undo. See [3E.23](../build-plans/03e23-classic-rules/PLAN.md).

**Let the world act between moves.** An authored event can move an item or a whole selection, with a single consistent result for the player and the Game Master. Authors can use ordinary world rules to make a character meet the player, follow them, block a retreat or leave. Distinguish a warning on arrival from an attack by a character already there. Check the actual room after travel, waiting or a blocked attempt. Hide unseen movement. Preserve the same outcome through retries and undo. See [3E.26](../build-plans/03e26-resolved/PLAN.md).

## Adventures that test the rules

### The Hollow That Answers

The [Classic expedition](https://github.com/twiddlingbits/ai-adventure-catalog/blob/main/classic/the-hollow-that-answers/adventure.json) should take about 10–15 minutes on a first visit. Make the cost of one more treasure a real decision. Announce the silver cricket bonus in the premise and warn about fuel before the detour.

1. Start at the survey hut with a lamp available, its built-in striker visible and 20 units of oil. Show the fuel gauge. Warn at four and one without interrupting. Allow repeated refills at the hut and a single flask worth up to six units on Drip ledge. In darkness allow recovery by touch or a return along a traveled path. Never reveal an unseen exit.
2. Reach the roost from the ledge. A rustle interrupts the order. Waiting quietly gives cover for the next non-wait step. A look spends it. A whistle, shout or pebble aimed down the south tunnel can draw the stonewings to the fossil pool. Let players hear the stronger echo there before a hint. A shout from the ledge dies at the bend. Follow the flock’s actual position.
3. An exposed crossing alerts the flock. A second while alert can be fatal. Show the way back and let **RETREAT** try it under ordinary travel rules. A rattling cricket can prevent cover and retreat. Let the player muffle it with the notebook cover or put it down. Allow successive undos through capture, escalation and the first warning.
4. At the vault, accept two short beats followed by one long beat in a single performance, tapped, sung or shouted. The backlit notebook and ledge echo independently reveal it. A wrong rhythm leaves the puzzle solvable. Persuasion cannot open the vault. Success frees the glowing sunstone and returns the flock to the roost.
5. Return through the roost or release the shaft to open both ends between vault and hut. The sunstone can light the way. Visiting the pool reveals the optional cricket goal. Carrying it home completes that goal and dropping it reopens it. Resupply or set out again until ready. Signing the register with the sunstone ends play for 10 points, or 15 with both treasures.

### The Last Tram

In this [private test game](../../authoring/classic/TRAM.md), take the token from beneath the bench, go east, inspect the box, pay, ring twice and board. Try to pay in the waiting room, ring before payment and board early. None can advance the puzzle. Drop and recover the same token. Check that the original hiding place stays empty.

Show the tiny lettering on arrival. Examining the box reveals **“One fare. Two rings.”** Before payment the bell clicks. The first paid ring sounds and the tram stays still. If the lettering is unread, examining the bell then draws attention to it once. Preserve the ring through travel. A lost reply and retry must never count as a second ring. An intentional second ring brings the tram. Further rings leave its doors open. Only boarding wins.

Restart and check that the initial state returns. Then change the clue and count to three in test data without changing code.

### Telling the Bees

In [Telling the Bees](../../examples/classic/telling-the-bees/adventure.json), find the gap under the hedge. Calm the swarm with smoke or lemon balm. Return through the gate with the swarm in the basket and transfer it directly to the straw hive. Recover a mistaken deposit in the painted hive with the basket. Resume after two knocks with the door key and make the third. Once the bees are listening, “Talk to them” can convey the news of Tam’s death. A greeting or a different message cannot. The ending should make clear what the player told them and that they stayed.

## Classic acceptance

Keep [four kinds of evidence](../decisions/038-classic-acceptance.md) separate.

1. **Rules and recovery.** Replay every built-in game offline after engine changes. Exercise wins, failed and interrupted orders, equivalent action forms, hidden information, malformed provider replies, retries, undo and restore. Compare the ruling, briefing, displayed facts and saved state. Test browser recovery on desktop and phone.
2. **Live understanding and writing.** Use approved synthetic cases with the intended model. Compare paraphrases, typos, questions, false claims and unexpected methods from matching states. Review actual replies for continuity, voice, spoilers and false progress. Report failures even after recovery, alongside speed, calls and cost. Compare changes to instructions on matched cases. A scripted replay cannot establish how a model understood a sentence.
3. **Independent creation.** A fresh creator using the guide and local tools must be able to build, test and revise a supported game without engine changes. Keep the accepted format stable during a review. Check the guides against implementation in both directions.
4. **Human play.** Observe newcomers trying [Paper Moon](../../examples/classic/paper-moon/adventure.json), the cave, Bees and the ferry without a walkthrough. Ask where a change was unclear, whether clues and risks felt fair, how recovery worked and whether they would play again.

Investigate and resolve broken winning paths, unauthorized changes, leaked facts and unrecoverable saves before acceptance. The [recorded results](../build-plans/03e22-classic-acceptance/RESULTS.md) leave human acceptance and the decision to begin the larger Step 4 rescue to the project owner.
