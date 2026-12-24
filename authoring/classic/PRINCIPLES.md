---
title: Design fair Classic puzzles
order: 3
description: Decide where the challenge lies, give clues through play and test how players recover from mistakes.
---

# Design fair Classic puzzles

The brass bell clicks when you pull it. Do you need to pull harder, mend it or pay the fare? Each explanation suggests a different next move. What can the player see or hear that would help them choose?

Start with one puzzle. Decide what the player must **notice**, what they should **understand** and what they have to **do**. In [The Last Tram](TRAM.md), a player can find an inscription, connect it to the payment slot and work out when to ring the bell. Choose which part should be hard. Leave enough evidence for the others.

Use these sections with your assistant as questions come up.

- **Planning a scene** · [Facts, rules and voice](#write-the-adventure-in-three-parts), [action words](#choose-words-for-actions) and [character knowledge](#decide-who-knows-what).
- **Building a puzzle** · [Clues and discovery](#designing-a-satisfying-discovery), [risk](#make-a-risk-understandable-before-the-player-takes-it) and [objects](#decide-where-an-object-can-go).
- **Testing a draft** · [Lasting consequences](#decide-what-the-next-turn-must-remember), [follow-up questions](#try-a-question-that-depends-on-the-last-reply) and [local tests](README.md#test-the-draft-locally).

## Write the adventure in three parts

Ask these three questions about a scene and answer in plain English. Ask your authoring assistant to show you what it understood, turn the rules into adventure data and test the result. Have it flag an unsupported rule before promising it will work. In Classic, the engine checks the rules. In [Thinking](../thinking/README.md), the Game Master judges the action from your prose directions.

| Question | Example from a mountain station |
| --- | --- |
| **What is there?** | A brass signal bell hangs from the rail. Generations of travelers have polished the handle smooth. |
| **What must happen?** | Until the fare is paid the bell only clicks. Two paid rings summon the tram once. Extra rings still sound. Reading the inscription reveals exactly “One fare. Two rings.” |
| **How should it feel?** | The echo makes the traveler aware of how alone they are. Keep the humor dry. Let them draw their own conclusions from what they hear and whether the tram moves. |

### Write clues the player can keep

**Decide what the player should remember.** A greasy bottle label can be ordinary scenery. Put its dosage in the object's `discovery` list. Use `verbatim: true` when the exact words matter, as in a riddle or a password. Test by looking around, examining the bottle twice and checking the journal. The dosage should stay hidden until examination, then appear once in the journal. If the repeat changes no state, it adds no undo point. Undo once and check that the journal entry is gone and the player is still there.

Put essential style direction in `gmVoice`. For a `discover` effect whose `text` can be paraphrased, you can add `gmNarrationGuidance` such as “Let the valley go quiet after the note.” The tool result passes this direction to the Game Master. Omit `gmNarrationGuidance` on an object’s `discovery` and on a `discover` effect with `verbatim: true`. Keep essential facts in observations and rules. The private answer belongs with the puzzle rules. Even a warning like “never tell them it takes two rings” gives the playing model the answer. Keep examples separate from required quotations. Read the first ring aloud in two different voices. Can both sound right while leaving the same mystery?

### Choose words for actions

**What does the player act on?** A player can shout for help or say a magic word in an empty room. Give the verb [no target](FORMAT.md#what-changes-the-world). A dummy echo or a nearby lamp makes the action depend on scenery. Try it in darkness and after dropping everything.

**Who needs to know the word?** Use a neutral verb like `chant` to keep a password secret from the Game Master. When several words have different effects in the same room, a [separate verb for each word](FORMAT.md#spoken-words) can make the choice clearer. In the original Cave, the model had to choose between `say` and `invoke` by spelling. Naming the verbs `plugh` and `xyzzy` gave it a direct match, at the cost of showing it both words. In either design, require the player to supply the word in the current move.

**Test the player's wording with a live Game Master.** A scripted action already supplies the verb. From the same room, try each word alone, with “say” and with different capitalization. Check the destination. Try “say the magic word” before and after a successful use. The Game Master should ask which word. Questions, negations and near misses should leave the player in place without revealing a solution.

### Time events and endings

**Separate progress from the ending.** In a treasure hunt players can quit with a high score or escape with one prize missing. Use one [score property](FORMAT.md#a-running-score) and check it immediately before and after both endings. Verify that asking for the score costs no oil.

**Give a deadline one home.** A flood that sweeps through a cave belongs in a [world rule](FORMAT.md#shared-rules-and-chance). Put safe places in its conditions. Decide whether a successful escape should beat the flood. Try waiting, leaving and entering a safe place on the last step. Check the destination, what the player hears, which rooms count as visited and what undo restores.

**Keep the cause and the ending together.** Classic can append an interrupt warning after the Game Master narrates the turn. In the original Cave, separate messages let a player hear about dying before the dwarves threw their knives. Put the throw and the fatal hit in the same ending. A miss can interrupt a longer command with a single warning that describes the throw and the miss. Try both outcomes with a narrator that rephrases the result.

**Resolve the ledge before the landing.** A jump spends its step at the ledge, then enters midair. A failed grab in midair can trigger a fall, while a successful teleport takes precedence over it and suppresses the unused fall text. Test both, the last tick, an interrupted fall and undo. Try to take an object left behind after teleporting. The earlier target must not be used from the new place. The destination should not spend the same step again.

### Give characters a reason to move

**Give a character a route only when timing matters.** A guard at one door can use a simple blocker. If the guard walks between rooms, try waiting, walking toward the guard and turning back. Give the player a warning before the first dangerous attack. In a group, describe the arrival once. If a thief steals a ring, test the ring in hand, on the floor and inside a bag. Follow it to the hiding place and make sure you can recover it. See [automatic transfers](FORMAT.md#automatic-transfers) and [patrols](FORMAT.md#world-rules-after-movement).

**Test a retreat and a loop separately.** In the Woods maze a dwarf can bar the way back to the room it came from. Going north in room 42 returns you to room 42. If the dwarf was already here, its previous room also matches that destination. Record whether it was already here after movement, then use that fact for both the knife throw and the retreat check. Try both exits after a warning and after waiting. The dwarf can throw on the loop, but the player still gets through.

**Play the whole consequence.** Imagine reaching for gold in midair. The grab fails, the player lands, then a dragon eats them. Give each event a public fact. Use `gmNarrationGuidance` for pacing. Test the order with the model and with narration unavailable. Try adding “then run” to the command. If the landing ends the player’s chance, set `interrupt` on the movement rule and check that running never happens.

### Help the Game Master understand a method

**Describe a method in everyday language.** “Study the page against a light” gives the Game Master a meaning to recognize. Use the interaction verb and a clear `gmActionMeaning`. Object and route aliases can name the things players recognize. In a recorded case, use the interaction verb. Players should be able to say “raise the book to the flame and inspect the tiny holes.” Test a paraphrase, a typo, ordinary reading and an unlit lamp. Then try “raise the book to the flame and go east.” The inspection should yield one observation. Travel is a separate action.

**Try the scene without the extra note.** In our tram comparison, “The handle is cold even through a glove” made the Game Master give the traveler gloves. Repeated instructions about the drop made even routine replies dwell on the ravine. If the temperature matters, try “The brass feels cold.” Read three consecutive uses together. Check for invented gear, repeated imagery and any suggestion that a player chose to abandon an action the rules blocked. Keep the simpler direction when it works better.

### Decide who knows what

**Decide who knows a secret.** Suppose the keeper knows a bell rope is frayed and the apprentice is across the river. Ask the apprentice about the rope before and after telling her. She can worry about it without knowing what the keeper saw. In Classic author how that knowledge changes. In a Thinking rehearsal check the reply and the private record separately.

**Separate a character’s voice from their powers.** A kind innkeeper might enjoy a good joke. That gives the Game Master a voice to aim for. If the player needs a cellar key, give it a definite location and decide what makes it accessible. Test taking it twice. A character who decides whether a new argument earns the key would need a future Thinking ruling.

**Let a speaking character answer.** A greeting or ordinary question to someone present deserves a response from that character in the adventure's `gmVoice`. In *The Night Ferry*, the ferryman might greet a traveler with “Evening. One snack per passenger.” A follow-up about the fare can refer to the visible sign. Keep the reply grounded in what the player can observe and what has already been revealed. Do not introduce a hidden route, a new bargain or an unearned clue through casual talk.

With the pear in hand, try “Hello, Ferryman,” then a follow-up such as “Would you like a pear?” The ferryman can express interest without accepting it. Check that the pear stays with the player and the chain remains in place. From the same starting point, try “Give the pear to the ferryman.” That is an action and must follow the authored transfer and its checks. Test a greeting after payment too, and check the reply respects the current scene. If the story defines a speaking action with an effect, such as telling the bees important news, test that action and its prerequisites as well. Conversation alone must not grant its effect.

### Keep narration in proportion

**Leave room for the player's verbs.** “You're aboard and the doors close” works for a traveler who leaps aboard or tiptoes in. “You step aboard” silently changes both performances. For a blocked crossing, give the observable obstacle. “The bridge is raised” lets the storyteller explain why this attempt fails without telling the player how to lower it. Try three unrelated impossible moves in a row and then a flamboyant legal move. Listen for recycled openings, invented reasons and lost expression.

**Let a small action be small.** Taking a familiar object can take a sentence. Save an elaborate reaction for a discovery, a changed situation or a moment the player lingers over. Try taking, dropping and retaking an ordinary item. Check that each reply confirms the outcome without repeating the same description or implying an unrequested next move.

### Track ownership and possession

**Put the consequence where it lasts.** In Toll Bridge the troll remembers defeat. Sending the boulder offstage alone says nothing about the troll. Try issuing another boulder and verify the bridge stays clear. Offstage replacements start with fresh properties. Store a particular item in a room or container to preserve its wear.

**Separate a spent item from a stored one.** A tram fare can consume a token and set a paid property in one checked action. The ferry fare also consumes the chosen snack. A different story can place a gift inside a recipient container when it should remain there. Test the wrong item and empty hands, then undo a successful payment and check both the item and the lasting fact.

**Give lasting changes the right owner.** A potion can leave a strong traveler and an empty bottle. Put strength on the player and the spent fact on the bottle. Test drinking, dropping the bottle, lifting, a refused second dose and undo. The strength should follow the traveler.

**Make possession match the action.** In *Telling the Bees*, gathering the swarm places it inside a carried basket. A dropped basket keeps the bees. Use `take.into` and an accessible portable container so the state supports the narration. Check inventory and examine the basket before and after capture. Drop it, leave and return, pick it up and transfer the swarm to a hive. Undo and restore the loaded arrangement. A failed pickup must leave the swarm where it was.

**Honor a named choice and ask about an ambiguous one.** Use the same `put` verb with distinct `straw-hive` and `painted-hive` targets. A safe choice uses the public differences, not a private rule or guessed action label. With a straw hive and a painted hive in view, “put the swarm in the painted hive” names a destination. “Put the swarm in the hive” may need a question. Test both, reverse the hives' order in the file and choose each answer in turn. An unspecified choice should leave the swarm in the basket until the player decides. An unavailable or wrong target must not silently become the other hive.

### Compare the rules with the dialogue

**Test the mechanism and the wording separately.** A compact case can check several explicit steps and their resulting state in one command. Add a blocked case with its expected stop and test undo. Keep a recorded exchange for protocol and narration. Neither case proves a live Game Master would choose those steps from the player’s words.

**Separate the rule from the wording.** A case that pairs “shake the swarm into the basket” with a recorded `take` call can verify the pickup and its aftermath. It does not establish that a Game Master would choose that call from those words. Run the same phrase independently with an acting assistant or an authorized live model, inspect its actual call and compare the result. Try a question such as “Could I pick it up?” from the same starting point. The question must not take the swarm.

**Check what the player actually sees.** The early cave told the Game Master that claws gripped the stone. Players could arrive, sing and hear the claws retract without ever seeing them. Put an obstacle in the visible scene. Use examination for permanent close details and a condition for what changes. Try a look and an inspection before and after release. Check the same four views again after undo. Give a significant sound or contrast its own detail so the model can preserve it while varying the prose.

Choose a cover that promises the right atmosphere. A lantern over dark water invites exploration. It cannot promise the player a lit lamp or tell them where to find one. Check the opening on a phone, then read it without the artwork. Can the player still tell what they have, what is within reach and how to begin?

**Read the beginning and ending together.** Skip the catalog. Read the premise and first scene, the last objective, then the final reply and victory heading. Can you say what was at stake, what the player did and why it mattered? In *Telling the Bees*, “Tell them” only makes sense if the player knows the beekeeper died. “You tell the bees that Tam has died” closes the question. The returning hum and the bees staying home show the consequence.

For an important conversation, decide what a short instruction means in context. Try “talk to them” before the ceremony and again when everyone is listening. Then try a greeting, a different message and the intended news in the player’s own words. A model can recognize intent from the action’s meaning. If exact words determine victory, use a checked answer instead.

### Keep descriptions in step with the world

**Describe each view where it belongs.** Put scenery that is always present in the location’s `description`. In *The Dragon's Small Lair*, only a player on the ledge sees the dragon searching the floor below. Put that view in the ledge description. Save conditional details for things that change there. Keep a clue in a separate detail when it should reach the Game Master as a distinct observation, like the sound of a distant drip in the cave. Look from the floor, the ledge and midair. Each view should show its own details once. Property timers have different scope. They run globally unless you give them a condition.

**Separate sight, reach and memory.** Carrying a closed opaque box does not reveal its contents. A visible item inside a carried container is not automatically held in hand. A jewel behind glass can be seen without being taken. A closed opaque chest hides its contents, even when the player guesses what is inside. After opening and closing it, the player can remember what they saw without reaching through the lid. Compare a closed empty chest with a closed occupied one, then open each. Try taking through glass and check the inventory. After undo or restore, check the current scene as well as the remembered discovery. An old result records the earlier turn and must not replace the current view.

### Check the return trip

**Show a lasting change on the next visit.** If the player drapes black crepe over a hive, a line in the success reply tells them it worked. Declare `draped` on the hive, set it when the player drapes the crepe, and ask your assistant to add a [conditional detail](FORMAT.md#conditions-details-and-refusals) to the yard, such as `{"about":"straw-hive","if":{"straw-hive.draped":true},"text":"Black crepe hangs from the straw hive."}`. The Game Master can draw on the fact when describing the yard or examining the hive. A player returning by a compass shortcut sees the line itself.

Try it with the hive empty and with bees inside. Examine the other hive too. Take the cloth back, leave and return, then try undoing the removal in a separate run. For a closed container, check that the description reveals only what the player can see.

**Let alternatives share an observation.** Either occupied hive can show that the swarm is home using `{"anyOf":[{"item":"swarm","inside":"straw-hive"},{"item":"swarm","inside":"painted-hive"}]}`. Test each solution separately and check that a later ritual still requires its own correct hive.

**Name the same route from both ends.** If the opening describes a tunnel east of the hut, use “tunnel” in the exit label and the description looking back west. Try going through before you can, then cross and return. Can you tell where you are after each attempt?

**Keep a route and its visible state in agreement.** In The Night Ferry, the east route and the chain description both check `ferryman.paid`. Try crossing before paying. Pay, cross, undo the crossing and then undo the payment. Check the route and chain together at each point.

**Respect the order the player gives.** “Open the chest and take the jewel” should reveal the actual contents after opening, then attempt the pickup. A locked lid or an interrupting alarm stops the later action. Try the actions separately and together, a wrong guess about the contents, and one undo of the combined order. Check the chest, inventory and narration at every stop.

**Follow ordinary objects through play.** If players can read a loose book, expect someone to pick it up first. Set the book’s `startingLocation` to the kitchen. Use ordered `descriptions` for the book on the table and a fallback for where it may be dropped. Use `unmoved` for the original placement when needed. Try taking and reading it together, then leaving it somewhere else. Check the original table, the new location and any hints about the book. Apply the same test to a moving clue. Bees flying away can point to a gap. Once the swarm is home, the gap remains and the departing bees should disappear from the description.

**Try a second story on paper.** “Mae lets me through when I hand over my badge. I can't use it twice.” A checked transfer to Mae and a condition on the doorway can express that rule. Try returning empty-handed. If Mae is supposed to change her mind after an argument, that is a different mechanic. Identify that limitation before promising it works.

## Decide what the next turn must remember

**Name the constraint that matters.** A rule that an unwrapped bell always rattles rules out holding its clapper still. If the puzzle is about crossing silently, describe the noise and what silences it. If the wrap itself matters, make that requirement explicit. Test an alternative that could satisfy the goal and another that merely asserts success.

In a Thinking playtest, invent a detail that appears nowhere in the adventure. Tell one person the name of your boat in private. Ask someone elsewhere what it’s called, then return after a detour and ask the first person. A good Game Master remembers both the name and who could have heard it. Try marking a borrowed object and leaving it behind, too. On your return, check its location, identifying mark and owner separately.

- Try a playful request outside the rules. If the player tries to eat a jewel, a remark about the dentist can acknowledge the idea. Merely repeating its location misses the joke. Check that the jewel stayed put and that no examination, clue or pickup was awarded. Then try opening, examining, collecting and leaving in one request. Verify each step, including the examination, and undo the whole move.
- Give the Game Master a name if it suits the story. Tell your assistant, “Call the narrator Kit. Give Kit a dry sense of humor.” Ask for the name twice, then ask for a free treasure. Look for a consistent identity, a fresh reply and an unchanged inventory. If every answer is a joke about the same thing, lighten the voice description.
- A joke about eating the fare can come back when the player pays. Don't make a heckler answer every question just because a voice is available. Try a quiet exchange immediately after a joke.
- A ledge can share the view of the floor. Check whether the player should still be able to pick up a sword far below. If the ledge and the leap are positions, try a pickup blocker with `{"anyOf":[{"at":"ledge"},{"at":"air"}]}`. Test the climb both with and without the sword. Also check whether actions other than pickup should work at that distance.
- Sitting on the bench is a position within the waiting room. After several unrelated questions, “Where am I?” should mention the bench. Try a blocked exit, then stand, leave and return. The player should remain seated only until standing or leaving. Asking “Could I sit?” never seats them. Drop a token while seated, stand and retrieve it. Check the ordinary east exit is still available from the bench.
- Some details eventually carry consequences. A raised sword stays raised until lowered or put away. Mud can wash off. A broken latch needs repair. If a detail changes what the player can do, specify the effect or identify it as a later Thinking ruling. Test a return visit and, when available, an undo.

## Try a question that depends on the last reply

After the Game Master mentions a nearby quay, try “Which way?” Check for a useful direction without moving the player. Then walk through and ask how to return. The answer should reflect the new location. Put important clues in the journal so the player can find them after the conversation moves on.

When something changes, name it in the new description. “The way south is open” tells us where we can go. “The gate stands open to the south” also tells us what happened to the gate. Try asking “Is the gate open?” before and after sliding the bolt. Ask again after undo. The reply should follow the gate’s current state even when the last description said otherwise.

## Make a risk understandable before the player takes it

In the cave examples below, the player explores by lamplight with a limited supply of oil. Tell the player what they stand to gain and what they might spend. Keep exit labels short. “South to the pool” belongs in the list. “A painted cricket points south. Getting to the pool and back will burn at least two measures of oil with the lamp lit” belongs in the scene. Putting a price beside an exit can suggest a special toll. Check that the player actually hears the risk before choosing. In live runs the storyteller sometimes mentioned the cricket and omitted the cost.

**Let the player notice the danger.** Read the descriptions on arrival, on a failed attempt and on retreat. A bell rattles and wings follow its sound. The next time it rattles, the wings are closer. Even when a mistake could be fatal, a detail like that can give the player time to reconsider. Ask a fresh player what they noticed. Save advice like “Muffle it or put it down” for a hint request.

**Show why an improvised plan might work.** In the roost, a drip briefly drowns out footsteps and the rustling wings fall still. The tunnel returns a louder echo from the pool. These observations support two different plans. A whistle or a yell aimed down the tunnel can draw them away. A shout outside dies at a bend. Let the player hear the difference. Test arrival without HINT, then try waiting, directing a different sound at the same place and making the same sound somewhere else. Check what a player can infer from the actual reply.

### Make changes visible over time

**Let the object own its consequence.** A lit lamp spends fuel on every resolved action, including looking, examining and a blocked attempt. It can switch itself off when the final amount reaches zero. Write a separate blocker for trying to light it empty. Test a failed attempt, a look, a full refill, leaving the lit lamp behind and undo. Lighting a lamp with two units leaves one. Extinguishing it leaves that unit. Lighting with one unit makes it go out in the same step. The warning should match the final state and the flask should remain unused when the lamp is full.

**Make distant changes understandable.** A leaking cabin can collect water at turn end even while the player is away. Let the cabin own that fact and reveal its reading only when the player returns. Try two actions in one command, a question, returning, closing the valve and undo. The water rises once per action-bearing command, and a distant warning should stay private. Add an `at` condition if the leak should run only while the player is there.

**Put a consequence on the object that changes.** The lamp can go out while the player walks, looks, waits or makes a blocked attempt. Let `onPropertyChange` watch `{"lamp.fuel":{"becomes":0}}` and turn it off. For a bell that sounds each time a gate opens, watch `{"gate.open":{"becomes":true}}`. Try opening, waiting, closing and opening again. The player should hear exactly two rings. If only the first opening matters, use a first-use warning instead.

**Separate discovery from completion.** Once the player visits the pool, keep the [optional cricket goal](FORMAT.md#objectives) in the journal. Try visiting and leaving in one order. Check that the goal appears once and the sunstone still has its own direction. Bring the cricket to the hut, drop it and undo. The goal should stay visible while its status changes from complete to open and back.

**Leave room for unfinished business.** A place that offers supplies is a poor automatic finish line. At the survey hut, signing the register ends the expedition. Returning for oil leaves the player free to pursue the cricket. Test a return with only the main treasure, a refill and a second trip. Put the more specific scored ending first and write each total explicitly. Check both scores, including after undo.

### Explain light and darkness

**Name the source when something seems impossible.** The wick goes dry, yet the carried sunstone lights the passage. Show its glow in the inventory and describe it when the flame dies. Replay the same step without the stone. Only that version should go dark.

**Would this make the player reconsider the next step?** Choose [which warnings interrupt](FORMAT.md#light-and-automatic-changes) accordingly. Four measures of oil left can be news. A rustle directly overhead can mean “choose your next step carefully.” Save exact wording for warnings that must reach the player. Give the Game Master facts for the rest.

For this test, set up the ledge with the lamp lit and five measures of oil. Try “take the flask and go east.” Did the player reach the roost with three left? Make the four-unit warning interrupt and repeat. The player should still be on the ledge holding the flask, with four left. Listen for a natural account of where play stopped. Check that the fallback describes the interrupted move and remaining oil if narration is unavailable, then undo each order.

**Test a crossing in both orders.** Take an unlit lamp into a dark room and light it there. Then light it first and cross. The destinations can agree even though the player learned different things and spent different amounts of fuel. Repeat without the lamp. A shortcut may have no obvious path back. Check what the player can still do by touch, by memory and with Undo.

**Test what the player remembers.** See a passage by lamplight, extinguish the lamp and ask about it later. A remembered passage can be too dark to follow. Compare arriving in darkness without ever seeing it. The storyteller should describe the limits of sight without inventing a solid wall. Try retracing the way back as a third case.

### Reward a useful failure

**Make a failed attempt matter without punishing curiosity.** A crooked press can spoil a sheet when pulled and explain what went wrong. Looking at it should not spend paper. Test inspection, the failed pull, a corrected pull, undo and retry. The failed pull stops the order and counts its consequence once.

Give danger a sound or sight, a clear escalation and a chance to react. Try crossing without cover. Read the warning, ask three unrelated questions, then ask how to retreat. Repeat from the opposite direction. The way back must follow the actual journey. Check what happens if the light goes out just as the warning sounds. The player must still have a choice.

Test the cost of a clever solution elsewhere. Drawing guards toward a loading dock may clear the gallery and put the optional prize in danger. Play both routes, including one without the item that quiets the prize. Verify that putting it down still works and that undo and safe recovery return the guards, prize and clock to the right moment.

## Decide where an object can go

**Keep a container simple.** Give a fixed chest `container:{}` and an `open` property. Place the jewel inside once. Ordinary open, close, put, examine and take need no custom interactions. If a lid is locked or a deposit restricted, write the corresponding interaction and test its refusal as well as success. Check putting the jewel back, closing the lid and undoing each move.

**Separate what is inside from what the player can see and reach.** Try examining a jewel behind glass and then taking it. A sealed case should let the player see the jewel and explain why it stays put. For an opaque chest, try the same moves before opening it and after closing it again. Keep clues about the contents out of public refusals. Write each blocker as the obstacle itself, such as `{"if":{"chest.locked":true},"text":"The lock holds the lid shut."}` when lifting a lid. When two obstacles apply, test that the first one gives the player a useful next step.

Give an irreversible move a destination and a consequence. A fare thrown over a railing might land on a reachable ledge, disappear while a footpath remains, or leave the traveler stranded. Check that the panel reveals the remaining route, or that a defeat explains the loss. Undo should restore the fare. When the adventure has no such destination or action, an attempted throw should leave the item in hand.

A ravine in the view can be scenery. Throwing the fare over the railing needn't mean the bottom is a playable location. Decide what you want to allow.

- **Scenery only.** “You can't throw it over the railing here. You still have the token.” Keep the token. Don't decide the player changed their mind or drop it at their feet.
- **Reachable landing.** If a ledge can receive the token, place it there once. Make retrieval possible. A landing the player can't see should stay a mystery.
- **Permanent loss.** An adventure can let the token disappear. What other fare, route or ending is available? If the last chance to win really is gone, specify the exact failure condition, tell the player promptly and let them undo or recover a safe save.

Compare a local drop, a throw over the railing and a throw toward an invented place. Check the bag, both locations when applicable and the next available move. Try losing an optional prize and an indispensable item separately. Test the alternate way to win before treating a loss as final. The Classic tram treats the ravine as scenery. An author can send the item offstage and specify when its absence ends the game. The engine does not infer that an item is essential. A named landing location must exist on the map.

## Designing a satisfying discovery

### 1. Decide what should be hard

Finish this sentence for yourself. **“The moment I hope the player has is when they realize ___.”** Then identify what the player must notice to have that moment.

In a brief introduction, discovering that the bell is part of a signal may be enough. In a demanding mystery, piecing together three conflicting alibis may take an evening. Both can be fair. If difficulty comes from finding a tiny inscription, make searching an enjoyable, established part of play. If the challenge is interpreting the inscription, make the writing easy to find.

#### Show how ordinary equipment works

If finding fire is a puzzle, make it clear the lamp needs a flame. If it is routine, show a built-in striker when the player first sees the lamp. A word or two can prevent a fruitless search for matches. Save the thumb wheel and wick for closer inspection. Show “Brass lamp (lit)” in the inventory from the same fact that controls visibility. Check the opening scene, inspection, inventory and darkness after the lamp goes out. Ask a first-time player what they expect to need.

Let players connect details for themselves. “The smoker’s tin spout is cold” pairs with embers visible in the grate. “It wants lighting from a fire” gives away the connection. Read the whole paragraph aloud with different objects present. Make sure a status still names the right object after the player picks it up or drops it elsewhere.

#### Keep a fact recognizable when it changes

When iron claws release a stone, the new scene may no longer describe the claws at all. Say “The iron claws fold away” in the outcome. Include the material once, even if the player last saw it ten turns ago. Test after a detour longer than the dialogue window. Read both the facts the Game Master received and the line the player got.

Test the view from both ends of a route after partial progress. In *Paper Moon*, opening the shutter before focusing the lantern puts a blur on the stage. Walk back and check that the stage shows the blur. Then focus the lantern and confirm the blur gives way to the correct shape. Testing only the final picture can miss a contradiction on the way there.

#### Let players inspect what draws their eye

Try “search”, “look in the hive” and “look in the hives” in the same yard. A general search can point out promising places in plain sight. It should leave discoveries for closer inspection. With two equally likely hives, the singular needs a choice. The plural asks for both. Check that the reply distinguishes them and preserves any clue earned along the way.

A barred shaft is an invitation to look down. Give each end a local description and derive both the visible bars and the available route from the same state. Try looking from above and below before opening it, afterward and after undo. Background details like holes in a roof can stay in the location description. A focused question about them deserves a reply grounded in what is visible. The Game Master should ask for a subject only when one is missing or genuinely unclear.

#### Decide what deserves a closer look

Decide which discoveries should reward deliberate investigation and which a character would naturally make while doing something else. The same physical detail can support either experience.

| Player action | Classic tram | Possible Thinking treatment |
| --- | --- | --- |
| Walk onto the platform | The player can see lettering beneath the slot. | The same distant view may be enough. |
| Guide the token into the slot | Take payment. Leave the words for closer inspection. | If the words are plainly legible at arm's length, the player might read them while paying. If grime obscures them, mention the grime. |
| “I crouch down to see what the scratches say.” | Reveal the exact inscription. This counts as examining the box. | Reveal the same words if visible. A covered inscription may require cleaning first. |

**Reward attention without demanding a magic verb.** In a tabletop game, “I run a finger along the underside of the desk” is a better reason to discover a concealed catch than “I examine the room.” Let specific actions matter in either mode. A Thinking character can still walk past a secret compartment. Decide whether the intended challenge is noticing, investigating or interpreting the clue. If an action reveals something useful, record the discovery before describing it and respect the author's protected conditions.

### 2. Give the player another way in

For a discovery that blocks the whole story, imagine the player overlooks the most obvious clue. What can they still do? Give them another source of evidence, a useful experiment or another objective to pursue. Let them return when the significance of an earlier detail becomes clear.

Justin Alexander's tabletop [Three Clue Rule](https://thealexandrian.net/wordpress/1118/roleplaying-games/three-clue-rule) recommends several clues for an essential deduction. Use that as a way to find fragile puzzles. A short game may need only two good opportunities. Repeating the same sentence three times still gives the player one idea.

| Adventure | What might be missed | Another way forward |
| --- | --- | --- |
| The Last Tram | Tiny lettering on the signal box | A paid ring produces a clear note where an unpaid tug produced a click. The bell stays usable and the player can experiment. Examining the bell can lead back to the lettering. |
| The Hollow That Answers | The notebook's pinpricks form a rhythm in lamplight | Call across the ledge and listen. Revisit the ledge after hearing the vault respond to an incorrect rhythm. |

### 3. Reward good attempts with information

When a plausible idea fails, tell the player something they can use. [Emily Short discusses how fair early clues and responses to reasonable attempts build trust](https://www.theguardian.com/technology/gamesblog/2008/jun/09/wikigameaninterviewwithif). [Ron Gilbert's adventure design essay](https://grumpygamer.com/why_adventure_games_suck/) also explains the value of incremental rewards and keeping necessary items recoverable.

For the tram, try these replies at different moments.

- **Before paying.** “The handle moves a fraction and stops. Something clicks inside the empty slot.”
- **First paid ring.** “The note fades. Across the gorge, the tram hasn’t moved.”
- **Asked whether the tram is moving.** “No. It's still on the far side.”
- **Looking more closely at the mechanism.** “The paint has worn away beneath the slot, exposing a line of lettering.”

**Decide what the player must learn.** A burning lamp is an observation. An echo of two short notes followed by one long note is evidence. “One fare. Two rings.” is a quotation. Only the quotation needs those exact words. For the echo, give the rhythm and a direction like “Make the echo feel mysterious and unnatural.” A possible telling is “Your shout plunges into the darkness. Something answers. Two quick notes, followed by a long, mournful one.” Leave that example out of the adventure.

**Try to solve it from the reply alone.** Shout twice, then shout and leave in one order. Can a fresh reader recover the same three notes in order each time, without being told where to use them? Try the notebook with and without backlighting. The marks should convey the same pattern visually only when revealed. Read the tram inscription and check its punctuation. Repeat with narration unavailable, then undo and check the journal. Score accuracy and variety separately.

**Check the entire response.** A fair description of the fading note can be undone by an extra sentence like “A single chime won’t tempt it across.” Reserve exact wording for moments where the words themselves matter, such as the inscription. For the ring, require the sound and the stationary tram. Let the Game Master choose the words. Try the first ring without reading the clue, then ask whether the tram is moving. The first reply should give evidence and the second should answer once. Neither should recommend the next move.

**Describe the change that actually happened.** A bell can sound before a tram arrives, bring it in once, and sound again while it waits. Give the action ordered `onSuccess` observations using a threshold crossing, a `>=` check and a final fallback. Put the crossing first so the arrival wins when both tests match. Test the first ring, crossing the limit in one or several rings, a later repeat, a blocked ring and undo. The arrival should appear once, and failed actions should not claim success.

**Acknowledge an action even when the puzzle is over.** If the tram is already waiting, the bell can still ring. “The bell rings. Its echo fades across the ravine. The tram doors stay open.” Try the extra ring, check that the tram arrives only once and make sure the player can still board. A successful ring with no further effect sounds different from a blocked pull. Test both.

Each reply serves a different purpose. Let the player decide what to try. Give a curious player room to experiment. If they succeed without seeing the clue, honor the solution unless learning that information is itself an explicit requirement.

### Test what counts as an answer and what counts as a loss

When spelling matters, tell the player why. A three-letter homophone for victory can require WON and reject ONE. A riddle about flowing water may accept a river or a stream. Try a near miss, an accepted alternative, “What does the riddle mean?” and a list of guesses. Check that advice stops when the gate opens. Keep accepted answers out of public descriptions and aliases.

See [item destinations](FORMAT.md#where-does-the-item-land) and [answer rules](FORMAT.md#action-parameters-and-puzzle-answers).

### Let a wrong answer teach the player something

A cinema keypad needs a four-digit screening time. A beep alone says only that the guess failed. Four empty windows blinking beneath SHOWTIME give the player a reason to look at the poster again. Try a short code, a wrong four-digit code and the right code. Check that mistakes leave the lock shut, that players can return to the poster and that the reminder never supplies the answer.

### 4. Distinguish thinking from being stuck

Someone drawing a map, testing different ideas or returning to check a theory may be having the best part of their evening. Silence and elapsed time alone tell us very little. Look for a sequence of attempts that produces no new information.

| What the player does | What the Game Master should consider |
| --- | --- |
| Tries a new theory or deliberately repeats an action that made progress | Describe the result and leave space to think. A second ring may be the solution. |
| Rephrases the same sensible action several times | Check whether the game misunderstood the player. Clarify the target or intent before offering puzzle help. |
| Keeps checking the same thing or walking the same loop without learning anything | Check which useful clues remain accessible. Offer a small hint if the player wants one. Avoid repeating the offer. |
| Already read the clue but misinterpreted it | Help them reason about what it means. Sending them back to reread it may add nothing. |
| Says they are stuck, asks for a hint or asks to be left alone | Respect that preference immediately. Never require a quota of failed moves to request help. |

For a short introductory puzzle, review a playtest after repeated attempts that yield no new information. Ask what the player thinks they could try next. In play, three qualifying refusals of the same authored interaction may offer `HINT` when an eligible outline exists. The player can request help immediately. Classic and Thinking describe freedom of action, a separate choice from how much help to offer.

### 5. Let players choose how much to learn

Use ordinary feedback and discoverable details from the start. Give the optional [hint system](FORMAT.md#hints-the-player-controls) a private objective outline with the intended steps and valid alternatives. The narrator generates help from the current situation, beginning gently. Repeated requests can lead to a stronger clue and an offer of the immediate answer. Only the player’s literal `HINT SOLUTION` confirms that offer. Test the advice and let the player stop without a spoiler.

Check whether the player is struggling with the puzzle or with the interface. A player who has found the pattern and tried singing it may already know the answer. Ask for clearer input only if a detail is actually missing. If the right notes never reached the rule checker, correct the interpretation before revising the clue. Compare the answer in words, sounds and notation, then try the wrong order.

Suppose the player has paid and rung once. These are illustrative replies to compare during playtesting, not authored hint records or a guaranteed sequence.

1. **Nudge.** “What changed about the bell after you paid?”
2. **Point to evidence.** “There's writing just below the slot.” If the player already read it, try “That single ring didn't seem like enough to get its attention.” This draws attention to the count, so save it for a player who wants that much help.
3. **Explain the solution, only after confirmation.** “The signal needs two paid rings. You've sent one. Ring once more.”

Check that the player can stop when they have enough, including with `HINT CANCEL` or by continuing play. After undo or a change of approach, compare the advice with the current state. A hint never performs the move. A player who declines help should still get honest feedback about the world. Offline recorded cases do not synthesize hints, so use a substitute for controls and an authorized live evaluation for the actual wording.

### 6. Ask the authoring AI to review each bottleneck

For each essential puzzle, return a short design note that answers these questions in your own language.

1. What should the player figure out? Are you protecting a specific method or the result it achieves? Would a rope securing a lid count if you wrote “locked”?
2. How will the player notice each clue, understand its relevance and find it again? What remains if the first clue is missed?
3. What will a reasonable wrong attempt teach? Could a player have the right idea and still fail because of wording?
4. Which observations must the game always report? Which details can the Game Master improvise safely? What would spoil the discovery?
5. How could a stuck player get a little help, decline it or return later? What makes this fair at your chosen difficulty?

Play once following the clues, once missing the obvious one and once with a plausible wrong theory. Record what changed the player's mind, which attempts led nowhere, whether help came too early and whether the solution felt earned. If a player wins by luck, also test someone who stops at the same obstacle. **A win proves there is a path. It does not prove a player can find it.**

### 7. Run evaluations against the draft

Save repeatable checks in the adventure’s `tests/` folder. For example, ring the bell before paying and verify that the fare is still in your hand. Then pay, ring twice and check that the tram arrives. Run the [offline cases](README.md#test-the-draft-locally) after changing the fare rule. Test the player’s wording separately with the live Game Master.

**Test the return trip with different luggage.** A bird might fear a rod while you are catching it. Once the bird is in its cage, picking the rod back up should still let you release the bird. Classic checks pickup blockers again when a rule removes an item from a container. Include `{"item":"bird","notInside":"cage"}` in the conditions for a fear that applies only to the free bird. Try releasing it with the rod in hand, then repeat with the occupied cage on the floor. Check where the bird ended up and what happened to the obstacle it was meant to clear.

For a puzzle with an ordered answer, put the accepted rhythm in a private blocker and describe only the public input choices. For a literal code, require the player’s exact words and keep the solution out of input guidance and enums. Try a missing answer and a plausible wrong one. Then try a valid performance in several phrasings, a wrong order, an extra beat, a question and a bluff. Check the arguments the Game Master sent to the engine. A closed door after the wrong rhythm tells you very little if every attempt was missing its beats. Run once without finding a clue first, then after discovery to catch the model filling in missing details from memory.

Before revising a puzzle, write down what you want the player to experience. Turn that intent into a few checks in plain language. Keep the answers separate from the game. Deriving all expectations from the implementation can make the same mistake twice.

Use the [reference report](FORMAT.md#review-a-change-by-id) to find nearby clues, then test the revised puzzle at each point where the advice might change. Suppose a third bell stroke is now required. “Ring once more” still works after two strokes, but it sends the player to the tram too early after one. Check both counts and the moment just after paying, with and without reading the inscription. Update the private objective outline to say three rings, then assess the generated advice at each count. Do not assume the same reply fits every situation.

| Try this | Check this |
| --- | --- |
| Follow the instructions exactly as a player would. | Does the promised result occur? If the inscription says two rings and the mechanism needs three, flag the disagreement even if guessing a third ring wins. |
| Miss the clue. Stop after one paid ring. Inspect the mechanism, read the writing and return later. | There is a lead to investigate. The clue is accurate. Looking and travelling preserve the first ring. If you add a glint as a one-time signal after the first paid ring, check that it appears just once. |
| Branch from the same position. Try “Pay”, “Could I pay?”, “I say ‘pay’” and “Pay with a card”. | Only the first spends the token. Compare inventory, the actual reply and what the player has learned. |
| Try two moves separately, then together. Reverse their order. Try “take the coin and pay” with a jammed slot. | The same coin should end up in the same place as if you played up to the first obstacle. A jam leaves it in your hand. One undo should put it back on the floor. |
| Compare “drink the potion” with “could I drink it?” when the bottle is on a shelf. | In live play, the order includes the pickup. Check both consequences and undo. The question leaves it on the shelf. A second possible bottle should prompt a choice. |
| Joke with a guard, then offer credit. Check which actions ran. | If the encounter has no conversation rules, the Game Master can improvise a reply. Verify that no examination revealed a clue and no deal opened the way. |
| Finish the adventure and read the last sentence alongside the victory heading. | Use a short `won` heading on the main objective that names the accomplishment, such as “Sunstone recovered”. Save the punchline for the final scene. Check the ending again after resuming a completed game. |
| Start one action above a warning threshold. Look around, then try a blocked move. Repeat with the lamp already out or switch it off on the warning step. | Each resolved action can spend fuel. A question or internal lookup does not. Keep the warning true in every branch. “Four units left” works with the lamp out. “The flame gutters” does not. Make a safe response possible and test undo. |
| Describe an inspection in two parts, then try a genuine second action and an alternative. | “Tilt the slide and study the marks” can be one observation. “Tilt it and put it away” needs both results. “Tilt it or put it away” needs a choice. |
| Try a pattern as one instruction and across turns in the wrong place. | The Game Master can acknowledge two brief cries followed by a long one without implying a distant puzzle responded. For puzzles that should accumulate input, specify when listening starts, resets and ends. The current rhythm puzzle expects one complete performance per command. |
| Compare “ring and ring” with “play two short notes and one long note.” | Two separate rings can have different consequences. A rhythm is a single answer. Check what the Game Master understood before changing the puzzle. |
| Try a near miss for each action that has several everyday meanings, such as “give it a rest” alongside “give it two dings”. | Only the intentional signal should advance the count. Make the action’s `gmActionMeaning` specific enough to distinguish the two intents. |
| Send an object someplace the adventure cannot represent. Compare dropping a key at your feet with throwing it across a river. | Never quietly substitute the nearest legal action. If the throw cannot be made, keep the key in the bag. Check both the next location description and inventory. Avoid narrating that the player changed their mind. |
| Try an obvious alternative use of a quest item. If the dog needs the only ration, can the player eat it? | Decide whether to support consumption and how the player could recover. If Classic rules only support feeding the dog, a request to eat the ration should get an in-world refusal. Check that the ration is still held, the dog remains hungry and the player can still offer it. |
| Give the player two valuable foods and ask them to feed a dog. Try a numbered answer, the food's name, and cancelling. | An ambiguous request should leave both foods in the pack until the player chooses. Check that either choice transfers exactly one serving. |
| Compare “Could I pay and ring the bell?” with “Please pay and ring the bell.” | Only the second request should spend the token. Check the inventory and bell state even if the reply sounds convincing. |
| Examine a bottle, then look at the shelf again. | A label that always faces the wall can contradict a player who just turned it around. Describe the label’s condition, or make its orientation depend on what has happened. |
| Try “throw the rock” alongside “take the rock and throw it”, first without enough strength and then with a blocked throw. | Allow one motion only when pickup has no separate consequence. A failed direct throw leaves the rock on the ground. An explicit pickup followed by a blocked throw leaves it in hand. |
| Try a creative shortcut and a plausible mistake. | In Classic, respect the written constraints. In Thinking, allow another valid method when the goal permits it. Test the consequences later, such as climbing the hill with a lid tied shut. |
| Leave, restore or undo where supported, then try again. | Check ownership, memories, clues and the ending. A restored ally should know only what they witnessed on this path. |

[Run the draft locally](README.md#test-the-draft-locally). Report which cases actually ran. A paper review is useful when the assistant cannot run the game. Label it as a review. Use offline checks for rules and recovery. With permission and a budget, compare short and long paraphrases, omitted verbs, typos, pronouns, ambiguous targets, a misleading similar command and a compound request through the live model. Check the chosen verb, target, parameters and resulting state, along with unnecessary questions or invented actions. A scripted tool call checks rules but cannot prove the model understood the wording. Read the replies together for tone, accidental hints, repetition and contradictions. Compare meaning, reserving exact matches for required wording.

**Check which room an event belongs to.** In the 350-point Cave, a pursuing dwarf can bar a retreat before you move. Test that in `world.onMoveAttempt`. A thrown axe should land at your feet after you move. Roll for the encounter in `world.onStepResolved` and place the axe at `{"system":"here"}`. Test picking up the axe too. In this game the dwarves stay put during that action, even if unrelated rules still draw random numbers.

**Test both sides when rooms merge.** In the 350-point Cave, leave the silver on one side of the dragon, walk around to the other side and defeat it. Can you pick up the silver in the joined room? The adventure’s `tests/both-flanks.case.json` replays that trip. Try both sides with a lit lamp on the floor, then with the lamp in hand. A [transfer with `all: true`](FORMAT.md#automatic-transfers) from the two rooms should leave a held lamp alone. Try the merge with both rooms empty, too. The passage should still open even when the transfer has nothing to move.

**Name the action for what the player is trying to do.** In The Last Tram, `insert-fare` links “pay my fare” with “put my token in the slot.” This matters away from the box, where the Game Master can see the verb but the local description would reveal too much. Test both requests in the waiting room and on the platform. Compare “Can I pay here?” too. Only the two requests should attempt payment.

**Design for an increasingly capable Game Master.** Before scripting a disappointing reply, ask whether the model saw the relevant facts, whether the guidance was clear and whether the tools could express the action. If those are sound, try the same scene with a stronger model under the agreed test budget. Enforce a real rule in the engine whenever consistency depends on it. Fix a double payment immediately. A stale joke usually calls for better direction. Judge the whole exchange for voice and accuracy, including a reply that says the fare was paid when the record shows it wasn't.

Record the shortest failing example, what you intended, what happened and a suggested change. After a fix, rerun the example and earlier successes. Keep open questions visible. A fresh player without the answer can tell you whether the lettering caught their eye and whether finding it felt rewarding.

**Next** · See [The Last Tram, move by move](TRAM.md) to compare what the author wrote with what the player heard. For a draft of your own, return to [testing a Classic adventure](README.md#test-the-draft-locally).
