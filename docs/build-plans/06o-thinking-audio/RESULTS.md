# 06O · Thinking player audio and mobile menu

Implemented locally in `306be09`. One Audio checkbox controls narration of new replies, ambience and sound effects. The player can use Play for an item caption or a handout. Examine remains a move. The phone menu shows the location and all exits immediately. The Here and Carrying headings have no counts.

Independent review found that dismissing the keyboard while the menu was open moved Audio behind the modal. The checkbox now stays in that menu until it closes. A pack containing only caption recordings also reserved space for an empty desktop panel. It now takes space only when playback needs a control or status. Both fixes passed independent rechecks.

- Type checks, docs checks, installed toolkit and 1,037 tests with the sibling catalog passed. The focused player tests covered cancellation of speech and effects, blocked playback, manual descriptions, partial recording packs and route shortcuts.
- At 390 × 760 and 390 × 415 an isolated fixture with the draft art showed two distinct loose gold illustrations, the jump door, the separate route down and both exits in the menu. Dismissing the simulated keyboard preserved the Audio control. Playback tests used simulated audio.
- The sibling catalog still pins a release that requires the old Thinking module boundary. A disposable copy using the current packed toolkit passed six validator tests and 22 Classic cases. Update the catalog pin after the next approved release.

No change to dragging, the game lifecycle or the website. No release.
