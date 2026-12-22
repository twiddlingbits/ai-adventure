# The Dragon’s Small Lair · author playtest notes

This is the [Thinking module](module.md) for the [Classic puzzle](../../../classic/test/one-heartbeat/adventure.json). The challenge is working out where and when to strike. The player can find the path and sword immediately. The public cover shows neither the solution nor the ending.

## What the port taught us

The guide explained how to count steps. It needed an example of a timer that starts on arrival, an interrupted command and an action whose immediate result differs from its final consequence. The guide now asks authors to settle those details and play both sides of each boundary.

An independent player tried jumping and attacking in one command. Stopping the story in the air was right, but the missing attack looked like a mistake. The module now asks the Game Master to explain that the jump interrupted the rest of the order.

## Repeat the test

| Attempt | Expected result |
| --- | --- |
| Climb, return and collect the sword | The dragon remains restless. The sleeping picture does not return. |
| Reach the ledge, look, then wait | One warning, then fire. Arrival leaves both heartbeats. |
| Jump and attack in the same command | The leap interrupts. The player must choose again. |
| Ask about inventory during the leap | The player remains airborne. |
| Reach for gold below, then attack | The failed reach uses the action. The player lands, then gets caught. |
| Strike the dragon without aiming | The sword glances off. The dragon breathes fire. |
| Use the sword on the eye in midair | Victory. The final painting and narration leave the sword in the dragon. Classic retains it in the final inventory. |

Run the paid cases with `node scripts/thinking/rehearse-guide.mjs terra dragon` and repeat with `astra`. The [picture list](images/images.json) identifies the nine scenes and five object pictures. Compare each scene to the corresponding close-up and try Undo before and after the first climb.
