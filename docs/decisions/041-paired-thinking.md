# 041 · Compare the same story under two referees

**Accepted for local testing.** [042](042-repository-layout.md) updates the file layout. Keep Classic as the reference for puzzle consequences. Author the two Thinking versions in prose, preserving names, starting facts, solutions, obstacles and endings. Select stories explicitly. Run only the one-response edits of [040](040-incremental-notebook.md), with no Classic rules or per-puzzle validators in the referee. A difference in prose is desirable. A missing consequence is evidence.

Keep the local web adapter and its assets together outside the shipped website. Share Classic's presentation styles and the terminal's session and response logic. Keep paid requests, the immutable module, the private notebook and the local transcript behind the server. Expose the opening, moves and replies, outcome and recovery controls only. A second browser cannot select another player's session. Revision checks and replay of an accepted request prevent a retry from making another move.

A private local transcript should make the difference between a model mistake and a recording error visible. Save the player's text, model's proposed edits and replies, applied notebook, recovery events and request timings and cost, including failed proposals when available. Keep secrets, provider payloads, hidden reasoning and browser credentials out. Review from a disposable snapshot. A local experiment does not authorize publication.

[Build plan](../build-plans/04c-thinking-web/PLAN.md)
