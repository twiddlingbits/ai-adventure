# 06E · Thinking Game Master opening results

## What changed

[Decision 057](../../decisions/057-thinking-opening.md) replaces the public Markdown extraction and the two authored scene records. The server reads the public listing and sends the full private module to the GM. A new game uses one metered request with up to one repair. The GM can adapt the prose to the author’s voice and initialize private notes. The introduction, complete public scene and notebook become the starting snapshot. Starting creates no player action, elapsed time, puzzle credit or undo point.

Engine commits `89f9049`, `4ff2d0a` and `5acf0fc` include the approved scope clarification, game flow, toolkit, examples, guides and tests. Classic play is unchanged. Catalog changes `dec1d82` and `769c5cd` separate validator expectations from story data.

## Checks

- Type checking, the ordinary suite and the required-catalog suite passed. Each full run passed 938 tests. The Markdown reference checks and the packed installation checks passed, including both starters and an assistant-driven opening and move.
- A separate installation of the candidate package passed six catalog validator tests. All three Thinking and three Classic folders validated and all 22 Classic cases passed. The public package and lockfiles were untouched.
- Synthetic responders exercised the before-play phase for The Bell in the Fog, The Night Post, The Waiting Boat, Telling the Bees, The Dragon’s Small Lair and The Hollow That Answers. Independent checks covered retries, correction, private notes, duplicate starts, failure during replacement, outcome and undo. Guide examples and mid-story rehearsal fixtures also passed.
- The opening pictures, nearby items and routes formerly embedded in the three catalog definitions now serve as test examples only. Preserve the kitchen and cold smoker, the sleeping dragon and loose equipment, and the barred shaft and one known exit. Wording can vary. The dragon module now keeps possessions left on the floor out of the path and ledge controls. Check both climbing empty-handed and carrying the sword.
- A headless Chrome check at widths of 1,400 and 375 pixels used the local player and a simulated GM. It covered keyboard activation, failed opening, retry, the first climb, disappearance of the floor items and undo. No paid model calls were made. The checks establish request, save and display behavior. Judge the live GM’s narration and story consistency separately.

## Release impact

The new save identifier deliberately invalidates prior Thinking journeys. Keep the catalog migration on its own branch until the new npm package is released. Update the catalog validator pin and lock, run it against the story commit, then coordinate the site’s published dependency and reviewed catalog pin. The website guest-service test currently assumes that a Thinking start needs no budget. At the package upgrade, exercise a denied start and a successful simulated GM response with the new hosted handler. Verify the site from the published package before deployment.
