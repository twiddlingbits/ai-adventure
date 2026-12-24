# Game execution lifecycle

This specification applies to the Classic engine. Both engines use the same conventions for turns and steps. In Thinking, the AI Game Master applies those conventions using the adventure module. Classic’s JSON rules and hooks apply only to Classic.

An adventure author should be able to predict what happens from the adventure file and these rules without reading the engine source.

## The short version

**Start the turn → resolve each action in order → end the turn once → start the next turn.**

A **turn** covers a player command that results in at least one action. A **step** is one resolved action. An **effect** changes something in the world. “Look, take the rock, go west” is one turn with three steps. If taking the rock triggers two effects, the command still has three steps.

A win, loss or authored quit ends play. A score can change during play and can accompany any ending. Points never decide which ending applies unless the author tests them in a condition. An interruption finishes the current step and skips the remaining actions in the command. The engine still ends the turn and prepares the next one unless play has ended.

## A lamp with two units of oil

In *The Hollow That Answers*, the author gave the lamp two rules. At the end of each step, spend one unit of oil if the lamp is lit. When the oil reaches zero, put the flame out. Another rule prevents lighting an empty lamp.

Suppose you have an unlit lamp with two units of oil. You type “Light the lamp, then put it out.”

| Step | What the action changes | What the fuel rule sees | Oil left |
| --- | --- | --- | --- |
| 1. Light it | The lamp turns on. | It is lit, so it burns one unit. | 1 |
| 2. Put it out | The lamp turns off. | It is off, so it burns nothing. | 1 |

Now light the lamp again. It uses the last unit. The rule for reaching zero puts the flame out **in that same step**. You would need more oil to light it again.

The order matters. The check in `onTurnStepEnd` sees the switch **after** the action. The reaction in `onPropertyChange` sees the fuel level **after** the fuel check.

## Which actions count?

- A successful action, a deliberate observation such as “look”, waiting and a valid attempt blocked by the world each spend one step.
- A question answered without acting, an internal lookup, clarification, invalid tool call or game control spends none. Neither does replaying a saved result. A clarification after an action still ends the turn that already began.
- An automatic property change, player move, object transfer or character encounter adds no step. A single accepted action with a count is one step. Several separate action calls each count.

A score inquiry is a game control. It costs no step. An interaction without a target, such as speaking a spell or choosing an authored quit, is an ordinary action. It still checks inputs and blockers and can spend a step. Omitting a required object does not turn an object action into a command without a target.

## When rules run

### Before the first command

Place the player at the starting position. Skip `onEnter`. Run `onTurnStart` once across the world, apply property reactions and check state endings, even if no value changed. Show the opening facts. If a victory or defeat already applies, finish the game there.

Loading, undoing, retrying a saved result and waiting for input never repeat setup or charge another turn.

### For each step

1. **Resolve the action at the starting position.** Check the target, reach, inputs and blockers. The first applicable blocker can impose its own consequence. A refused action applies none of its intended effects. Otherwise apply the validated effects together. Object placement and property changes take effect now. Hold any request to move the player until step 3 below. For requested travel, check ordinary blockers first. After ordinary blockers, check `world.onMoveAttempt` for requested routes and player actions that would relocate the player. Read the starting facts. The first matching result ends this check. `blocked` refuses the trip with an explanation. `allowed` permits it subject to the other movement restrictions. No match permits the trip. The check has no effects or random draws. It cannot reveal a hidden exit or bypass an ordinary blocker. A blocked trip spends one step, applies no intended action effects and records no path. This check cannot block automatic travel.
2. **Run `onTurnStepEnd`.** The player is still where this action began. The world, every location, the player and every active object check rules against the same facts after the action. Apply the selected changes together. Even a distant destination can update. Arriving there gives it no second check.
3. **Move the player at most once.** A successful requested move wins unless the selected automatic move has `overrideRequestedMove: true`. A blocked escape still allows a fall. A world move takes precedence over a location move. Only the winning move produces travel text, records a path or runs entry rules. An override replaces travel only. Other action effects stand. Use `interrupt: true` to stop later actions in the command. Run `onEnter` once for each newly entered location, first the parent, then the position within it. The second sees changes made by the first. Entry cannot request further travel. Run the world's `onStepResolved` once at the settled position. These rules cannot move the player, trigger another entry or spend a second step.
4. **React to property changes.** Compare values before the action with values after entry and `onStepResolved`. Run `onPropertyChange` once. Resolve encounter signals and choose the first matching `onSuccess` result for a successful interaction using the settled facts.
5. **Check endings.** Use the first matching entry in `endings`. A state condition can end play even after a blocked attempt. An `after` condition requires the named interaction to have succeeded in this step. A completed discovery counts. Capture selects its dedicated ending. An ending takes priority over an interruption.
6. **Decide whether to continue.** Make the updated public facts available to the Game Master. A refusal, clarification, interruption, loss of sight, ending or execution limit stops the remaining actions. Otherwise the next action begins with the updated facts. Nothing left over runs in a later turn.

### When the command finishes

After one or more steps, if the game is still running, run `onTurnEnd` once. Apply its reactions and check endings. If play continues, run `onTurnStart` once, apply its reactions and check endings before inviting another command. Withdraw choices that no longer apply.

There is no extra world step. A cabin that leaks on `onTurnStepEnd` loses three units during “look, take the rock, go west”. A stream that gains a fish on `onTurnEnd` gains just one. A repair stops the leak before that step's check.

## Which hooks run, and in what order?

A hook is a list of rules the engine checks at a specific time. Read each row from left to right. Stop if the game ends.

| When | What runs |
| --- | --- |
| New game | Place the player → skip entry → run the first turn start |
| Turn start | `onTurnStart` → `onPropertyChange` → check endings → invite a command |
| Each step | Resolve the action, including `world.onMoveAttempt` for requested travel → `onTurnStepEnd` → move the player at most once → `onEnter` for newly entered places → `world.onStepResolved` → `onPropertyChange` → encounter signals → `onSuccess` for a successful interaction → check endings → decide whether the command continues |
| Turn end, once per command with steps | `onTurnEnd` → `onPropertyChange` → check endings → start the next turn |

**Who runs the rules?** For `onTurnStart`, `onTurnStepEnd` and `onTurnEnd`, the engine checks the world, then locations in file order, then active objects in file order, then the player. Each phase uses one snapshot. All selected property changes take effect together. If a location raises the water level from 2 to 3, an object checking the level in that same phase still sees 2.

For `onPropertyChange`, the engine checks the world, then objects in file order, then the player, then locations in file order. All reactions compare the same before and after values. In the example, a reaction can see the water reach 3. Reaction effects apply together and do not start another pass.

**Entry is different.** Only newly entered places run `onEnter`. If you enter a new location and a position inside it together, the location runs first. The position sees the location’s changes.

**World rules.** The optional `world` owns shared properties such as `world.stepsLeft`. It has no physical position or entry hook. Its timing rules run in the same phases as everyone else’s. Run all matching property rules and select only the first eligible world move in file order. As elsewhere, two rules cannot write the same property in the same phase. A world message is public wherever the player is. Use an `at` condition to limit it. Only `onTurnStepEnd` can move the player automatically. If a closing cave sends you to the repository on the step you go east, an override takes you straight to the repository. You never enter the room to the east.

**Random assignments.** In a `set` effect, `{"rnd":[1,6]}` draws an integer from 1 through 6 inclusive. `{"brnd":20}` gives a Boolean a 20 percent chance of being true. Zero percent is always false and 100 percent is always true. Draw only for an applied assignment, in hook and file order. Store the result like any other value. A draw adds no step. Reading a condition, inspecting the scene, rejecting a group or replaying a saved result never draws. Save and undo restore the random sequence along with the game. Repeating the same actions after undo gives the same draws.

**Automatic object transfers.** A world `onTurnStepEnd` rule or an `onStepResolved` rule can move an object from an explicit source or move the matching members of a named list as one group. Use the same snapshot as the other conditions in that phase. At step end, “here” means the player’s starting position. At step resolution, it means the settled position. “Inventory” and “here” select only directly held or loose items. Moving a container within the world keeps its contents inside. One rule's effects form one group. An empty selection, wrong source for a required move or invalid destination makes that group ineffective, including its messages and interruptions. Such a group consumes no draws. Independent rules still run. For example, a closing gate can send the player outside even when there is nothing to confiscate. Check the resulting placements together. Reject competing moves of the same object in a phase. Count what the player carries from the resulting placements. Automatic transfers do not run player actions.

**Offstage items.** Offstage means that no copy of a portable item is in play. An authored transfer to offstage removes the item. A transfer from offstage introduces a fresh copy at the specified destination with the item's declared initial property values. The same rule applies whether the item has appeared before or starts offstage. Each object ID can have only one copy in play at a time. If a copy is still in play, a transfer from offstage fails the usual source check. Removing or introducing an item adds no step, draws no random value and does not by itself trigger a property change reaction. Once placed, the new item follows the ordinary timing rules. The game remembers what the player has learned, first-use events, and changes to the player, other objects and the world. Record a lasting consequence such as paying a fare on the relevant character, device or world. Undo and restore recover the actual earlier state.

**Containers leaving play.** When a portable container goes offstage, its remaining contents also go offstage. Check the whole group's resulting placements first. An item explicitly moved elsewhere in that group goes to its new destination. A fresh container starts empty. Introducing it does not recreate the contents of the original container. Ordinary moves between rooms, containers and inventory preserve item properties and keep a container's contents with it.

**Light and sight.** A room without a dark description has ambient light. Otherwise a present light source can illuminate it. The player can see if there is light or if the player's optional `canSeeInDarkIf` condition holds. In world movement and resolved-step rules, `system.hasLight` reports illumination and `system.canSee` reports sight. Use current sight for the visible scene, illustrations, targets, routes and Game Master observations. Darkness still permits established touch and memory rules. Losing one source while sight remains does not by itself stop the command. Recompute sight from the restored facts after undo or restore.

**Travel in darkness.** An adventure without `onMoveAttempt` retains the familiar-route rule. An untraveled route requires sight at both ends. An adventure with the hook decides this restriction in its rules. An exit still has to be visible or remembered. For the requested destination, `system.destinationDark` tests absence of light and `system.canSeeDestination` tests sight, counting what the player would carry there from the starting state. An attempt never changes counters. In `world.onStepResolved`, `system.traveled` is true for an actual route traversal, including a loop, or a change of player position, including automatic movement. A refusal alone does not count.

**Step resolution.** Run `world.onStepResolved` on every resolved step, including a blocked attempt or a step without travel. Do not run it for setup, clarifications, control commands or a read that costs no step. The current action is the resolved verb. The current room is where the player ended up. The requested destination is available to travel blockers before movement. It never overrides actual travel.

**Ordered rules.** Run the author's stages in order. Each stage reads the results of earlier stages. Within one stage, select the first matching alternative for each named subject, or once for the world if there are no subjects. Evaluate conditions and sources on the same snapshot for every subject of that stage, then apply accepted changes together. A failed transfer cancels the associated changes, random draws and message. Draw in declaration order, including subject order. Stages cannot call themselves or start another step. Run the normal reactions and endings once after all stages. A stage with a single alternative can put its effect, effects or message directly on the stage. This is equivalent to one unconditional rule after the stage's own condition. A match ends the choice for that subject only. Later subjects and later stages still run.

**Object positions.** A rule can compare object locations, remember the previous room, and move a character or fixture to a room, the player's room, a stop selected by an integer, or an eligible neighboring room. For an object moved several times in one step, remember its room before the first such move. Steps that do not advance it leave this memory unchanged. A neighbor choice counts each eligible room once, skips an avoided room if there is another choice, stays put if there is none and draws only when there is a choice. An object leaving the map does not fire player arrival rules. Portable items keep the existing fresh-item rules. A hidden character can keep its place in a sequence. The author decides when a character follows, attacks or goes away. Movement, destinations and private properties stay out of the player's view until observable. Undo, restore and retries cover the entire step, including random choices.

## How to read a rule

**Conditions.** A list of conditions requires all of them. Use `anyOf` for alternatives. The order of fields in a JSON object has no effect. The order of entries in a first-match list does.

**Scope.** Property timers run globally by default. Use `{"at":"cabin"}` to require the player's presence in the cabin or a position within it. Use `reachable` when the player needs to reach a device. Items carried or placed in the world can run their own timers. Items inside containers and items offstage cannot. A separate rule can still explicitly change a stored item's property.

**Selection.** For each timing phase, each location takes its first eligible rule. An unchanged value or an adjustment already at its limit uses up that match silently. Each player and active object runs all matching arithmetic rules. The loader rejects competing writers for the same property in a phase, except alternatives in a single location list. Different phases can update the same property.

**Effects.** In location timing rules use a local or qualified property name and a fixed numeric amount for arithmetic. Entry uses a qualified property name and selects the first matching rule per newly entered layer. An unchanged entry effect gives no notice or interruption. For grouped player actions, one refused adjustment at its limit prevents the entire group. Reject two moves of the same subject within one group.

**Reactions.** Every reaction sees the same before and after values. Changes that cancel do not trigger `becomes`. Apply Boolean reaction effects together without starting another reaction pass. Turn start and turn end each make their own comparison across that phase. Use `{"cabin.air": 0}` for a danger that persists on return. Use `{"cabin.air": {"becomes": 0}}` for the instant the hiss stops. The instant does not repeat when someone returns.

**What the player learns.** Location timing messages use the player's position during that phase. Reactions use the position after travel. Messages and interruptions from a distant location or unreachable object stay private. A local alarm can report a remote danger. Entry and automatic player movement require text. A property update can be silent. Guidance and interruptions require text. Step-end and step-resolution rules can use `interrupt: true`. It stops later actions, never the current step's remaining consequences. An interrupting warning is delivered verbatim. The Game Master may describe automatic travel in its own words.

## Movement in The Dragon's Small Lair

The dragon is waking up. Entering the ledge gives you two steps before the dragon finds you. Jumping brings you beside its eye. The gold below is visible but out of reach. After one action in midair you land. The awake dragon catches anyone on the floor at the next turn start.

| What you do | What happens and why |
| --- | --- |
| Look once on the ledge, then jump | Looking leaves one step. Jumping spends it. The engine checks the ledge defeat condition after travel, when you are already in midair. |
| Try to grab the gold in midair | The grab fails but spends your airborne step. You land. The landing interrupts the order. The dragon catches you before the next prompt. |
| Strike the eye with the sword instead | You land. Victory ends play before the dragon can act. |

Imagine the author adds a teleport spell. By default, a successful teleport would replace the fall, including its text and interruption. A blocked spell would still let you fall. A request for an item left behind cannot use the old location's target list to pick it up.

A location’s automatic `movePlayer` is eligible only at its exact position. A world move can apply anywhere. A distant move is skipped when selecting a rule. If explicit travel overrides the selected move, the engine does not select a second rule. Traversing a loop counts as travel without re-entering. An ineffective relocation to the current position does not displace automatic travel. Only a traversed route records the path and its identifiable reverse. Seeing an exit can mark it as seen.

## How the engine and Game Master share a turn

A **briefing** gives the Game Master current public facts. A bare, unambiguous direction such as `east` can go directly to the movement resolver. It needs no model request to interpret it. A winning move may still request narration. For “go east and take the key”, the model calls `attempt_action` with the move verb and current route ID, then uses the updated briefing to choose the next action. In adventure effects, `movePlayer` relocates the player and `moveObject` relocates an object. The `move` verb follows a route.

An examination uses visibility at the start of the action. Looking during forced travel describes the place before landing. Other looks describe the settled scene. Preserve the order of confirmed facts. If a tool result closes the order, return the final consequences and withdraw action tools. If narration closes it, append any new public consequences once. When narration fails, use the confirmed account.

Save the command, reply and state together. Undo restores the state before the last command that made meaningful progress. A failed attempt with no progress leaves the earlier undo available. An answer to a pending choice can share the original partial order's undo point.

For offline tests, use `play` with one tool loop to exercise a compound order. Each separate `resolveProposal` call runs its own order. Step start is internal and has no writable hook.
