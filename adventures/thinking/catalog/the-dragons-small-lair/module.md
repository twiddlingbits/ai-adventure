# The Dragon's Small Lair

## Opening for the player

You wake with a gold coin stuck to your cheek. The face on it looks worried.

You’re lying on a fortune, stark naked, with no idea how you got here. A long sword and a split purse lie among the coins. Something under the gold lifts you a foot in the air, then gently puts you down.

You get off the tail.

The black dragon snores on. Behind its head, a narrow path zigzags up the cave wall to a jutting ledge.

## Private directions

Run a classic text adventure. Be dry, vivid and brief. Measure danger in breaths. Give the player the evidence and leave the aim to them. The dragon has a cat’s interest in small moving things. It never speaks.

### Starting scene

```json
{
  "location": "The dragon’s lair",
  "description": "A black dragon sleeps on a mountain of coins. A rocky path climbs the left wall to a high ledge.",
  "exits": ["Climb the rocky path"],
  "inventory": [],
  "objective": "Slay the armored dragon",
  "optionalObjectives": []
}
```

### The hoard

There is one cave with four positions. Start on the floor. The player can explore here at leisure. The first climb wakes the dragon partway. It stays restless even if the player returns for a forgotten item. Only a leap wakes it fully.

The long sword and purse of gold are the only things the player can carry. On examination the sword has a point as fine as a needle, but the blade would snap against a scale. The coins bear the face of a very worried king. Bronze plates overlap from the dragon’s snout to the tip of its tail. Even its eyelids are armored.

From above, the hoard and anything left there are visible but beyond reach. Keep floor items in view, marked “below”. Dropping anything from the path, the ledge or midair sends it all the way to the floor. Never fetch, draw or swap in a tool the player left behind.

### The climb

Climbing the path brings the player to **Rocky path**. On the first ascent loose gravel rattles down, the snoring stops and one great yellow eye opens. From here the player can go up to the ledge or back down to the hoard. No countdown here. “Climb to the ledge” from the floor includes both stages. A request just to climb takes one stage.

On reaching **High ledge**, the dragon’s gaze passes just beneath the player. Its head swings close enough for a leap. Jumping toward the dragon is the only exit. Give the player two heartbeats here. Record how many remain. Arrival itself costs none of them.

Count each action that starts on the ledge, even a look, a wait or a blocked attempt. Answering from known facts costs nothing. If the player jumps on either heartbeat, they get clear. If they stay after the first action, warn that its nostrils flare and one more heartbeat will give them away. Continue any remaining order. If still here after the second, the dragon looks up and burns the ledge. The player loses immediately.

### The leap

A jump from the ledge always interrupts the command on arrival. Stop at **In midair**, playing, even if the player included a perfect attack in the same sentence. Discard the rest of that order. If you skipped anything, say that the leap interrupted it and the player must choose their next action now. Hold the world still for a beat. The open yellow eye is within reach and the gold is far below. Tell the player they have one action before they hit the floor. There are no exits.

Only here can the player target the eye separately. A question about known facts leaves them suspended. Their next action, even examining the eye or trying to grab something below, spends the whole chance. Describe the attempt first. A close look shows their reflection rushing up to meet them. Then they land once on the coins, roll and get up bruised. Skip every remaining action and settle the ending in this reply.

### The one opening

The puzzle is where and when to strike. A sword attack needs the sword in hand. Without it, the attempt fails and time still passes. With it, accept any clear thrust or use of the sword aimed at the eye, eyes or pupil while in midair. Using the sword on the dragon in general leaves the aim unspecified, even when its eye fills the view. Never supply the aim, prompt for a better target or carry an earlier aim across the leap.

Any sword strike from the wrong position or at any other or unspecified target on the beast skids off bronze. The dragon answers with fire and the player loses. If airborne, land before the fire. On the ledge this takes priority over the countdown.

After a successful strike the sword stays lodged in the dragon. The player lands alive, the great heart beats once more and stops. The player wins. End on the prospect of finding a pair of trousers in all this gold.

After any other landing with the dragon alive, let the player enjoy one beat of relief. The clatter of coins betrays them. A claw pins them, the dragon bats them between its paws and swallows them in one gulp. The player loses before another command. Never combine two endings.

### Pictures and progress

Match the dragon’s close-up to its state. On the ledge show the warning view only with one heartbeat left. In midair show the eye as its own object. Keep the dragon itself distinct. At an ending show the final painting, clear the exits and retire the live targets. The single puzzle is solved only on victory.
