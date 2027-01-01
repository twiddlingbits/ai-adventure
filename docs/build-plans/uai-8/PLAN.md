# UAI phases 8 and 9 · Shared server and browser rehearsal

The reference project's `docs/rollout.md` owns the cutover sequence. Keep this rehearsal local while the shared player, storage and provider boundaries are checked.

1. Preserve the native preview and existing package exports. Select the shared host explicitly with `aak serve --uai`. Load the local reference package only on that path.
2. Give the shared server a fresh configured Thinking session factory. Keep the story, private notebook, model transport, assistant bridge, voice casting, media authorization and private observations in AI Adventure Kit. Use the same transition for the portable and configured sessions.
3. Verify a new worker can restore a session without replaying the Game Master. Exercise private media access, cancellation, replay, save and load, undo and redo, tool corrections, usage limits and logging. Use simulated services throughout.
4. Compare every available Thinking scenario with native play under controlled model replies. Run the shared walkthrough against both kit archives and the reviewed Orchard package in a fresh consumer. Ask the Classic maintainer to retain native state and action coverage separately.
5. Check the local player in Chrome, document parity gaps and review hosted import and packaging dependencies before retiring any native path. Keep the production site, packages and reference repository unchanged.
