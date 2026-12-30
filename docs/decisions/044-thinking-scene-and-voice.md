# 044 · Separate what players see from how the Game Master tells it

[Decision 057](057-thinking-opening.md) supersedes this record on the authored initial scene.

**Accepted for the local Thinking trial.** The [earlier comparison](041-paired-thinking.md) kept the notebook private. The browser now needs a stable public view, and the author wants freedom to choose the narrative style.

An authored starting scene gives the browser useful information before a paid move. In play the Game Master sees the current public scene and a private notebook. A single response supplies prose, outcome, notebook edits and a complete public scene or `null` for no change. Store those together and restore them together. Only the public view and accepted story reach the browser. Avoid extracting state from prose or the private notebook. No second model request for display. The [cache boundary](043-thinking-cache.md) stays before all playthrough state.

Ask the author to choose a classic text adventure or a natural RPG simulation before drafting. Put the choice in ordinary language in the private directions. A close recreation can request specific language and fixed solutions. A tabletop adventure can give motives, sensory evidence, consequences and room to improvise. Both can quote a clue exactly. Preserve facts that matter on a later visit, including a name or promise established in conversation. Judge rulings separately from the writing.

Verify with the [scene and voice checks](../requirements/thinking.md#step-04e--check-the-scene-without-spending-an-action). The model may still misstate a public fact or reveal something early. Test those cases explicitly.
