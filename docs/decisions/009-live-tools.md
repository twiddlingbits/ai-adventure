# 009 · Use one live Game Master

Accepted. This replaces the temporary comparison and rollback arrangement in [007](007-callable-tools.md). The owner chose callable tools for continued development after the [paired trials](../build-plans/03c1-callable-tools/RESULTS.md). This decision authorizes no public release.

**3E.2 amendment.** [Decision 013](013-author-testing.md) replaces the instruction below to retain the offline English interpreter. The live callable path and exact local shortcuts remain.

The earlier model had to plan an entire command before it could see new exits. Allowing one operation at a time improved correct outcomes from 52 to 61 in 62 paired trials. Maintaining both live paths would double the places where we teach the model new mechanics and risk testing the wrong path. Recover the old experiment from Git if needed.

- Gemini receives the whole instruction and chooses whether to ask for facts, attempt one operation or respond. Keep the scripted interpreter for offline testing. Never parse free-form live requests with it.
- Use authored, state-aware text for unambiguous bare direction shortcuts, except where victory calls for an ending. The ordinary movement rules still apply. Numbered choices can still need narration. Do not request prose after a final authored defeat or a control prompt. Preserve separate rulings when a second action depends on the first.
- A call can time out. Retry an eligible transient failure once before any accepted operation. Never repeat a confirmed effect. After a partial result, report what was achieved and keep one undo. Test tool traces as well as state. Two distinct bell strikes can leave the same counter value as one doubled strike.
- Keep local Vertex credentials and its persistent cost limit separate from hosted infrastructure. The Turn Zero development handler requires explicit callable support and remains disabled by default. Never switch providers automatically.

Check provider failures, hidden information, costs, undo, replay, interruption and both successful and failed complete games. Compare model requests separately from engine operations and review actual replies.
