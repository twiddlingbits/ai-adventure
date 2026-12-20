# 028 · Player properties and positions within a location

Accepted for Classic format 16. Extends [property rules](024-integer-properties.md), [automatic changes](025-automatic-properties.md) and [placement](020-object-descriptions.md). Replaces the seating representation used to test [continuity](004-playthrough.md).

## Why

Drinking a potion can leave an empty bottle and a strong player. Those facts belong to different owners. A special seated flag can tell us where the player sits, but cannot tell us what the player can see from there. In a trial with a separate chair location, standing up hid a dropped token and sitting hid the room's east exit.

## Decision

Declare personal facts on an optional player record. Share the typed property, condition and effect machinery. Keep the player's name in the session. Never put the player in an object list, inventory or tool target. Only authored public descriptions, status and readings explain personal facts.

Use one level of parentLocation. The current location is the exact position. Its parent supplies common scenery, illumination, exits and objects. Entering, changing position and standing use ordinary travel. A child adds local content. Items dropped in a shared space retain their exact placement and stay accessible across that space. Authored child-only objects stay local. A separate location remains appropriate for isolation.

## Consequences

An at test for a parent covers its children, so authors can keep shared rules in one place. Test a specific position for extra reach. A successful departure ends that position without a posture reset. Keep one authoritative state through undo and retry. Remove special seating verbs and state in the pre-release cut. Do not introduce nested maps, distance arithmetic or arbitrary movement hooks. Verify the bench, lair, cockpit and potion in the [plan](../build-plans/03e13-player-and-position/PLAN.md).
