# Encounter design · Step 3C2

Use two independent test settings. In the roost, the creatures home in on sound. In a museum, guards follow a triggered alarm. Assume one small authored encounter at a time. The engine has no names for the creatures, the guards, their locations, or particular puzzle solutions.

## What the player should experience

On entering the roost a rustle overhead warns the explorer to stop. The passage is never a surprise death. A drop of water falls every few heartbeats with a crack like a pistol. Wait for one to cover your footsteps, or send a pebble clattering toward the pool. Moving recklessly makes the flock screech. A second reckless crossing after the screech can kill. A player without a noisy load can always retreat. A player with one can set it down, even in the dark. Looking and thinking are free. Returning with a rattling cricket changes the problem.

| Event | Current conditions | Consequence |
| --- | --- | --- |
| Arrive in the occupied place | Flock roosting | Rustle and pause. They are listening. |
| Attempt to walk straight past | Listening, not retreating | Screech and pause. Stop before crossing. |
| Push through a second time | Screech already heard | Fatal attack before crossing. |
| Retreat to where you came from | Any live stage | Return safely and settle the flock, unless carrying a rattling cricket. Warn that a noisy load must be wrapped or dropped. Never force the player to have taken the cover first. |
| Wait for a drip | In range | Allow the next crossing under cover. An unsilenced cricket still makes a noise. |
| Toss a pebble toward the pool | At the roost with pebbles | Flock moves to the pool and leaves the roost free. The player hears where it went. |
| Reach the pool | Flock at the pool | Rustle. Picking up an unsilenced cricket provokes a screech. Wrapping it and retreating remain possible. |
| Wrap the cricket | Near the cricket with the notebook | The loose cover muffles the bell. No rattle while carried. |
| Release the stone | In vault | Wings beat in the passage. The flock returns to the roost. The shaft offers a safe shortcut. |

## Implementation decisions

An optional encounter names a home, a distraction location, the public warning lines, and a loss ending. Save its current place, stage of escalation and the entry route for retreat. Reuse object switches and conditions to describe a noisy load. Reuse the existing action vocabulary for distraction, and a successful action that brings the threat home. A crossing is a move out of the occupied place. Waiting allows the next crossing, unless a noisy load prevents it. Distinguish a warned crossing from a free movement. Check the hazard before moving, consume a step for a risky attempt and pause the order. Never suppress a simultaneous oil warning. Reuse the existing hazard-free movement when there is no encounter. Consume cover on the next physical step, preserving it through free observations. Keep the visible observations with the room and the private state out of the prompt. Recover before the first warning, including when a single command entered the danger.

A museum variant has guards in a gallery, an alarm at the loading dock and a noisy stolen clock. A shift change lets you slip past with a quiet load. Reaching for the crown calls the guards home. Swap the adventure data and verify the same transitions. A second review used a leaking canister, a service bay and a valve cycle that lets the player pass a steam vent. Both fit the same movement and noise decisions. Keep the scope to this encounter shape.

Use a handful of pebbles. Throwing one leaves the rest in hand. A whistle directed toward the pool is another possible distraction. A diversion only works where the player can aim it. A rattle in the occupied room provokes a screech before any fatal crossing. Wait alone never cures a noisy load. Allow putting the load down or silencing it and retreating. Keep a rustle, a screech and a player decision between safety and defeat.

First check that a route exists and can be used with the available light. Resolve the encounter before changing rooms, charge a risky blocked attempt once, then project the scene. Even when the lamp is off, changes to the encounter must be undoable. Announce simultaneous fuel and danger warnings exactly once. At an ending, stop processing the command. Integrate defeat and safe recovery alongside the encounter before making the changed map playable. This avoids an interim version with an attack and no recovery.
