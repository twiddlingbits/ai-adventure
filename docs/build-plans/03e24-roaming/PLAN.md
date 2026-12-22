# 3E.24 · Moving characters and automatic transfers

**Approved for implementation.** A thief should be able to find you, steal the right items and leave them somewhere you can recover them. The Game Master describes the encounter. Classic determines who is there, what moves and what the player can observe. The owner approved the [execution lifecycle](../../architecture/execution-lifecycle.md) revision before implementation. The baseline is `0403fe9`.

## What the two games need

The [3E.23 comparison](../03e23-classic-rules/RESULTS.md) used a stationary dwarf and a fixed place to encounter the pirate. The supplied programs do something more interesting.

- [Original](../../../adventures/classic/catalog/colossal-cave-original/) starts three dwarves two updates apart on the same finite path. After contact they can follow and cut off a retreat. There is no pirate.
- [350 points](../../../adventures/classic/catalog/colossal-cave-350/) has five dwarf slots and a pirate. They choose among eligible neighboring rooms. Some passages work for a player alone. Others work for a dwarf even when a snake blocks the player. The pirate can take several treasures at once.
- Moving, trying a blocked direction, looking around and certain attacks can advance the characters. Ordinary pickup and drop usually leave them where they are. An attacker already present is more dangerous than one who just arrived. Neither game needs a general combat system.

## Proposed author rules

**1. Let a world step-end rule move something.** Reuse `moveObject` with an explicit source and destination. For several objects, `moveObjects` selects named candidates at the listed sources. Evaluate the trigger separately from the selection. A player must carry a treasure for the pirate to rob them, but once triggered he can take loose treasure too.

```json
{
  "if": { "anyOf": [{ "carrying": "coin" }, { "carrying": "ruby" }] },
  "effect": {
    "type": "moveObjects",
    "objectIds": ["coin", "ruby"],
    "from": ["inventory", "here"],
    "to": { "location": "hideout" }
  },
  "text": "A hand darts out of the dark and snatches the treasure.",
  "interrupt": true
}
```

This example belongs to a thief's `onContact` rules. Resolve these after travel. Use a separate rule for an independent event such as closing the cave, so travel can still happen with an empty inventory. Both sources mean direct placement. A loose ring in a closed bag stays in the bag. Moving a bag moves its contents. Use conditional candidate exclusions for the pyramid in two rooms. Derive the carrying count from placements so a theft frees carrying space immediately. Check the whole resulting placement before committing a batch. A failed or empty transfer gives no success message.

**2. Give a character a route.** Define a group in `world.roaming`. Existing object IDs identify the individuals. A guard can follow a fixed itinerary. A second guard can use the same itinerary after a delay. A wanderer uses a map of permitted destinations keyed by room. Treat each destination once, avoid immediate backtracking when possible and use the previous room if it is the only way out. Without a legal destination, stay put. An itinerary ends offstage unless pursuit continues.

```json
{
  "id": "watch",
  "members": [{ "objectId": "guard" }, { "objectId": "deputy", "delay": 2 }],
  "advanceOn": ["move", "look", "attack"],
  "itinerary": ["hall", "stairs", "vault", "stairs", "hall"],
  "pursueIn": ["hall", "stairs", "vault"],
  "blockRetreat": true,
  "blockText": "A guard cuts off your retreat."
}
```

For a wanderer, replace `itinerary` with `neighbors`, for example `{"hall":["stairs","vault"],"stairs":["hall"],"vault":["hall"]}`. The author controls activation and exclusions. For a retreat check, use the room the character occupied before its last advance. Leaving the pursuit area clears that block even if the group skips the step. Keep the previous room, contact and schedule progress private. An actor’s actual position remains the source for visibility and targeting. Player restrictions do not implicitly define actor paths.

**3. Give the author one moment to resolve contact.** After player travel and entry, advance eligible groups, then evaluate their contact rules against the same result before property reactions. Distinguish a new arrival from a character already there. Use existing properties, seeded draws, messages, interruptions and endings for encounters. Give each group a count of members present and a count of those already there. Only surviving members already in the room need a roll for a knife throw. For example, set each such member’s own throw property to `{"rnd":[1,200]}`. A roll of 19 or less gives a 9.5 percent hit rate. Use the normal reaction and ending checks. A contact rule can also send the thief back to the hideout and clear pursuit. A guard can sound an alarm. A thief can steal. The game decides which characters block retreat, which attacks provoke retaliation and which places break pursuit.

## Implementation and acceptance, after approval

1. Exercise a single checked transfer in a tiny game, then a batch. Test absent and wrong sources, a moved bag, nested items, conflicting destinations, capacity, a simultaneous departure, remote privacy, undo and retry.
2. Try a patrol and a wanderer separately before adding pursuit. Test crossing, dead ends, repeated route aliases, blocked moves, automatic overrides, first contact, stationary attacks, retreat, protected areas, departure and an interrupted multi-action command. Preserve every existing game's timing when these fields are absent.
3. Port the supplied encounter tables and author the two different axe and knife rules. Use existing integer draws for exact fractional odds. Test the first encounter, an attacker killed before retaliation, several surviving attackers, and closing. For Woods test an unlit robbery, exceptions, a sighting without theft, the chest and clue, retrieval, and no further theft after discovery.
4. Compare the same source routes with the [recorded baseline](../03e-colossal-cave/RESULTS.md). Report divergence by event, including extra commands. Require a five-treasure return and a complete 350-point route. Use reproducible seeds plus alternate outcomes. Never tune a rule to a recorded seed. Check save, undo, retry, briefing size, session isolation and all built-in replays. Avoid claiming identical historical random sequences.
5. Independently review the changes, document the rules and tested authoring lessons, and preserve results. No change to darkness, unrelated parser differences, public play policy or deployment.
