# 06P · Examining and moving illustrated objects

Implemented locally in `54b0a13`. The GM can select a public object picture for an examination, including a request in the player’s own words. The reply retains that view, with no actions on an old object. A handout takes priority so authors can reserve close-ups for discoveries. A transfer target appears over the other collection’s heading during a drag. Direct drops on another item still request Use.

Independent review caught a strip overlapping the tops of mobile tiles and a Use caption covering the strip in a short window. The strip now fits inside the heading. The caption can move above both targets. The reviewer verified both fixes.

- `npm run check`, `npm test` and `npm run test:all` passed. Both test runs passed 1,044 checks. Documentation and installed toolkit checks passed. A disposable catalog using the local package passed all six validator tests and 22 Classic cases.
- Isolated browser fixtures used the player with simulated moves at phone, keyboard and desktop sizes. Pick up, Drop here, Use, cancel and reopening a historical picture worked. Hit tests three pixels into the first destination tile reached the item at all three sizes.
- Independent image review covered all 19 Lair illustrations and the cover. The plume is visible in the opening, on the return to the floor and in the object picture. It is distant from the path and out of frame on the ledge. No art edits were needed.
- The live opening showed the sleeping dragon, five objects and the plume detail. The rehearsal stopped at the first move for the player. Examination and transfer checks used controlled replies. No listening assessment or full live walkthrough was made.

The catalog draft and narrated local preview remain separate. No publication, dependency pin or Classic lifecycle change.
